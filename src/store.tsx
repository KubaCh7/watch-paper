import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { createHistory, push, redo, reset, undo, type History } from '../shared/history';
import type { LibraryEntry, LibraryFile } from '../shared/library';
import type { Preset } from '../shared/presets';
import { DEFAULT_STATE, normalizeState, shuffleState, statesEqual, type WallpaperState } from '../shared/state';
import { api } from './api';
import { getRenderer } from './render/renderer';

type Action =
  | { type: 'set'; next: WallpaperState; key: string | null }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'load'; state: WallpaperState };

function reducer(h: History, a: Action): History {
  switch (a.type) {
    case 'set':
      return push(h, normalizeState(a.next), a.key);
    case 'undo':
      return undo(h);
    case 'redo':
      return redo(h);
    case 'load':
      return reset(a.state);
  }
}

export type SaveStatus = 'unsaved' | 'saving' | 'saved' | 'error';

interface Store {
  state: WallpaperState;
  canUndo: boolean;
  canRedo: boolean;
  /** key: changes with the same key coalesce into one undo step (slider drags). */
  update: (fn: (s: WallpaperState) => WallpaperState, key?: string | null) => void;
  undo: () => void;
  redo: () => void;
  shuffle: () => void;
  library: LibraryEntry[];
  libraryLoaded: boolean;
  currentId: string | null;
  saveStatus: SaveStatus;
  open: (id: string) => void;
  newWallpaper: () => void;
  toggleFavorite: (id: string) => void;
  /** Open a ready-made preset in the editor. It joins the library once you change it. */
  openPreset: (p: Preset) => void;
  /** Heart on a preset: saves it to the library as a favourite, or unmarks that copy. */
  togglePresetFavorite: (p: Preset) => void;
  currentPresetId: string | null;
  remove: (id: string) => void;
  importImage: () => Promise<void>;
  /** Image element for an imported photo id, once it is decoded. */
  imageVersion: number;
}

const Ctx = createContext<Store | null>(null);

const imageCache = new Map<string, HTMLImageElement>();

function newId() {
  return crypto.randomUUID();
}

