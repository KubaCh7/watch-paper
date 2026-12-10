import { statesEqual, type WallpaperState } from './state';

export interface History {
  past: WallpaperState[];
  present: WallpaperState;
  future: WallpaperState[];
  /** Key of the last coalescable change (a slider being dragged). */
  lastKey: string | null;
  lastAt: number;
}

const LIMIT = 100;
const COALESCE_MS = 700;

export function createHistory(present: WallpaperState): History {
  return { past: [], present, future: [], lastKey: null, lastAt: 0 };
}

/**
 * Apply a change. Consecutive changes with the same `key` inside COALESCE_MS
 * collapse into one undo step, so a slider drag is undone in one go.
 */
export function push(h: History, next: WallpaperState, key: string | null = null, now = Date.now()): History {
  if (statesEqual(h.present, next)) return h;
  const coalesce = key !== null && key === h.lastKey && now - h.lastAt < COALESCE_MS;
  if (coalesce) return { ...h, present: next, future: [], lastAt: now };
  const past = [...h.past, h.present].slice(-LIMIT);
  return { past, present: next, future: [], lastKey: key, lastAt: now };
}

export function undo(h: History): History {
  if (!h.past.length) return h;
  const prev = h.past[h.past.length - 1];
  return { past: h.past.slice(0, -1), present: prev, future: [h.present, ...h.future], lastKey: null, lastAt: 0 };
}

export function redo(h: History): History {
  if (!h.future.length) return h;
  const [next, ...rest] = h.future;
  return { past: [...h.past, h.present], present: next, future: rest, lastKey: null, lastAt: 0 };
}

/** Replace without an undo step (loading another design). */
export function reset(present: WallpaperState): History {
  return createHistory(present);
}
