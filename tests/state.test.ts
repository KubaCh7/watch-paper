import { describe, expect, it } from 'vitest';
import { createHistory, push, redo, undo } from '../shared/history';
import { normalizeLibrary } from '../shared/library';
import {
  DEFAULT_STATE, normalizeState, parseState, PALETTES, resolveStops, rng, serializeState, shuffleState, statesEqual,
  SHAPE_LABELS, STYLE_IDS, type WallpaperState,
} from '../shared/state';

describe('state serialization', () => {
  it('round-trips through JSON unchanged', () => {
    const s: WallpaperState = { ...DEFAULT_STATE, name: 'Night aurora', seed: 7, palette: 'ember', layout: { ...DEFAULT_STATE.layout, rotation: -30 } };
    const back = parseState(serializeState(s));
    expect(back).toEqual(s);
    expect(serializeState(back)).toBe(serializeState(s));
  });

  it('is plain JSON: no functions, no undefined, no class instances', () => {
    const json = serializeState(DEFAULT_STATE);
    expect(JSON.parse(json)).toEqual(DEFAULT_STATE);
    expect(json).not.toContain('undefined');
  });

  it('every default round-trips for every style', () => {
    for (const style of STYLE_IDS) {
      const s = normalizeState({ ...DEFAULT_STATE, style });
      expect(parseState(serializeState(s))).toEqual(s);
    }
  });

  it('repairs broken input instead of throwing', () => {
    expect(parseState('not json')).toEqual(DEFAULT_STATE);
    const s = normalizeState({ seed: 500, style: 'nope', layout: { scale: -3, overlay: 'x' }, light: { contrast: 'a' }, customColors: ['#zzz', '#ABCDEF'] });
    expect(s.seed).toBe(99);
    expect(s.style).toBe(DEFAULT_STATE.style);
    expect(s.layout.scale).toBe(0.5);
    expect(s.layout.overlay).toBe('time-top');
    expect(s.light.contrast).toBe(0.5);
    expect(s.customColors).toEqual(DEFAULT_STATE.customColors); // one valid colour is not enough
  });

  it('upgrades a v1 state saved before shape, light source and tone existed', () => {
    const old = { v: 1, name: 'Old', style: 'silk', seed: 3, palette: 'moss', layout: { scale: 1.2, offsetX: 0, offsetY: 0, rotation: 10, overlay: 'minimal' }, light: { angle: 90, strength: 0.4, contrast: 0.6, gloss: 0.2 }, finish: { grain: 0.1, vignette: 0.3, oled: 0.2, sharpness: 0.5 } };
    const s = normalizeState(old);
    expect(s.layout.rotation).toBe(10);
    expect(s.light.contrast).toBe(0.6);
    expect(s.shape).toEqual(DEFAULT_STATE.shape);
    expect(s.light.source).toEqual(DEFAULT_STATE.light.source);
    expect(s.finish.paper).toBe(0);
    expect(s.layout.flipX).toBe(false);
    expect(s.layout.layers).toBe(DEFAULT_STATE.layout.layers);
  });

  it('clamps the new controls and rejects bad colours and modes', () => {
    const s = normalizeState({
      shape: { a: 4, b: -1 },
      layout: { layers: 3.6, flipX: 'yes', flipY: true },
      light: { glow: 2, source: { on: 1, mode: 'laser', color: 'red', x: 3, y: -2 } },
      finish: { washColor: '#ABCDEF', leakSide: 'middle', paper: 0.4 },
    });
    expect(s.shape).toEqual({ a: 1, b: 0 });
    expect(s.layout.layers).toBe(4);
    expect(s.layout.flipX).toBe(false);
    expect(s.layout.flipY).toBe(true);
    expect(s.light.glow).toBe(1);
    expect(s.light.source.on).toBe(false);
    expect(s.light.source.mode).toBe('bloom');
    expect(s.light.source.color).toBe('#ffffff');
    expect([s.light.source.x, s.light.source.y]).toEqual([1, 0]);
    expect(s.finish.washColor).toBe('#abcdef');
    expect(s.finish.leakSide).toBe('left');
    expect(s.finish.paper).toBe(0.4);
  });

  it('every style has two shape labels', () => {
    for (const style of STYLE_IDS) expect(SHAPE_LABELS[style]).toHaveLength(2);
  });

  it('rounds the seed and keeps it in 1..99', () => {
    expect(normalizeState({ seed: 0 }).seed).toBe(1);
    expect(normalizeState({ seed: 12.6 }).seed).toBe(13);
  });

  it('refuses image ids that could escape the images folder', () => {
    expect(normalizeState({ source: 'image', imageId: '../../etc/passwd' }).imageId).toBeNull();
    expect(normalizeState({ source: 'image', imageId: '../../etc/passwd' }).source).toBe('procedural');
    expect(normalizeState({ source: 'image', imageId: 'ab12-cd.png' }).source).toBe('image');
  });
});

