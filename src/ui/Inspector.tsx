import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { DEVICES, exportSize, getDevice } from '../../shared/devices';
import {
  OVERLAY_IDS, OVERLAY_NAMES, PALETTE_IDS, PALETTES, STYLE_IDS, STYLE_NAMES,
  type OverlayId, type WallpaperState,
} from '../../shared/state';
import { api } from '../api';
import { useStore } from '../store';
import { IconButton, Section, Segmented, Slider } from './controls';
import { ArchiveIcon, ChevronLeft, ChevronRight, CloseIcon, PlusIcon, ResetIcon } from './icons';
import { WallpaperCanvas } from './WallpaperCanvas';

const TABS = ['Style', 'Color', 'Layout', 'Light', 'Finish'] as const;
type Tab = (typeof TABS)[number];

const pct = (v: number) => `${Math.round(v * 100)}%`;

export function Inspector({ onExportZip, busy }: { onExportZip: () => void; busy: boolean }) {
  const [tab, setTab] = useState<Tab>('Style');
  const onKey = (e: KeyboardEvent) => {
    const i = TABS.indexOf(tab);
    if (e.key === 'ArrowRight') setTab(TABS[(i + 1) % TABS.length]);
    if (e.key === 'ArrowLeft') setTab(TABS[(i - 1 + TABS.length) % TABS.length]);
  };
  return (
    <div className="inspector">
      <div className="tabs" role="tablist" aria-label="Wallpaper settings" onKeyDown={onKey}>
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`tab-${t}`}
            aria-selected={tab === t}
            aria-controls={`panel-${t}`}
            tabIndex={tab === t ? 0 : -1}
            onClick={() => setTab(t)}
            ref={(el) => {
              if (el && tab === t && document.activeElement?.getAttribute('role') === 'tab') el.focus();
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="inspector-body" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'Style' && <StyleTab />}
        {tab === 'Color' && <ColorTab />}
        {tab === 'Layout' && <LayoutTab />}
        {tab === 'Light' && <LightTab />}
        {tab === 'Finish' && <FinishTab />}
      </div>
      <ExportPanel onExportZip={onExportZip} busy={busy} />
    </div>
  );
}

function StyleTab() {
  const { state, update } = useStore();
  const thumbW = 80;
  const d = getDevice(state.device);
  const thumbH = Math.round((thumbW * d.height) / d.width);
  const setSeed = (seed: number) => update((s) => ({ ...s, seed: Math.min(99, Math.max(1, seed)) }), 'seed');
  return (
    <>
      {state.source === 'image' && (
        <Section title="Photo">
          <p className="note">Your photo uses the same overlay, light and finish. Pick a pattern to go back.</p>
          <button type="button" className="btn btn-secondary" onClick={() => update((s) => ({ ...s, source: 'procedural' }))}>
            Use pattern instead
          </button>
        </Section>
      )}
      <Section title="Pattern">
        <div className="style-grid" role="radiogroup" aria-label="Pattern">
          {STYLE_IDS.map((id) => {
            const selected = state.source === 'procedural' && state.style === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={selected}
                className="swatch"
                onClick={() => update((s) => ({ ...s, style: id, source: 'procedural' }))}
              >
                <span className="swatch-img" style={{ width: thumbW, height: thumbH, borderRadius: thumbW * d.cornerRatio }}>
                  <WallpaperCanvas
                    state={{ ...state, source: 'procedural', style: id }}
                    device={state.device}
                    width={thumbW}
                    height={thumbH}
                    priority={1}
                  />
                </span>
                <span className="swatch-label">{STYLE_NAMES[id]}</span>
              </button>
            );
          })}
        </div>
      </Section>
      <Section title="Variation">
        <div className="seed-row">
          <IconButton label="Previous variation" onClick={() => setSeed(state.seed - 1)} disabled={state.seed <= 1}>
            <ChevronLeft />
          </IconButton>
          <div className="seed-slider">
            <Slider label="Seed" value={state.seed} min={1} max={99} step={1} mono onChange={setSeed} />
          </div>
          <IconButton label="Next variation" onClick={() => setSeed(state.seed + 1)} disabled={state.seed >= 99}>
            <ChevronRight />
          </IconButton>
        </div>
      </Section>
    </>
  );
}

function Stripe({ colors }: { colors: string[] }) {
  return (
    <span className="stripe" aria-hidden="true">
      {colors.map((c, i) => (
        <span key={i} style={{ background: c }} />
      ))}
    </span>
  );
}

