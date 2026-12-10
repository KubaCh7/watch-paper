import { describe, expect, it } from 'vitest';
import { createHistory, push, redo, undo } from '../shared/history';
import { normalizeLibrary } from '../shared/library';
import {
  DEFAULT_STATE, normalizeState, parseState, PALETTES, resolveStops, rng, serializeState, shuffleState, statesEqual,
  STYLE_IDS, type WallpaperState,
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
