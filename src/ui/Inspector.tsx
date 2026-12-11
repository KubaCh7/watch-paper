import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { DEVICES, exportSize, getDevice } from '../../shared/devices';
import {
  DEFAULT_STATE, GAP_SIDES, LAYER_STYLES, LEAK_SIDES, LIGHT_MODES, OVERLAY_IDS, OVERLAY_NAMES, PALETTE_IDS, PALETTES, SHAPE_LABELS,
  STYLE_IDS, STYLE_NAMES, mixHex, type GapSide, type LeakSide, type LightMode, type OverlayId, type WallpaperState,
} from '../../shared/state';
import { api } from '../api';
import { useStore } from '../store';
import { ColorField, IconButton, Section, Segmented, Slider, Switch } from './controls';
import { ArchiveIcon, ChevronLeft, ChevronRight, CloseIcon, FlipHIcon, FlipVIcon, PlusIcon, ResetIcon } from './icons';
import { WallpaperCanvas } from './WallpaperCanvas';
import { PublishButton } from './Account';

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
  const setShape = (k: 'a' | 'b', v: number) => update((s) => ({ ...s, shape: { ...s.shape, [k]: v } }), `shape-${k}`);
  const [labelA, labelB] = SHAPE_LABELS[state.style];
  const procedural = state.source === 'procedural';
  return (
    <>
      {!procedural && (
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
            const selected = procedural && state.style === id;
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
      {procedural && (
        <Section
          title={`Shape · ${STYLE_NAMES[state.style]}`}
          aside={
            <IconButton label="Reset shape" onClick={() => update((s) => ({ ...s, shape: { ...DEFAULT_STATE.shape } }))}>
              <ResetIcon />
            </IconButton>
          }
        >
          <Slider label={labelA} value={state.shape.a} min={0} max={1} step={0.01} onChange={(v) => setShape('a', v)} format={pct} />
          <Slider label={labelB} value={state.shape.b} min={0} max={1} step={0.01} onChange={(v) => setShape('b', v)} format={pct} />
          {LAYER_STYLES.includes(state.style) && (
            <Slider
              label={state.style === 'ribbons' ? 'Ribbons' : 'Layers'}
              value={state.layout.layers}
              min={2}
              max={9}
              step={1}
              onChange={(v) => update((s) => ({ ...s, layout: { ...s.layout, layers: v } }), 'layout-layers')}
            />
          )}
          {state.style === 'ribbons' && (
            <>
              <Slider
                label="Spacing"
                value={state.layout.gap}
                min={0}
                max={1}
                step={0.01}
                format={pct}
                onChange={(v) => update((s) => ({ ...s, layout: { ...s.layout, gap: v } }), 'layout-gap')}
              />
              <Segmented
                label="Spacing side"
                value={state.layout.gapSide}
                onChange={(v) => update((s) => ({ ...s, layout: { ...s.layout, gapSide: v } }))}
                options={GAP_SIDES.map((side) => ({ value: side, label: GAP_SIDE_NAMES[side], disabled: state.layout.gap === 0 }))}
              />
              {state.layout.gaps.slice(0, state.layout.layers - 1).map((v, i) => (
                <Slider
                  key={i}
                  label={i === 0 ? 'Gap 1 (top)' : `Gap ${i + 1}`}
                  value={v}
                  min={0}
                  max={1}
                  step={0.01}
                  format={(x) => `${Math.round(x * 200)}%`}
                  disabled={state.layout.gap === 0}
                  onChange={(x) =>
                    update((s) => ({ ...s, layout: { ...s.layout, gaps: s.layout.gaps.map((g, j) => (j === i ? x : g)) } }), `layout-gap-${i}`)
                  }
                />
              ))}
            </>
          )}
        </Section>
      )}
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

const CUSTOM_NAMES = ['Shadow', 'Middle', 'Highlight'];

function ColorTab() {
  const { state, update } = useStore();
  const setColor = (i: number, hex: string) =>
    update((s) => ({ ...s, palette: 'custom', customColors: s.customColors.map((c, j) => (j === i ? hex : c)) }), `color-${i}`);
  const setLight = (k: 'glow' | 'contrast', v: number) => update((s) => ({ ...s, light: { ...s.light, [k]: v } }), `light-${k}`);
  const names = state.customColors.length === 2 ? ['Shadow', 'Highlight'] : CUSTOM_NAMES;
  return (
    <>
      <Section title="Palette">
        <div className="palette-grid" role="radiogroup" aria-label="Palette">
          {PALETTE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={state.palette === id}
              className="palette-tile"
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
            className="palette-tile"
            onClick={() => update((s) => ({ ...s, palette: 'custom' }))}
          >
            <Stripe colors={state.customColors} />
            <span>Custom</span>
          </button>
        </div>
      </Section>
      <Section title="Custom colours">
        <div className="custom-colors">
          {state.customColors.map((c, i) => (
            <ColorField key={i} label={names[i]} value={c} onChange={(hex) => setColor(i, hex)}>
              {state.customColors.length > 2 && (
                <IconButton
                  label={`Remove ${names[i].toLowerCase()} colour`}
                  onClick={() => update((s) => ({ ...s, palette: 'custom', customColors: s.customColors.filter((_, j) => j !== i) }))}
                >
                  <CloseIcon />
                </IconButton>
              )}
            </ColorField>
          ))}
          {state.customColors.length < 3 && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() =>
                update((s) => ({ ...s, palette: 'custom', customColors: [s.customColors[0], mixHex(s.customColors[0], s.customColors[1], 0.5), s.customColors[1]] }))
              }
            >
              <PlusIcon /> Add a middle colour
            </button>
          )}
        </div>
        <p className="note">Editing a colour switches to Custom. The shadow colour is what the quiet zones under the time fall back to.</p>
      </Section>
      <Section title="Tone">
        <Slider label="Glow" value={state.light.glow} min={0} max={1} step={0.01} onChange={(v) => setLight('glow', v)} format={pct} />
        <Slider label="Contrast" value={state.light.contrast} min={0} max={1} step={0.01} onChange={(v) => setLight('contrast', v)} format={pct} />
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

const signed = (v: number) => (v > 0 ? '+' : '') + Math.round(v * 100) + '%';

function LayoutTab() {
  const { state, update } = useStore();
  const set = <K extends keyof WallpaperState['layout']>(k: K, v: WallpaperState['layout'][K]) =>
    update((s) => ({ ...s, layout: { ...s.layout, [k]: v } }), `layout-${k}`);
  const usesLayers = state.source === 'procedural' && LAYER_STYLES.includes(state.style);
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
        title="Transform"
        aside={
          <IconButton
            label="Reset transform"
            onClick={() =>
              update((s) => ({ ...s, layout: { ...s.layout, scale: 1, offsetX: 0, offsetY: 0, rotation: 0, flipX: false, flipY: false } }))
            }
          >
            <ResetIcon />
          </IconButton>
        }
      >
        <Slider label="Horizontal" value={state.layout.offsetX} min={-1} max={1} step={0.01} onChange={(v) => set('offsetX', v)} format={signed} />
        <Slider label="Vertical" value={state.layout.offsetY} min={-1} max={1} step={0.01} onChange={(v) => set('offsetY', v)} format={signed} />
        <Slider label="Scale" value={state.layout.scale} min={0.5} max={2.5} step={0.01} onChange={(v) => set('scale', v)} format={pct} />
        <Slider label="Rotation" value={state.layout.rotation} min={-180} max={180} step={1} onChange={(v) => set('rotation', v)} format={(v) => `${Math.round(v)}°`} />
        <div className="flip-row" role="group" aria-label="Flip">
          <button type="button" className="btn btn-secondary" aria-pressed={state.layout.flipX} onClick={() => set('flipX', !state.layout.flipX)}>
            <FlipHIcon /> Flip horizontal
          </button>
          <button type="button" className="btn btn-secondary" aria-pressed={state.layout.flipY} onClick={() => set('flipY', !state.layout.flipY)}>
            <FlipVIcon /> Flip vertical
          </button>
        </div>
        <p className="note">Drag the watch to move, Shift-drag to rotate, scroll to scale.</p>
      </Section>
      <Section title="Detail">
        <Slider
          label="Layers"
          value={state.layout.layers}
          min={2}
          max={9}
          step={1}
          disabled={!usesLayers}
          onChange={(v) => set('layers', v)}
        />
        {!usesLayers && (
          <p className="note">
            {state.source === 'image' ? 'Photos have no layers.' : `${STYLE_NAMES[state.style]} has no layers; use Shape on the Style tab.`}
          </p>
        )}
      </Section>
    </>
  );
}

function LightDial({ angle, off }: { angle: number; off?: boolean }) {
  const a = (angle * Math.PI) / 180;
  const x = 20 + Math.cos(a) * 14;
  const y = 20 - Math.sin(a) * 14;
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" className="dial" opacity={off ? 0.4 : 1}>
      <circle cx="20" cy="20" r="14" fill="none" stroke="var(--control)" />
      <line x1="20" y1="20" x2={x} y2={y} stroke="var(--text)" strokeWidth="1.5" />
      <circle cx={x} cy={y} r="3" fill="var(--text)" />
    </svg>
  );
}

const MODE_NAMES: Record<LightMode, string> = { bloom: 'Bloom', spot: 'Spotlight', rim: 'Rim' };

function LightTab() {
  const { state, update } = useStore();
  const set = <K extends keyof WallpaperState['light']>(k: K, v: number) =>
    update((s) => ({ ...s, light: { ...s.light, [k]: v } }), `light-${k}`);
  const src = state.light.source;
  const setSrc = <K extends keyof WallpaperState['light']['source']>(k: K, v: WallpaperState['light']['source'][K]) =>
    update((s) => ({ ...s, light: { ...s.light, source: { ...s.light.source, [k]: v } } }), `src-${k}`);
  return (
    <>
      <Section
        title="Light source"
        aside={<Switch label="Enable" ariaLabel="Enable light source" checked={src.on} onChange={(v) => setSrc('on', v)} />}
      >
        <Segmented
          label="Kind"
          hideLabel
          value={src.mode}
          onChange={(v) => setSrc('mode', v)}
          options={LIGHT_MODES.map((m) => ({ value: m, label: MODE_NAMES[m], disabled: !src.on }))}
        />
        <Slider label="Intensity" value={src.intensity} min={0} max={1} step={0.01} disabled={!src.on} onChange={(v) => setSrc('intensity', v)} format={pct} />
        <Slider label="Spread" value={src.spread} min={0} max={1} step={0.01} disabled={!src.on} onChange={(v) => setSrc('spread', v)} format={pct} />
        <Slider label="Warmth" value={src.warmth} min={0} max={1} step={0.01} disabled={!src.on} onChange={(v) => setSrc('warmth', v)} format={(v) => (v === 0.5 ? 'Neutral' : v > 0.5 ? `Warm ${Math.round((v - 0.5) * 200)}%` : `Cool ${Math.round((0.5 - v) * 200)}%`)} />
        <ColorField label="Colour" value={src.color} onChange={(hex) => setSrc('color', hex)} />
        <Slider label="Horizontal" value={src.x} min={0} max={1} step={0.01} disabled={!src.on} onChange={(v) => setSrc('x', v)} format={pct} />
        <Slider label="Vertical" value={src.y} min={0} max={1} step={0.01} disabled={!src.on} onChange={(v) => setSrc('y', v)} format={pct} />
        <p className="note">{src.on ? 'Drag the light on the watch to move it.' : 'Turn the light on to place a glow, a spotlight or a rim light on the wallpaper.'}</p>
      </Section>
      <Section
        title="Shading"
        aside={
          <IconButton
            label="Reset light"
            onClick={() => update((s) => ({ ...s, light: { ...DEFAULT_STATE.light, source: { ...DEFAULT_STATE.light.source } } }))}
          >
            <ResetIcon />
          </IconButton>
        }
      >
        <div className="dial-row">
          <LightDial angle={state.light.angle} off={src.on} />
          <div className="grow">
            <Slider label="Direction" value={state.light.angle} min={0} max={360} step={1} disabled={src.on} onChange={(v) => set('angle', v)} format={(v) => `${Math.round(v)}°`} />
          </div>
        </div>
        {src.on && <p className="note">Shading follows the light source.</p>}
        <Slider label="Depth" value={state.light.strength} min={0} max={1} step={0.01} onChange={(v) => set('strength', v)} format={pct} />
        <Slider label="Gloss" value={state.light.gloss} min={0} max={1} step={0.01} onChange={(v) => set('gloss', v)} format={pct} />
      </Section>
    </>
  );
}

const SIDE_NAMES: Record<LeakSide, string> = { left: 'Left', right: 'Right', top: 'Top', bottom: 'Bottom' };
const GAP_SIDE_NAMES: Record<GapSide, string> = { even: 'Even', left: 'Wider left', right: 'Wider right' };

function FinishTab() {
  const { state, update } = useStore();
  const set = <K extends keyof WallpaperState['finish']>(k: K, v: WallpaperState['finish'][K]) =>
    update((s) => ({ ...s, finish: { ...s.finish, [k]: v } }), `finish-${k}`);
  const f = state.finish;
  return (
    <>
      <Section
        title="Texture"
        aside={
          <IconButton label="Reset effects" onClick={() => update((s) => ({ ...s, finish: { ...DEFAULT_STATE.finish } }))}>
            <ResetIcon />
          </IconButton>
        }
      >
        <Slider label="Grain" value={f.grain} min={0} max={1} step={0.01} onChange={(v) => set('grain', v)} format={pct} />
        <Slider label="Paper" value={f.paper} min={0} max={1} step={0.01} onChange={(v) => set('paper', v)} format={pct} />
        <Slider label="Sharpness" value={f.sharpness} min={0} max={1} step={0.01} onChange={(v) => set('sharpness', v)} format={pct} />
      </Section>
      <Section title="Tone">
        <Slider label="Matte fade" value={f.matte} min={0} max={1} step={0.01} onChange={(v) => set('matte', v)} format={pct} />
        <Slider label="Colour wash" value={f.wash} min={0} max={1} step={0.01} onChange={(v) => set('wash', v)} format={pct} />
        <ColorField label="Wash colour" value={f.washColor} onChange={(hex) => set('washColor', hex)} />
      </Section>
      <Section title="Light leak">
        <Slider label="Intensity" value={f.leak} min={0} max={1} step={0.01} onChange={(v) => set('leak', v)} format={pct} />
        <Segmented
          label="Side"
          hideLabel
          value={f.leakSide}
          onChange={(v) => set('leakSide', v)}
          options={LEAK_SIDES.map((side) => ({ value: side, label: SIDE_NAMES[side], disabled: f.leak === 0 }))}
        />
      </Section>
      <Section title="Edges">
        <Slider label="Vignette" value={f.vignette} min={0} max={1} step={0.01} onChange={(v) => set('vignette', v)} format={pct} />
        <Slider label="OLED black edge" value={f.oled} min={0} max={1} step={0.01} onChange={(v) => set('oled', v)} format={pct} />
        <p className="note">The OLED edge fades into true black so the wallpaper melts into the watch bezel.</p>
      </Section>
    </>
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
      <PublishButton />
    </div>
  );
}