function ColorTab() {
  const { state, update } = useStore();
  const setColor = (i: number, hex: string) =>
    update((s) => ({ ...s, palette: 'custom', customColors: s.customColors.map((c, j) => (j === i ? hex : c)) }), `color-${i}`);
  return (
    <>
      <Section title="Palette">
        <div className="palette-list" role="radiogroup" aria-label="Palette">
          {PALETTE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={state.palette === id}
              className="palette-row"
              onClick={() => update((s) => ({ ...s, palette: id }))}
            >
              <Stripe colors={PALETTES[id].stops} />
              <span>{PALETTES[id].name}</span>
            </button>
          ))}
          <button
            type="button"
            role="radio"
            aria-checked={state.palette === 'custom'}
            className="palette-row"
            onClick={() => update((s) => ({ ...s, palette: 'custom' }))}
          >
            <Stripe colors={state.customColors} />
            <span>Custom</span>
          </button>
        </div>
      </Section>
      <Section title="Custom gradient">
        <div className="custom-colors">
          {state.customColors.map((c, i) => (
            <div className="color-field" key={i}>
              <label className="color-input">
                <input type="color" value={c} onChange={(e) => setColor(i, e.target.value)} aria-label={`Colour ${i + 1}`} />
                <span className="mono">{c}</span>
              </label>
              {state.customColors.length > 2 && (
                <IconButton
                  label={`Remove colour ${i + 1}`}
                  onClick={() => update((s) => ({ ...s, palette: 'custom', customColors: s.customColors.filter((_, j) => j !== i) }))}
                >
                  <CloseIcon />
                </IconButton>
              )}
            </div>
          ))}
          {state.customColors.length < 3 && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => update((s) => ({ ...s, palette: 'custom', customColors: [...s.customColors, '#ffffff'] }))}
            >
              <PlusIcon /> Add colour
            </button>
          )}
        </div>
        <p className="note">Darkest first. The darkest colour is what the quiet zones under the time fall back to.</p>
      </Section>
    </>
  );
}

function OverlayGlyph({ id }: { id: OverlayId }) {
  // Tiny diagram of where time (bar) and complications (dots) sit.
  const dots: Record<OverlayId, ReactNode> = {
    'time-top': <><rect x="7" y="6" width="14" height="4" rx="1" /><rect x="10" y="3" width="8" height="1.5" rx=".75" /></>,
    'time-bottom': <><rect x="7" y="23" width="14" height="4" rx="1" /><rect x="10" y="28.5" width="8" height="1.5" rx=".75" /></>,
    corners: <><rect x="9" y="8" width="10" height="3.5" rx="1" /><circle cx="6" cy="5" r="1.6" /><circle cx="22" cy="5" r="1.6" /><circle cx="6" cy="28" r="1.6" /><circle cx="22" cy="28" r="1.6" /></>,
    minimal: <rect x="15" y="4" width="8" height="3" rx="1" />,
  };
  return (
    <svg width="28" height="33" viewBox="0 0 28 33" aria-hidden="true">
      <rect x="1" y="1" width="26" height="31" rx="7" fill="none" stroke="currentColor" strokeWidth="1" opacity=".5" />
      <g fill="currentColor">{dots[id]}</g>
    </svg>
  );
}

function LayoutTab() {
  const { state, update } = useStore();
  const set = <K extends keyof WallpaperState['layout']>(k: K, v: WallpaperState['layout'][K]) =>
    update((s) => ({ ...s, layout: { ...s.layout, [k]: v } }), `layout-${k}`);
  return (
    <>
      <Section title="Watch face">
        <div className="overlay-grid" role="radiogroup" aria-label="Watch face layout">
          {OVERLAY_IDS.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={state.layout.overlay === id}
              className="overlay-option"
              onClick={() => update((s) => ({ ...s, layout: { ...s.layout, overlay: id } }))}
            >
              <OverlayGlyph id={id} />
              <span>{OVERLAY_NAMES[id]}</span>
            </button>
          ))}
        </div>
        <p className="note">The pattern stays darker and calmer where the time and complications sit.</p>
      </Section>
      <Section
        title="Position"
        aside={
          <IconButton
            label="Reset position"
            onClick={() => update((s) => ({ ...s, layout: { ...s.layout, scale: 1, offsetX: 0, offsetY: 0, rotation: 0 } }))}
          >
            <ResetIcon />
          </IconButton>
        }
      >
        <Slider label="Scale" value={state.layout.scale} min={0.5} max={2.5} step={0.01} onChange={(v) => set('scale', v)} format={(v) => `${v.toFixed(2)}×`} />
        <Slider label="Horizontal" value={state.layout.offsetX} min={-1} max={1} step={0.01} onChange={(v) => set('offsetX', v)} format={(v) => (v > 0 ? '+' : '') + v.toFixed(2)} />
        <Slider label="Vertical" value={state.layout.offsetY} min={-1} max={1} step={0.01} onChange={(v) => set('offsetY', v)} format={(v) => (v > 0 ? '+' : '') + v.toFixed(2)} />
        <Slider label="Rotation" value={state.layout.rotation} min={-180} max={180} step={1} onChange={(v) => set('rotation', v)} format={(v) => `${Math.round(v)}°`} />
        <p className="note">Drag the watch to move, Shift-drag to rotate, scroll to scale.</p>
      </Section>
    </>
  );
}

