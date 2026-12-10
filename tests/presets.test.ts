import { describe, expect, it } from 'vitest';
import { PRESETS } from '../shared/presets';
import { normalizeState } from '../shared/state';
import { normalizeLibrary } from '../shared/library';

describe('presets', () => {
  it('have unique ids and names and are already valid states', () => {
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(PRESETS.length);
    expect(new Set(PRESETS.map((p) => p.name)).size).toBe(PRESETS.length);
    for (const p of PRESETS) {
      expect(normalizeState(p.state)).toEqual(p.state);
      expect(p.state.name).toBe(p.name);
    }
  });

  it('library keeps a valid presetId and drops a bad one', () => {
    const s = PRESETS[0].state;
    const lib = normalizeLibrary({ entries: [
      { id: 'aaaa1111', state: s, presetId: 'graphite-silk' },
      { id: 'bbbb2222', state: s, presetId: '../x' },
    ] });
    expect(lib.entries[0].presetId).toBe('graphite-silk');
    expect(lib.entries[1].presetId).toBeUndefined();
  });
});
