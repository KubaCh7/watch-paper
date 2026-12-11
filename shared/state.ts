import { DEVICES, type DeviceId, type ExportScale } from './devices';

export const STYLE_IDS = [
  'aurora', 'dunes', 'orbit', 'eclipse', 'contour', 'prism',
  'abstraction', 'silk', 'bloom', 'facets', 'ripples', 'starlight', 'ribbons', 'satin',
] as const;
export type StyleId = (typeof STYLE_IDS)[number];

export const STYLE_NAMES: Record<StyleId, string> = {
  aurora: 'Aurora', dunes: 'Dunes', orbit: 'Orbit', eclipse: 'Eclipse', contour: 'Contour',
  prism: 'Prism', abstraction: 'Abstraction', silk: 'Silk', bloom: 'Bloom', facets: 'Facets',
  ripples: 'Ripples', starlight: 'Starlight', ribbons: 'Ribbons', satin: 'Satin',
};

/** Index used by the shader to pick the pattern. Keep in sync with render/shader.ts. */
export function styleIndex(id: StyleId): number {
  return STYLE_IDS.indexOf(id);
}

export const PALETTE_IDS = ['ultraviolet', 'glacier', 'rose', 'ember', 'moss', 'graphite', 'steel', 'indigo', 'desert', 'mono', 'satin'] as const;
export type PaletteId = (typeof PALETTE_IDS)[number];

/** Five stops, darkest first. The darkest stop is what calm zones fall back to. */
export const PALETTES: Record<PaletteId, { name: string; stops: string[] }> = {
  ultraviolet: { name: 'Ultraviolet', stops: ['#120a33', '#3a1785', '#8a34d6', '#e45fc8', '#8fe3f5'] },
  steel: { name: 'Steel', stops: ['#090c11', '#1a2029', '#465160', '#9aa4b3', '#dde3ec'] },
  graphite: { name: 'Graphite', stops: ['#0c0e11', '#2a2f36', '#5d656f', '#aab2bb', '#f0f2f5'] },
  glacier: { name: 'Glacier', stops: ['#0a2240', '#1e5f8c', '#6cb2da', '#c2e7f6', '#f7fcff'] },
  desert: { name: 'Desert', stops: ['#24140d', '#5a3420', '#9a6a4b', '#d8b393', '#f6e9db'] },
  moss: { name: 'Moss', stops: ['#0b1d13', '#1e4a2b', '#4d8a45', '#9dc97a', '#e6f3cc'] },
  ember: { name: 'Ember', stops: ['#260909', '#6b1a17', '#b8432c', '#ee8b5f', '#ffdcbc'] },
  mono: { name: 'Mono', stops: ['#050505', '#2b2b2b', '#646464', '#b0b0b0', '#f5f5f5'] },
  indigo: { name: 'Indigo', stops: ['#0b0b2e', '#22237a', '#4a4fd1', '#8f95f5', '#dfe2ff'] },
  satin: { name: 'Satin', stops: ['#06090d', '#11171e', '#2a3038', '#8d96a2', '#c9d0da'] },
  rose: { name: 'Rose', stops: ['#2a0b18', '#6e1f43', '#c0587a', '#eea0b4', '#fde4ea'] },
};

/** What the two shape sliders mean for each pattern. */
export const SHAPE_LABELS: Record<StyleId, [string, string]> = {
  aurora: ['Flow', 'Band width'],
  dunes: ['Flow', 'Ridge height'],
  orbit: ['Ring spacing', 'Planet size'],
  eclipse: ['Size', 'Corona'],
  contour: ['Density', 'Line width'],
  prism: ['Size', 'Beam width'],
  abstraction: ['Flow', 'Sheet width'],
  silk: ['Flow', 'Fold width'],
  bloom: ['Petals', 'Petal width'],
  facets: ['Points', 'Depth'],
  ripples: ['Frequency', 'Line width'],
  starlight: ['Density', 'Sparkle'],
  ribbons: ['Curve', 'Light band'],
  satin: ['Curve', 'Light band'],
};