function LightDial({ angle }: { angle: number }) {
  const a = (angle * Math.PI) / 180;
  const x = 20 + Math.cos(a) * 14;
  const y = 20 - Math.sin(a) * 14;
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" className="dial">
      <circle cx="20" cy="20" r="14" fill="none" stroke="var(--control)" />
      <line x1="20" y1="20" x2={x} y2={y} stroke="var(--text)" strokeWidth="1.5" />
      <circle cx={x} cy={y} r="3" fill="var(--text)" />
    </svg>
  );
}

function LightTab() {
  const { state, update } = useStore();
  const set = <K extends keyof WallpaperState['light']>(k: K, v: number) =>
    update((s) => ({ ...s, light: { ...s.light, [k]: v } }), `light-${k}`);
  return (
    <Section title="Light">
      <div className="dial-row">
        <LightDial angle={state.light.angle} />
        <div className="grow">
          <Slider label="Direction" value={state.light.angle} min={0} max={360} step={1} onChange={(v) => set('angle', v)} format={(v) => `${Math.round(v)}°`} />
        </div>
      </div>
      <Slider label="Strength" value={state.light.strength} min={0} max={1} step={0.01} onChange={(v) => set('strength', v)} format={pct} />
      <Slider label="Contrast" value={state.light.contrast} min={0} max={1} step={0.01} onChange={(v) => set('contrast', v)} format={pct} />
      <Slider label="Gloss" value={state.light.gloss} min={0} max={1} step={0.01} onChange={(v) => set('gloss', v)} format={pct} />
    </Section>
  );
}

function FinishTab() {
  const { state, update } = useStore();
  const set = <K extends keyof WallpaperState['finish']>(k: K, v: number) =>
    update((s) => ({ ...s, finish: { ...s.finish, [k]: v } }), `finish-${k}`);
  return (
    <Section title="Finish">
      <Slider label="Grain" value={state.finish.grain} min={0} max={1} step={0.01} onChange={(v) => set('grain', v)} format={pct} />
      <Slider label="Vignette" value={state.finish.vignette} min={0} max={1} step={0.01} onChange={(v) => set('vignette', v)} format={pct} />
      <Slider label="OLED black edge" value={state.finish.oled} min={0} max={1} step={0.01} onChange={(v) => set('oled', v)} format={pct} />
      <Slider label="Sharpness" value={state.finish.sharpness} min={0} max={1} step={0.01} onChange={(v) => set('sharpness', v)} format={pct} />
      <p className="note">The OLED edge fades into true black so the wallpaper melts into the watch bezel.</p>
    </Section>
  );
}

function ExportPanel({ onExportZip, busy }: { onExportZip: () => void; busy: boolean }) {
  const { state, update } = useStore();
  const size = exportSize(state.device, state.exportScale);
  return (
    <div className="export-panel">
      <div className="field">
        <div className="field-head">
          <label htmlFor="device-select">Watch</label>
          <span className="num mono">{size.width} x {size.height}</span>
        </div>
        <select
          id="device-select"
          className="select"
          value={state.device}
          onChange={(e) => update((s) => ({ ...s, device: e.target.value as WallpaperState['device'] }))}
        >
          {DEVICES.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label} · {d.models}
            </option>
          ))}
        </select>
      </div>
      <div className="export-row">
        <Segmented
          label="Format"
          value={state.format}
          onChange={(v) => update((s) => ({ ...s, format: v }))}
          options={[
            { value: 'png', label: 'PNG' },
            { value: 'heic', label: 'HEIC', disabled: !api.heicSupported, title: api.heicSupported ? undefined : 'HEIC export needs macOS' },
          ]}
        />
        <Segmented
          label="Size"
          value={state.exportScale}
          onChange={(v) => update((s) => ({ ...s, exportScale: v }))}
          options={[
            { value: 1, label: '1x' },
            { value: 2, label: '2x' },
          ]}
        />
      </div>
      <button type="button" className="btn btn-secondary btn-block" onClick={onExportZip} disabled={busy}>
        <ArchiveIcon /> All sizes as ZIP
      </button>
    </div>
  );
}
