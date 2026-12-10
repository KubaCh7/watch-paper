import { DEVICES, type DeviceId, type ExportScale } from './devices';

export const STYLE_IDS = [
  'aurora', 'dunes', 'orbit', 'eclipse', 'contour', 'prism',
  'abstraction', 'silk', 'bloom', 'facets', 'ripples', 'starlight',
] as const;
export type StyleId = (typeof STYLE_IDS)[number];

export const STYLE_NAMES: Record<StyleId, string> = {
  aurora: 'Aurora', dunes: 'Dunes', orbit: 'Orbit', eclipse: 'Eclipse', contour: 'Contour',
  prism: 'Prism', abstraction: 'Abstraction', silk: 'Silk', bloom: 'Bloom', facets: 'Facets',
  ripples: 'Ripples', starlight: 'Starlight',
};

/** Index used by the shader to pick the pattern. Keep in sync with render/shader.ts. */
export function styleIndex(id: StyleId): number {
  return STYLE_IDS.indexOf(id);
}

export const PALETTE_IDS = ['ultraviolet', 'graphite', 'glacier', 'desert', 'moss', 'ember', 'mono'] as const;
export type PaletteId = (typeof PALETTE_IDS)[number];

/** Five stops, darkest first. The darkest stop is what calm zones fall back to. */
export const PALETTES: Record<PaletteId, { name: string; stops: string[] }> = {
  ultraviolet: { name: 'Ultraviolet', stops: ['#05030f', '#1d0f4a', '#4b23a8', '#c24fd8', '#ffd2f4'] },
  graphite: { name: 'Graphite', stops: ['#050607', '#191c20', '#3b4148', '#7c858f', '#dfe4e8'] },
  glacier: { name: 'Glacier', stops: ['#020a12', '#06304a', '#0f6f8f', '#59c3d6', '#e6fbff'] },
  desert: { name: 'Desert', stops: ['#0d0704', '#3d1d0e', '#9a4c22', '#e39b5b', '#fde7c4'] },
  moss: { name: 'Moss', stops: ['#030805', '#10291a', '#2e5f33', '#86a85a', '#e9f2c8'] },
  ember: { name: 'Ember', stops: ['#0a0202', '#3a0806', '#9c1c0c', '#f0641c', '#ffd88a'] },
  mono: { name: 'Mono', stops: ['#000000', '#1f1f1f', '#555555', '#a8a8a8', '#ffffff'] },
};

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
  layout: {
    scale: number; // 0.5..2.5
    offsetX: number; // -1..1
    offsetY: number; // -1..1
    rotation: number; // degrees -180..180
    overlay: OverlayId;
  };
  light: {
    angle: number; // degrees 0..360, direction light comes from
    strength: number; // 0..1
    contrast: number; // 0..1, 0.5 neutral
    gloss: number; // 0..1
  };
  finish: {
    grain: number; // 0..1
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
  style: 'aurora',
  seed: 42,
  imageId: null,
  palette: 'glacier',
  customColors: ['#0b1d2a', '#2f8f9d', '#f2e9d8'],
  layout: { scale: 1, offsetX: 0, offsetY: 0, rotation: 0, overlay: 'time-top' },
  light: { angle: 135, strength: 0.5, contrast: 0.5, gloss: 0.3 },
  finish: { grain: 0.15, vignette: 0.35, oled: 0.6, sharpness: 0.5 },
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
  const finish = o.finish ?? {};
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
    layout: {
      scale: clamp(layout.scale, 0.5, 2.5, d.layout.scale),
      offsetX: clamp(layout.offsetX, -1, 1, d.layout.offsetX),
      offsetY: clamp(layout.offsetY, -1, 1, d.layout.offsetY),
      rotation: clamp(layout.rotation, -180, 180, d.layout.rotation),
      overlay: oneOf(layout.overlay, OVERLAY_IDS, d.layout.overlay),
    },
    light: {
      angle: clamp(light.angle, 0, 360, d.light.angle),
      strength: clamp(light.strength, 0, 1, d.light.strength),
      contrast: clamp(light.contrast, 0, 1, d.light.contrast),
      gloss: clamp(light.gloss, 0, 1, d.light.gloss),
    },
    finish: {
      grain: clamp(finish.grain, 0, 1, d.finish.grain),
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
    layout: { ...s.layout, scale: r(0.8, 1.6), offsetX: r(-0.3, 0.3), offsetY: r(-0.3, 0.3), rotation: Math.round(r(-45, 45, 0)) },
    light: { angle: Math.round(r(0, 360, 0)), strength: r(0.2, 0.8), contrast: r(0.35, 0.75), gloss: r(0, 0.7) },
    finish: { grain: r(0, 0.35), vignette: r(0.1, 0.6), oled: r(0.3, 0.9), sharpness: r(0.3, 0.8) },
  });
}
