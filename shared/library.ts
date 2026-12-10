import { normalizeState, type WallpaperState } from './state';

export interface LibraryEntry {
  id: string;
  favorite: boolean;
  updatedAt: string; // ISO
  state: WallpaperState;
  /** Set when the entry was saved from a ready-made preset (by its heart). */
  presetId?: string;
}

export interface LibraryFile {
  v: 1;
  entries: LibraryEntry[];
}

export function normalizeLibrary(input: unknown): LibraryFile {
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, any>;
  const list = Array.isArray(o.entries) ? o.entries : [];
  const entries: LibraryEntry[] = [];
  const seen = new Set<string>();
  for (const e of list) {
    if (!e || typeof e.id !== 'string' || !/^[a-z0-9-]{4,64}$/i.test(e.id) || seen.has(e.id)) continue;
    seen.add(e.id);
    entries.push({
      id: e.id,
      favorite: e.favorite === true,
      updatedAt: typeof e.updatedAt === 'string' ? e.updatedAt : new Date(0).toISOString(),
      state: normalizeState(e.state),
      ...(typeof e.presetId === 'string' && /^[a-z0-9-]{1,40}$/.test(e.presetId) ? { presetId: e.presetId } : {}),
    });
  }
  return { v: 1, entries };
}