describe('palettes', () => {
  it('every palette has five stops', () => {
    for (const p of Object.values(PALETTES)) expect(p.stops).toHaveLength(5);
  });
  it('custom gradients of 2 and 3 colours expand to five stops with the ends kept', () => {
    const two = resolveStops(normalizeState({ palette: 'custom', customColors: ['#000000', '#ffffff'] }));
    expect(two).toEqual(['#000000', '#404040', '#808080', '#bfbfbf', '#ffffff']);
    const three = resolveStops(normalizeState({ palette: 'custom', customColors: ['#000000', '#ff0000', '#ffffff'] }));
    expect(three[0]).toBe('#000000');
    expect(three[2]).toBe('#ff0000');
    expect(three[4]).toBe('#ffffff');
  });
});

describe('shuffle', () => {
  it('is reproducible with the same random source', () => {
    expect(shuffleState(DEFAULT_STATE, rng(5))).toEqual(shuffleState(DEFAULT_STATE, rng(5)));
  });
  it('keeps name, device and export settings', () => {
    const s = { ...DEFAULT_STATE, name: 'Keep me', device: '41' as const, exportScale: 1 as const };
    const out = shuffleState(s, rng(9));
    expect(out.name).toBe('Keep me');
    expect(out.device).toBe('41');
    expect(out.exportScale).toBe(1);
    expect(normalizeState(out)).toEqual(out); // always valid
  });
});

describe('undo / redo', () => {
  const a = DEFAULT_STATE;
  const b = { ...a, seed: 10 };
  const c = { ...a, seed: 11 };

  it('undoes and redoes in order', () => {
    let h = createHistory(a);
    h = push(h, b, null, 0);
    h = push(h, c, null, 10_000);
    h = undo(h);
    expect(h.present).toEqual(b);
    h = undo(h);
    expect(h.present).toEqual(a);
    h = redo(h);
    expect(h.present).toEqual(b);
  });

  it('coalesces a slider drag into one step', () => {
    let h = createHistory(a);
    h = push(h, b, 'seed', 0);
    h = push(h, c, 'seed', 100);
    expect(h.past).toHaveLength(1);
    expect(undo(h).present).toEqual(a);
  });

  it('ignores no-op changes and clears redo on a new change', () => {
    let h = createHistory(a);
    expect(push(h, { ...a }, null)).toBe(h);
    h = push(h, b, null, 0);
    h = undo(h);
    h = push(h, c, null, 5000);
    expect(h.future).toHaveLength(0);
    expect(statesEqual(h.present, c)).toBe(true);
  });
});

describe('library file', () => {
  it('drops broken entries and normalizes states', () => {
    const lib = normalizeLibrary({
      entries: [
        { id: 'abcd-1234', favorite: true, updatedAt: '2026-12-10T10:00:00.000Z', state: { seed: 3 } },
        { id: 'abcd-1234', state: {} }, // duplicate
        { id: '../x', state: {} }, // bad id
        null,
      ],
    });
    expect(lib.entries).toHaveLength(1);
    expect(lib.entries[0].state.seed).toBe(3);
    expect(lib.entries[0].favorite).toBe(true);
  });
});

describe('ribbon spacing', () => {
  it('clamps gap and validates the side', () => {
    const s = normalizeState({ ...DEFAULT_STATE, layout: { ...DEFAULT_STATE.layout, gap: 3, gapSide: 'up' as never } });
    expect(s.layout.gap).toBe(1);
    expect(s.layout.gapSide).toBe('even');
  });
});
