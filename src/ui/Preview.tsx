import { useEffect, useRef, useState, type PointerEvent, type KeyboardEvent, type WheelEvent } from 'react';
import { DEVICES, getDevice, type Device } from '../../shared/devices';
import { STYLE_NAMES, type OverlayId, type WallpaperState } from '../../shared/state';
import { rendererError, WebGLUnavailableError } from '../render/renderer';
import { onPending } from '../render/scheduler';
import { useStore } from '../store';
import { Switch } from './controls';
import { WallpaperCanvas } from './WallpaperCanvas';

const STRIP_H = 96; // px height of the tallest watch in the strip

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/** A believable face: fixed 10:09 so screenshots are stable. */
function FaceOverlay({ overlay, width }: { overlay: OverlayId; width: number }) {
  const u = width / 100; // 1 unit = 1% of screen width
  const time = <div className="face-time" style={{ fontSize: overlay === 'minimal' ? 13 * u : overlay === 'corners' ? 20 * u : 27 * u }}>10:09</div>;
  const date = <div className="face-date" style={{ fontSize: 6 * u }}>Wed 10</div>;
  const comp = (text: string) => (
    <div className="face-comp" style={{ width: 15 * u, height: 15 * u, fontSize: 4.6 * u, borderWidth: Math.max(1, 0.8 * u) }}>
      {text}
    </div>
  );
  if (overlay === 'time-top')
    return (
      <div className="face" style={{ padding: `${7 * u}px ${8 * u}px`, justifyContent: 'flex-start' }}>
        {date}
        {time}
      </div>
    );
  if (overlay === 'time-bottom')
    return (
      <div className="face" style={{ padding: `${7 * u}px ${8 * u}px`, justifyContent: 'flex-end' }}>
        {time}
        {date}
      </div>
    );
  if (overlay === 'corners')
    return (
      <div className="face face-corners" style={{ padding: `${6 * u}px` }}>
        <div className="face-row">{comp('72°')}{comp('8:42')}</div>
        <div className="face-centre" style={{ marginTop: -4 * u }}>{date}{time}</div>
        <div className="face-row face-row-bottom">{comp('68%')}{comp('5.2k')}</div>
      </div>
    );
  return (
    <div className="face" style={{ padding: `${8 * u}px ${12 * u}px`, alignItems: 'flex-end', justifyContent: 'flex-start' }}>
      {time}
    </div>
  );
}

/** Outline of where the time and complications land (matches calmMask in the shader). */
function SafeZones({ overlay }: { overlay: OverlayId }) {
  const zones: Record<OverlayId, [number, number, number, number][]> = {
    'time-top': [[8, 5, 84, 32]],
    'time-bottom': [[8, 63, 84, 32]],
    corners: [[4, 3, 22, 13], [74, 3, 22, 13], [4, 84, 22, 13], [74, 84, 22, 13], [16, 12, 68, 20]],
    minimal: [[50, 4, 44, 14]],
  };
  return (
    <div className="safe-zones" aria-hidden="true">
      {zones[overlay].map(([x, y, w, h], i) => (
        <span key={i} style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }} />
      ))}
    </div>
  );
}

function Watch({ state, device, zoom, showFace, showZones }: { state: WallpaperState; device: Device; zoom: number; showFace: boolean; showZones: boolean }) {
  const { update } = useStore();
  const w = Math.round(device.width * zoom);
  const h = Math.round(device.height * zoom);
  const radius = w * device.cornerRatio;
  const pad = Math.round(w * (device.id.startsWith('49') ? 0.09 : 0.075));
  const drag = useRef<{ x: number; y: number; rot: boolean } | null>(null);

  const onPointerDown = (e: PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, rot: e.shiftKey };
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    d.x = e.clientX;
    d.y = e.clientY;
    if (d.rot || e.shiftKey) {
      update((s) => ({ ...s, layout: { ...s.layout, rotation: ((s.layout.rotation + dx * 0.5 + 540) % 360) - 180 } }), 'drag-rotate');
    } else {
      update((s) => ({ ...s, layout: { ...s.layout, offsetX: s.layout.offsetX + (dx / h) * 2, offsetY: s.layout.offsetY + (dy / h) * 2 } }), 'drag-move');
    }
  };
  const onPointerUp = () => (drag.current = null);
  const onWheel = (e: WheelEvent) => {
    update((s) => ({ ...s, layout: { ...s.layout, scale: s.layout.scale * Math.exp(-e.deltaY * 0.0015) } }), 'wheel-scale');
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.altKey ? 0.005 : 0.03;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[e.key]) {
      e.preventDefault();
      const [mx, my] = moves[e.key];
      if (e.shiftKey) update((s) => ({ ...s, layout: { ...s.layout, rotation: s.layout.rotation + mx * 100 } }), 'key-rotate');
      else update((s) => ({ ...s, layout: { ...s.layout, offsetX: s.layout.offsetX + mx, offsetY: s.layout.offsetY + my } }), 'key-move');
    }
    if (e.key === '+' || e.key === '=') update((s) => ({ ...s, layout: { ...s.layout, scale: s.layout.scale * 1.05 } }), 'key-scale');
    if (e.key === '-') update((s) => ({ ...s, layout: { ...s.layout, scale: s.layout.scale / 1.05 } }), 'key-scale');
  };

  return (
    <div className="watch" style={{ padding: pad, borderRadius: radius + pad, ['--crown-h' as string]: `${h * 0.17}px`, ['--crown-w' as string]: `${Math.max(4, w * 0.035)}px` }}>
      <span className="watch-crown" aria-hidden="true" />
      <span className="watch-button" aria-hidden="true" />
      <div
        className="watch-screen"
        style={{ width: w, height: h, borderRadius: radius }}
        tabIndex={0}
        role="img"
        aria-label={`Preview on ${device.label}, ${device.width} by ${device.height} pixels. Arrow keys move the pattern, Shift and arrows rotate, plus and minus scale.`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
        onKeyDown={onKeyDown}
      >
        <WallpaperCanvas state={state} device={device.id} width={w} height={h} priority={10} />
        {showFace && <FaceOverlay overlay={state.layout.overlay} width={w} />}
        {showZones && <SafeZones overlay={state.layout.overlay} />}
        {state.light.source.on && <LightHandle x={state.light.source.x} y={state.light.source.y} />}
      </div>
    </div>
  );
}