/** Patterns whose detail follows layout.layers (sheets, ribbons, rings, petal rows, beam bands, wave sources). */
export const LAYER_STYLES: readonly StyleId[] = ['aurora', 'dunes', 'orbit', 'prism', 'abstraction', 'bloom', 'ripples', 'ribbons'];

export const LIGHT_MODES = ['bloom', 'spot', 'rim'] as const;
export type LightMode = (typeof LIGHT_MODES)[number];
/** Where the gaps between ribbons open wider. */
export const GAP_SIDES = ['even', 'left', 'right'] as const;
export type GapSide = (typeof GAP_SIDES)[number];

export const LEAK_SIDES = ['left', 'right', 'top', 'bottom'] as const;
export type LeakSide = (typeof LEAK_SIDES)[number];

export const OVERLAY_IDS = ['time-top', 'time-bottom', 'corners', 'minimal'] as const;
export type OverlayId = (typeof OVERLAY_IDS)[number];
export const OVERLAY_NAMES: Record<OverlayId, string> = {
  'time-top': 'Time at top',
  'time-bottom': 'Time at bottom',
  corners: 'Four corners',
  minimal: 'Minimal',
};

export interface WallpaperState {
  v: 1;
  name: string;
  /** 'procedural' renders `style`; 'image' uses the imported photo `imageId`. */
  source: 'procedural' | 'image';
  style: StyleId;
  seed: number; // 1..99
  imageId: string | null; // file id inside userData/images, never the bitmap
  palette: PaletteId | 'custom';
  customColors: string[]; // 2-3 hex colours, darkest to lightest preferred
  /** Two pattern-specific shape controls, 0..1 (see SHAPE_LABELS). */
  shape: { a: number; b: number };
  layout: {
    scale: number; // 0.5..2.5
    offsetX: number; // -1..1
    offsetY: number; // -1..1
    rotation: number; // degrees -180..180
    flipX: boolean;
    flipY: boolean;
    layers: number; // 2..9, detail: sheets, bands, rings, petal rows
    overlay: OverlayId;
    gap: number; // 0..1, space between ribbons
    gapSide: GapSide; // which side the gaps widen towards
    gaps: number[]; // 8 per-gap multipliers 0..1 (0.5 = as set by gap), top gap first
  };
  light: {
    angle: number; // degrees 0..360, direction the shading light comes from
    strength: number; // 0..1 shading depth
    contrast: number; // 0..1, 0.5 neutral
    gloss: number; // 0..1
    glow: number; // 0..1 bloom on the brightest tones
    source: {
      on: boolean;
      mode: LightMode;
      intensity: number; // 0..1
      spread: number; // 0..1
      color: string; // hex
      warmth: number; // 0..1, 0.5 neutral
      x: number; // 0..1 across the screen
      y: number; // 0..1 down the screen
    };
  };
  finish: {
    grain: number; // 0..1
    paper: number; // 0..1 paper texture
    matte: number; // 0..1 lifted blacks
    wash: number; // 0..1 colour wash amount
    washColor: string; // hex
    leak: number; // 0..1 light leak
    leakSide: LeakSide;
    vignette: number; // 0..1
    oled: number; // 0..1 deep black blend at edges
    sharpness: number; // 0..1
  };
  device: DeviceId;
  format: 'png' | 'heic';
  exportScale: ExportScale;
}

export const DEFAULT_STATE: WallpaperState = {
  v: 1,
  name: 'Untitled wallpaper',
  source: 'procedural',
  style: 'abstraction',
  seed: 42,
  imageId: null,
  palette: 'glacier',
  customColors: ['#0b1d2a', '#2f8f9d', '#f2e9d8'],
  shape: { a: 0.5, b: 0.5 },
  layout: { scale: 1, offsetX: 0, offsetY: 0, rotation: 0, flipX: false, flipY: false, layers: 5, overlay: 'time-top', gap: 0.15, gapSide: 'even', gaps: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5] },
  light: {
    angle: 135, strength: 0.5, contrast: 0.5, gloss: 0.3, glow: 0.2,
    source: { on: false, mode: 'bloom', intensity: 0.5, spread: 0.5, color: '#ffffff', warmth: 0.5, x: 0.7, y: 0.25 },
  },
  finish: {
    grain: 0.08, paper: 0, matte: 0, wash: 0, washColor: '#d5a5ff', leak: 0, leakSide: 'left',
    vignette: 0.2, oled: 0.3, sharpness: 0.6,
  },
  device: '46',
  format: 'png',
  exportScale: 2,
};

