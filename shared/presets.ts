import { DEFAULT_STATE, normalizeState, type WallpaperState } from './state';

/** Ready-made wallpapers. Each is a full state, so it can be opened, edited and exported like any other. */
export interface Preset {
  id: string;
  name: string;
  state: WallpaperState;
}

type Partial2<T> = { [K in keyof T]?: T[K] extends object ? Partial2<T[K]> : T[K] };

function preset(id: string, name: string, p: Partial2<WallpaperState>): Preset {
  const d = DEFAULT_STATE;
  const state = normalizeState({
    ...d,
    ...p,
    name,
    shape: { ...d.shape, ...p.shape },
    layout: { ...d.layout, ...p.layout },
    light: { ...d.light, ...p.light, source: { ...d.light.source, ...p.light?.source } },
    finish: { ...d.finish, ...p.finish },
  });
  return { id, name, state };
}

export const PRESETS: Preset[] = [
  preset('graphite-silk', 'Graphite Silk', {
    style: 'silk', seed: 12, palette: 'graphite', shape: { a: 0.35, b: 0.62 },
    layout: { rotation: -8 }, light: { angle: 120, strength: 0.75, contrast: 0.68, gloss: 0.75, glow: 0.1 },
    finish: { grain: 0.05, vignette: 0.35, oled: 0.35, sharpness: 0.7 },
  }),
  preset('ultraviolet-aurora', 'Ultraviolet Aurora', {
    style: 'aurora', seed: 7, palette: 'ultraviolet', shape: { a: 0.55, b: 0.45 },
    light: { strength: 0.55, contrast: 0.6, gloss: 0.4, glow: 0.35 },
  }),
  preset('glacier-abstraction', 'Glacier Abstraction', {
    style: 'abstraction', seed: 42, palette: 'glacier', shape: { a: 0.5, b: 0.5 },
    light: { strength: 0.6, gloss: 0.35 },
  }),
  preset('desert-dunes', 'Desert Dunes', {
    style: 'dunes', seed: 23, palette: 'desert', shape: { a: 0.45, b: 0.6 },
    light: { angle: 60, strength: 0.65, contrast: 0.55, gloss: 0.2, glow: 0.15 }, finish: { grain: 0.12 },
  }),
  preset('moss-bloom', 'Moss Bloom', {
    style: 'bloom', seed: 31, palette: 'moss', shape: { a: 0.5, b: 0.55 }, layout: { layers: 5 },
    light: { strength: 0.6, contrast: 0.55, gloss: 0.35, glow: 0.15 },
  }),
  preset('graphite-starlight', 'Graphite Starlight', {
    style: 'starlight', seed: 5, palette: 'graphite', shape: { a: 0.55, b: 0.6 },
    light: { strength: 0.2, contrast: 0.6, gloss: 0.1, glow: 0.3 }, finish: { vignette: 0.4 },
  }),
  preset('ember-orbit', 'Ember Orbit', {
    style: 'orbit', seed: 18, palette: 'ember', shape: { a: 0.45, b: 0.55 },
    light: { angle: 45, strength: 0.6, contrast: 0.6, gloss: 0.5, glow: 0.3 },
  }),
  preset('indigo-eclipse', 'Indigo Eclipse', {
    style: 'eclipse', seed: 9, palette: 'indigo', shape: { a: 0.55, b: 0.6 },
    light: { angle: 30, strength: 0.6, contrast: 0.62, gloss: 0.4, glow: 0.4 },
  }),
  preset('rose-silk', 'Rose Silk', {
    style: 'silk', seed: 44, palette: 'rose', shape: { a: 0.6, b: 0.45 },
    layout: { rotation: 20 }, light: { angle: 100, strength: 0.65, contrast: 0.55, gloss: 0.6, glow: 0.2 },
  }),
  preset('mono-facets', 'Mono Facets', {
    style: 'facets', seed: 3, palette: 'mono', shape: { a: 0.5, b: 0.55 },
    light: { angle: 135, strength: 0.6, contrast: 0.6, gloss: 0.3 },
  }),
  preset('glacier-prism', 'Glacier Prism', {
    style: 'prism', seed: 14, palette: 'glacier', shape: { a: 0.5, b: 0.55 }, layout: { layers: 6 },
    light: { strength: 0.55, contrast: 0.55, gloss: 0.45, glow: 0.25 },
  }),
  preset('ultraviolet-ripples', 'Ultraviolet Ripples', {
    style: 'ripples', seed: 27, palette: 'ultraviolet', shape: { a: 0.45, b: 0.5 }, layout: { layers: 5 },
    light: { strength: 0.5, contrast: 0.6, gloss: 0.3, glow: 0.3 },
  }),
  preset('desert-contour', 'Desert Contour', {
    style: 'contour', seed: 51, palette: 'desert', shape: { a: 0.5, b: 0.45 },
    light: { strength: 0.4, contrast: 0.5 }, finish: { grain: 0.1, paper: 0.35 },
  }),
  preset('indigo-aurora', 'Indigo Aurora', {
    style: 'aurora', seed: 63, palette: 'indigo', shape: { a: 0.7, b: 0.6 }, layout: { layers: 6 },
    light: { strength: 0.5, contrast: 0.6, gloss: 0.45, glow: 0.4 },
  }),
  preset('moss-dunes', 'Moss Dunes', {
    style: 'dunes', seed: 38, palette: 'moss', shape: { a: 0.55, b: 0.45 }, layout: { layers: 4 },
    light: { angle: 150, strength: 0.6, contrast: 0.55, gloss: 0.3 }, finish: { matte: 0.15 },
  }),
  preset('ember-abstraction', 'Ember Abstraction', {
    style: 'abstraction', seed: 77, palette: 'ember', shape: { a: 0.6, b: 0.4 }, layout: { rotation: 25 },
    light: { strength: 0.6, contrast: 0.6, gloss: 0.4, glow: 0.2 },
  }),
];

export function getPreset(id: string): Preset | undefined {
  return PRESETS.find((p) => p.id === id);
}