function nextUntitled(entries: LibraryEntry[]): string {
  const names = new Set(entries.map((e) => e.state.name));
  if (!names.has('Untitled wallpaper')) return 'Untitled wallpaper';
  let i = 2;
  while (names.has(`Untitled wallpaper ${i}`)) i++;
  return `Untitled wallpaper ${i}`;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [history, dispatch] = useReducer(reducer, DEFAULT_STATE, createHistory);
  const [library, setLibrary] = useState<LibraryEntry[]>([]);
  const [libraryLoaded, setLibraryLoaded] = useState(false);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('unsaved');
  const [imageVersion, setImageVersion] = useState(0);
  const [currentPresetId, setCurrentPresetId] = useState<string | null>(null);
  const lastSaved = useRef<WallpaperState | null>(null);
  const state = history.present;

  // Load the library once. The open design starts unsaved until the first edit,
  // so a fresh install shows the empty library.
  useEffect(() => {
    api.loadLibrary().then((lib: LibraryFile) => {
      setLibrary(lib.entries);
      setLibraryLoaded(true);
    });
  }, []);

  const persist = useCallback((entries: LibraryEntry[]) => {
    setSaveStatus('saving');
    api
      .saveLibrary({ v: 1, entries })
      .then(() => setSaveStatus('saved'))
      .catch(() => setSaveStatus('error'));
  }, []);

  // Autosave the open design (debounced). Parameters only, never bitmaps.
  useEffect(() => {
    if (!libraryLoaded) return;
    if (lastSaved.current && statesEqual(lastSaved.current, state)) return;
    if (!currentId && statesEqual(state, DEFAULT_STATE)) return;
    setSaveStatus('saving');
    const t = setTimeout(() => {
      lastSaved.current = state;
      const id = currentId ?? newId();
      if (!currentId) setCurrentId(id);
      setCurrentPresetId(null);
      setLibrary((prev) => {
        const entry: LibraryEntry = {
          id,
          favorite: prev.find((e) => e.id === id)?.favorite ?? false,
          updatedAt: new Date().toISOString(),
          state,
        };
        const next = [entry, ...prev.filter((e) => e.id !== id)];
        persist(next);
        return next;
      });
    }, 500);
    return () => clearTimeout(t);
  }, [state, currentId, libraryLoaded, persist]);

  // Decode imported photos and hand them to the renderer.
  useEffect(() => {
    const id = state.imageId;
    if (state.source !== 'image' || !id) return;
    const r = getRenderer();
    const cached = imageCache.get(id);
    if (cached) {
      r?.setImage(id, cached, cached.naturalWidth / cached.naturalHeight);
      setImageVersion((v) => v + 1);
      return;
    }
    let alive = true;
    api.loadImage(id).then((url) => {
      if (!alive || !url) return;
      const img = new Image();
      img.onload = () => {
        imageCache.set(id, img);
        getRenderer()?.setImage(id, img, img.naturalWidth / img.naturalHeight);
        setImageVersion((v) => v + 1);
      };
      img.src = url;
    });
    return () => {
      alive = false;
    };
  }, [state.source, state.imageId]);

  const update = useCallback(
    (fn: (s: WallpaperState) => WallpaperState, key: string | null = null) =>
      dispatch({ type: 'set', next: fn(history.present), key }),
    [history.present],
  );

  const open = useCallback(
    (id: string) => {
      const e = library.find((x) => x.id === id);
      if (!e) return;
      lastSaved.current = e.state;
      setCurrentId(id);
      setCurrentPresetId(null);
      setSaveStatus('saved');
      dispatch({ type: 'load', state: e.state });
    },
    [library],
  );

  const newWallpaper = useCallback(() => {
    const s = normalizeState({ ...shuffleState(DEFAULT_STATE), name: nextUntitled(library), device: state.device });
    lastSaved.current = null;
    setCurrentId(null);
    setCurrentPresetId(null);
    setSaveStatus('unsaved');
    dispatch({ type: 'load', state: s });
    // Saved on the next tick by the autosave effect, because it differs from the default.
  }, [library, state.device]);

  const toggleFavorite = useCallback(
    (id: string) =>
      setLibrary((prev) => {
        const next = prev.map((e) => (e.id === id ? { ...e, favorite: !e.favorite } : e));
        persist(next);
        return next;
      }),
    [persist],
  );

  // A preset keeps the watch size and export settings you already chose.
  const withMySettings = useCallback(
    (p: Preset): WallpaperState => ({ ...p.state, device: state.device, format: state.format, exportScale: state.exportScale }),
    [state.device, state.format, state.exportScale],
  );

  const openPreset = useCallback(
    (p: Preset) => {
      const s = withMySettings(p);
      lastSaved.current = s; // not saved until it is changed
      setCurrentId(null);
      setCurrentPresetId(p.id);
      setSaveStatus('unsaved');
      dispatch({ type: 'load', state: s });
    },
    [withMySettings],
  );

  const togglePresetFavorite = useCallback(
    (p: Preset) =>
      setLibrary((prev) => {
        const saved = prev.find((e) => e.presetId === p.id);
        const next = saved
          ? prev.map((e) => (e === saved ? { ...e, favorite: !e.favorite } : e))
          : [{ id: newId(), favorite: true, updatedAt: new Date().toISOString(), state: withMySettings(p), presetId: p.id }, ...prev];
        persist(next);
        return next;
      }),
    [persist, withMySettings],
  );

  const remove = useCallback(
    (id: string) =>
      setLibrary((prev) => {
        const next = prev.filter((e) => e.id !== id);
        persist(next);
        if (id === currentId) {
          setCurrentId(null);
          lastSaved.current = null;
          setSaveStatus('unsaved');
        }
        return next;
      }),
    [persist, currentId],
  );

  const importImage = useCallback(async () => {
    const img = await api.importImage();
    if (!img) return;
    const el = new Image();
    await new Promise<void>((res, rej) => {
      el.onload = () => res();
      el.onerror = () => rej(new Error('Could not read image'));
      el.src = img.dataUrl;
    });
    imageCache.set(img.id, el);
    getRenderer()?.setImage(img.id, el, el.naturalWidth / el.naturalHeight);
    dispatch({
      type: 'set',
      key: null,
      next: { ...history.present, source: 'image', imageId: img.id, name: history.present.name === DEFAULT_STATE.name ? img.name : history.present.name },
    });
  }, [history.present]);

  const value = useMemo<Store>(
    () => ({
      state,
      canUndo: history.past.length > 0,
      canRedo: history.future.length > 0,
      update,
      undo: () => dispatch({ type: 'undo' }),
      redo: () => dispatch({ type: 'redo' }),
      shuffle: () => dispatch({ type: 'set', key: null, next: shuffleState(history.present) }),
      library,
      libraryLoaded,
      currentId,
      saveStatus,
      open,
      newWallpaper,
      toggleFavorite,
      openPreset,
      togglePresetFavorite,
      currentPresetId,
      remove,
      importImage,
      imageVersion,
    }),
    [state, history, update, library, libraryLoaded, currentId, saveStatus, open, newWallpaper, toggleFavorite, openPreset, togglePresetFavorite, currentPresetId, remove, importImage, imageVersion],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}