const clamp = (v: unknown, lo: number, hi: number, fallback: number): number => {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  return Math.min(hi, Math.max(lo, n));
};
const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T =>
  (list as readonly unknown[]).includes(v) ? (v as T) : fallback;
const HEX = /^#[0-9a-f]{6}$/i;

/** Accepts anything (parsed JSON, older file) and returns a valid state. Never throws. */
export function normalizeState(input: unknown): WallpaperState {
  const d = DEFAULT_STATE;
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, any>;
  const layout = o.layout ?? {};
  const light = o.light ?? {};
  const src = light.source ?? {};
  const finish = o.finish ?? {};
  const shape = o.shape ?? {};
  const hex = (v: unknown, fallback: string) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : fallback);
  const bool = (v: unknown) => v === true;
  const colors = Array.isArray(o.customColors)
    ? o.customColors.filter((c: unknown) => typeof c === 'string' && HEX.test(c)).slice(0, 3).map((c: string) => c.toLowerCase())
    : [];
  const imageId = typeof o.imageId === 'string' && /^[a-z0-9-]+\.(png|jpe?g|webp)$/i.test(o.imageId) ? o.imageId : null;
  return {
    v: 1,
    name: typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, 60) : d.name,
    source: o.source === 'image' && imageId ? 'image' : 'procedural',
    style: oneOf(o.style, STYLE_IDS, d.style),
    seed: Math.round(clamp(o.seed, 1, 99, d.seed)),
    imageId,
    palette: o.palette === 'custom' ? 'custom' : oneOf(o.palette, PALETTE_IDS, d.palette),
    customColors: colors.length >= 2 ? colors : [...d.customColors],
    shape: { a: clamp(shape.a, 0, 1, d.shape.a), b: clamp(shape.b, 0, 1, d.shape.b) },
    layout: {
      scale: clamp(layout.scale, 0.5, 2.5, d.layout.scale),
      offsetX: clamp(layout.offsetX, -1, 1, d.layout.offsetX),
      offsetY: clamp(layout.offsetY, -1, 1, d.layout.offsetY),
      rotation: clamp(layout.rotation, -180, 180, d.layout.rotation),
      flipX: bool(layout.flipX),
      flipY: bool(layout.flipY),
      layers: Math.round(clamp(layout.layers, 2, 9, d.layout.layers)),
      overlay: oneOf(layout.overlay, OVERLAY_IDS, d.layout.overlay),
      gap: clamp(layout.gap, 0, 1, d.layout.gap),
      gapSide: oneOf(layout.gapSide, GAP_SIDES, d.layout.gapSide),
      gaps: d.layout.gaps.map((v, i) => clamp(Array.isArray(layout.gaps) ? layout.gaps[i] : undefined, 0, 1, v)),
    },
    light: {
      angle: clamp(light.angle, 0, 360, d.light.angle),
      strength: clamp(light.strength, 0, 1, d.light.strength),
      contrast: clamp(light.contrast, 0, 1, d.light.contrast),
      gloss: clamp(light.gloss, 0, 1, d.light.gloss),
      glow: clamp(light.glow, 0, 1, d.light.glow),
      source: {
        on: bool(src.on),
        mode: oneOf(src.mode, LIGHT_MODES, d.light.source.mode),
        intensity: clamp(src.intensity, 0, 1, d.light.source.intensity),
        spread: clamp(src.spread, 0, 1, d.light.source.spread),
        color: hex(src.color, d.light.source.color),
        warmth: clamp(src.warmth, 0, 1, d.light.source.warmth),
        x: clamp(src.x, 0, 1, d.light.source.x),
        y: clamp(src.y, 0, 1, d.light.source.y),
      },
    },
    finish: {
      grain: clamp(finish.grain, 0, 1, d.finish.grain),
      paper: clamp(finish.paper, 0, 1, d.finish.paper),
      matte: clamp(finish.matte, 0, 1, d.finish.matte),
      wash: clamp(finish.wash, 0, 1, d.finish.wash),
      washColor: hex(finish.washColor, d.finish.washColor),
      leak: clamp(finish.leak, 0, 1, d.finish.leak),
      leakSide: oneOf(finish.leakSide, LEAK_SIDES, d.finish.leakSide),
      vignette: clamp(finish.vignette, 0, 1, d.finish.vignette),
      oled: clamp(finish.oled, 0, 1, d.finish.oled),
      sharpness: clamp(finish.sharpness, 0, 1, d.finish.sharpness),
    },
    device: oneOf(o.device, DEVICES.map((x) => x.id), d.device),
    format: o.format === 'heic' ? 'heic' : 'png',
    exportScale: o.exportScale === 1 ? 1 : 2,
  };
}