/** The light source on the preview: drag it, or focus it and use the arrow keys. */
function LightHandle({ x, y }: { x: number; y: number }) {
  const { update } = useStore();
  const moveTo = (nx: number, ny: number) =>
    update((s) => ({ ...s, light: { ...s.light, source: { ...s.light.source, x: Math.min(1, Math.max(0, nx)), y: Math.min(1, Math.max(0, ny)) } } }), 'drag-light');
  const onPointerDown = (e: PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!(e.currentTarget as Element).hasPointerCapture(e.pointerId)) return;
    e.stopPropagation();
    const r = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
    moveTo((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const k = e.shiftKey ? 0.1 : 0.02;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, -k], ArrowDown: [0, k] };
    if (!moves[e.key]) return;
    e.preventDefault();
    e.stopPropagation();
    moveTo(x + moves[e.key][0], y + moves[e.key][1]);
  };
  return (
    <button
      type="button"
      className="light-handle"
      style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
      aria-label={`Light source at ${Math.round(x * 100)}% across, ${Math.round(y * 100)}% down. Drag or use the arrow keys to move it.`}
      title="Drag to move the light"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onKeyDown={onKeyDown}
    />
  );
}

function DeviceStrip({ state }: { state: WallpaperState }) {
  const { update } = useStore();
  const maxH = Math.max(...DEVICES.map((d) => d.height));
  const k = STRIP_H / maxH;
  return (
    <div className="strip" role="radiogroup" aria-label="Watch size">
      {DEVICES.map((d) => {
        const w = Math.round(d.width * k);
        const h = Math.round(d.height * k);
        return (
          <button
            key={d.id}
            type="button"
            role="radio"
            aria-checked={state.device === d.id}
            className="strip-item"
            onClick={() => update((s) => ({ ...s, device: d.id }))}
            title={d.models}
          >
            <span className="strip-screen" style={{ width: w, height: h, borderRadius: w * d.cornerRatio }}>
              <WallpaperCanvas state={state} device={d.id} width={w} height={h} priority={2} />
            </span>
            <span className="strip-label">{d.label}</span>
            <span className="strip-res mono">{d.width} x {d.height}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Preview({ compact = false }: { compact?: boolean }) {
  const { state } = useStore();
  const [showFace, setShowFace] = useState(true);
  const [showZones, setShowZones] = useState(false);
  const [stageRef, stage] = useSize<HTMLDivElement>();
  const [pending, setPending] = useState(0);
  useEffect(() => onPending(setPending), []);
  const device = getDevice(state.device);
  const pad = device.width * 0.09 * 2 + 24;
  const zoom = stage.w && stage.h ? Math.min(1, (stage.w - 32) / (device.width + pad), (stage.h - 16) / (device.height + pad)) : 0;
  const err = rendererError();
  const label = state.source === 'image' ? 'Photo' : STYLE_NAMES[state.style];

  return (
    <div className="preview">
      <div className="preview-bar">
        <div className="preview-meta">
          <span className="preview-device">{device.label}</span>
          <span className="mono muted">{device.width} x {device.height}</span>
          <span className="muted num">{zoom >= 0.999 ? '1:1' : `${Math.round(zoom * 100)}%`}</span>
          <span className="loading-dot" data-on={pending > 0} role="status" aria-live="polite">
            {pending > 0 ? 'Rendering…' : ''}
          </span>
        </div>
        <div className="preview-toggles">
          <Switch label="Face overlay" checked={showFace} onChange={setShowFace} />
          <Switch label="Safe zones" checked={showZones} onChange={setShowZones} />
        </div>
      </div>
      <div className="stage" ref={stageRef}>
        {err ? (
          <div className="error-box" role="alert">
            {err instanceof WebGLUnavailableError ? (
              <>
                <strong>WebGL is not available.</strong> The wallpaper engine needs WebGL 2. Update your graphics driver, or turn on
                hardware acceleration, then restart the app.
              </>
            ) : (
              <>
                <strong>The wallpaper engine failed to start.</strong> <span className="mono">{err.message.slice(0, 200)}</span>
              </>
            )}
          </div>
        ) : (
          zoom > 0 && <Watch state={state} device={device} zoom={zoom} showFace={showFace} showZones={showZones} />
        )}
      </div>
      {!compact && !err && <DeviceStrip state={state} />}
      <span className="sr-only" aria-live="polite">{label}</span>
    </div>
  );
}