export function serializeState(s: WallpaperState): string {
  return JSON.stringify(s);
}

export function parseState(json: string): WallpaperState {
  try {
    return normalizeState(JSON.parse(json));
  } catch {
    return normalizeState({});
  }
}

export function statesEqual(a: WallpaperState, b: WallpaperState): boolean {
  return serializeState(a) === serializeState(b);
}

/** Palette stops actually used for rendering (custom colours are stretched to 5 stops). */
export function resolveStops(s: WallpaperState): string[] {
  if (s.palette !== 'custom') return PALETTES[s.palette].stops;
  const c = s.customColors;
  if (c.length === 2) return [c[0], mixHex(c[0], c[1], 0.25), mixHex(c[0], c[1], 0.5), mixHex(c[0], c[1], 0.75), c[1]];
  return [c[0], mixHex(c[0], c[1], 0.5), c[1], mixHex(c[1], c[2], 0.5), c[2]];
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mixHex(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const m = ca.map((v, i) => Math.round(v + (cb[i] - v) * t));
  return '#' + m.map((v) => v.toString(16).padStart(2, '0')).join('');
}

/** Small seeded PRNG (mulberry32) so shuffle can be reproduced in tests. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Randomise style, colour, layout, light and finish. Keeps name, source, image, device and export options. */
export function shuffleState(s: WallpaperState, random: () => number = Math.random): WallpaperState {
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(random() * list.length)];
  const r = (lo: number, hi: number, digits = 2) => Number((lo + random() * (hi - lo)).toFixed(digits));
  return normalizeState({
    ...s,
    style: pick(STYLE_IDS),
    seed: 1 + Math.floor(random() * 99),
    palette: pick(PALETTE_IDS),
    shape: { a: r(0.2, 0.8), b: r(0.2, 0.8) },
    layout: {
      ...s.layout,
      scale: r(0.8, 1.6), offsetX: r(-0.3, 0.3), offsetY: r(-0.3, 0.3), rotation: Math.round(r(-45, 45, 0)),
      flipX: random() < 0.5, flipY: false, layers: 3 + Math.floor(random() * 5),
      gap: r(0, 0.5), gapSide: GAP_SIDES[Math.floor(random() * GAP_SIDES.length)],
      gaps: s.layout.gaps.map(() => r(0.2, 0.8)),
    },
    light: {
      angle: Math.round(r(0, 360, 0)), strength: r(0.3, 0.8), contrast: r(0.4, 0.7), gloss: r(0.1, 0.7), glow: r(0, 0.5),
      source: { ...s.light.source, on: random() < 0.35, mode: pick(LIGHT_MODES), intensity: r(0.3, 0.7), spread: r(0.3, 0.7), x: r(0.15, 0.85), y: r(0.15, 0.85) },
    },
    finish: { ...s.finish, grain: r(0, 0.2), vignette: r(0, 0.4), oled: r(0.1, 0.6), sharpness: r(0.4, 0.9) },
  });
}
