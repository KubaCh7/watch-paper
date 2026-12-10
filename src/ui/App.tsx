import { useCallback, useEffect, useRef, useState } from 'react';
import type { MenuCommand } from '../../shared/ipc';
import { api, isMac, modKey } from '../api';
import { getRenderer, rendererError } from '../render/renderer';
import { useStore, type SaveStatus } from '../store';
import { HowTo } from './HowTo';
import { ExportIcon, FolderIcon, HelpIcon, ImageIcon, LibraryIcon, MoonIcon, RedoIcon, ShareIcon, ShuffleIcon, SunIcon, SystemIcon, UndoIcon, CloseIcon } from './icons';
import { setThemePref, useTheme } from '../theme';
import { AccountButton, AuthDialog } from './Account';
import type { ThemePref } from '../../shared/ipc';
import { Inspector } from './Inspector';
import { Library } from './Library';
import { Preview } from './Preview';
import { useExport } from './useExport';

const SAVE_TEXT: Record<SaveStatus, string> = { unsaved: 'Not saved', saving: 'Saving…', saved: 'Saved', error: 'Not saved, retrying' };

function useLayout() {
  const [w, setW] = useState(window.innerWidth);
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return w >= 1200 ? 'wide' : w >= 860 ? 'medium' : 'narrow';
}

function isTyping(el: Element | null) {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT' || (el as HTMLElement).isContentEditable) return true;
  if (tag === 'INPUT') return !['range', 'checkbox', 'radio', 'color', 'button'].includes((el as HTMLInputElement).type);
  return false;
}

export function App() {
  const store = useStore();
  const { state, update, undo, redo, shuffle, canUndo, canRedo, saveStatus, importImage, newWallpaper } = store;
  const layout = useLayout();
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [howTo, setHowTo] = useState<{ open: boolean; path: string | null }>({ open: false, path: null });
  const onExported = useCallback((path: string) => {
    if (localStorage.getItem('wws-hide-howto') !== '1') setHowTo({ open: true, path });
  }, []);
  const { busy, notice, setNotice, exportOne, exportZip } = useExport(onExported);
  const handlers = useRef({ undo, redo, shuffle, exportOne, exportZip, importImage, newWallpaper });
  handlers.current = { undo, redo, shuffle, exportOne, exportZip, importImage, newWallpaper };

  // Menu commands from the main process (accelerators live in the app menu).
  useEffect(
    () =>
      api.onMenu((cmd: MenuCommand) => {
        const h = handlers.current;
        if ((cmd === 'undo' || cmd === 'redo') && isTyping(document.activeElement)) {
          document.execCommand(cmd);
          return;
        }
        if (cmd === 'undo') h.undo();
        if (cmd === 'redo') h.redo();
        if (cmd === 'shuffle') h.shuffle();
        if (cmd === 'export') h.exportOne();
        if (cmd === 'export-zip') h.exportZip();
        if (cmd === 'import') h.importImage();
        if (cmd === 'new') h.newWallpaper();
        if (cmd === 'howto') setHowTo((s) => ({ open: true, path: s.path }));
        if (cmd.startsWith('theme-')) setThemePref(cmd.slice(6) as ThemePref);
      }),
    [],
  );

  // Space = Shuffle. In a plain browser (no app menu) also handle the shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const h = handlers.current;
      if (document.querySelector('dialog[open]')) return;
      const t = document.activeElement;
      if (e.key === ' ' && !e.metaKey && !e.ctrlKey && !isTyping(t) && !(t instanceof HTMLButtonElement) && t?.getAttribute('role') !== 'switch' && !(t instanceof HTMLInputElement && t.type === 'checkbox')) {
        e.preventDefault();
        h.shuffle();
        return;
      }
      if (window.studio || isTyping(t)) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) h.redo();
        else h.undo();
      }
      if (mod && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        h.exportOne();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // CI smoke test hook: proves WebGL2 works on this OS.
  useEffect(() => {
    window.__studioSmoke = () => {
      const r = getRenderer();
      if (!r) return { ok: false, error: String(rendererError()) };
      const read = (st: typeof state) => {
        const c = r.render(st, st.device, 64, 76);
        const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
        ctx.canvas.width = 64;
        ctx.canvas.height = 76;
        ctx.drawImage(c, 0, 0);
        return ctx.getImageData(0, 0, 64, 76).data;
      };
      const a = read(state);
      read({ ...state, seed: (state.seed % 99) + 1, style: state.style === 'silk' ? 'aurora' : 'silk' });
      const b = read(state);
      let sum = 0;
      let diff = 0;
      for (let i = 0; i < a.length; i++) {
        if (i % 4 !== 3) sum += a[i];
        if (a[i] !== b[i]) diff++;
      }
      const ok = sum > 0 && diff === 0;
      return { ok, ...r.info, brightness: sum, deterministic: diff === 0, error: ok ? undefined : 'blank or non-deterministic render' };
    };
  }, [state]);

  useEffect(() => {
    document.documentElement.dataset.platform = api.platform;
  }, []);

  const narrow = layout === 'narrow';
  const showLibraryPanel = layout === 'wide';

  return (
    <div className={`app app-${layout}`}>
      <header className="topbar">
        <div className="topbar-left">
          {!showLibraryPanel && (
            <button type="button" className="icon-btn" aria-label="Library" title="Library" aria-expanded={libraryOpen} onClick={() => setLibraryOpen((v) => !v)}>
              <LibraryIcon />
            </button>
          )}
          {!narrow && <span className="product">Watch Wallpaper Studio</span>}
          {!narrow && <span className="crumb-sep" aria-hidden="true">/</span>}
          <h1 className="title">
          <input
            className="name-input"
            aria-label="Wallpaper name"
            value={state.name}
            maxLength={60}
            size={narrow ? 1 : Math.max(8, state.name.length)}
            onChange={(e) => update((s) => ({ ...s, name: e.target.value }), 'name')}
            onBlur={(e) => {
              if (!e.target.value.trim()) update((s) => ({ ...s, name: 'Untitled wallpaper' }), 'name');
            }}
          />
          </h1>
          <span className="pill" data-status={saveStatus} role="status">
            {SAVE_TEXT[saveStatus]}
          </span>
        </div>
        <div className="topbar-right">
          <button type="button" className="icon-btn" aria-label="Undo" title={`Undo (${modKey}Z)`} onClick={undo} disabled={!canUndo}>
            <UndoIcon />
          </button>
          <button type="button" className="icon-btn" aria-label="Redo" title={`Redo (${modKey}${isMac ? '⇧' : 'Shift+'}Z)`} onClick={redo} disabled={!canRedo}>
            <RedoIcon />
          </button>
          <span className="divider" aria-hidden="true" />
          <ThemeButton />
          <AccountButton compact={narrow} />
          {!narrow && (
            <button type="button" className="icon-btn" aria-label="How to set it on your watch" title="How to set it on your watch" onClick={() => setHowTo((s) => ({ open: true, path: s.path }))}>
              <HelpIcon />
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={shuffle} title="Shuffle (Space)">
            <ShuffleIcon /> {!narrow && 'Shuffle'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => importImage()} aria-label="Import image" title={`Import image (${modKey}I)`}>
            <ImageIcon /> {!narrow && 'Import image'}
          </button>
          <button type="button" className="btn btn-primary" onClick={() => exportOne()} disabled={busy} aria-busy={busy} title={`Export (${modKey}E)`}>
            {busy ? <span className="spinner" aria-hidden="true" /> : <ExportIcon />} {busy ? 'Exporting…' : 'Export'}
          </button>
        </div>
      </header>

      <main className="panels">
        {showLibraryPanel && (
          <aside className="panel panel-library" aria-label="Library">
            <Library onExportPreset={(st) => exportOne(st)} busy={busy} />
          </aside>
        )}
        <section className="panel panel-canvas" aria-label="Preview">
          <Preview compact={narrow} />
          {notice && (
            <div className={`notice notice-${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>
              <span>{notice.text}</span>
              {notice.path && api.shareSupported && (
                <button type="button" className="btn btn-ghost" onClick={() => api.share(notice.path!)}>
                  <ShareIcon /> Share
                </button>
              )}
              {notice.path && api.platform !== 'browser' && (
                <button type="button" className="btn btn-ghost" onClick={() => api.revealInFolder(notice.path!)}>
                  <FolderIcon /> Show
                </button>
              )}
              {notice.kind === 'ok' && (
                <button type="button" className="btn btn-ghost" onClick={() => setHowTo({ open: true, path: notice.path ?? null })}>
                  Set on watch
                </button>
              )}
              <button type="button" className="icon-btn" aria-label="Dismiss" onClick={() => setNotice(null)}>
                <CloseIcon />
              </button>
            </div>
          )}
        </section>
        <aside className="panel panel-inspector" aria-label="Settings">
          <Inspector onExportZip={exportZip} busy={busy} />
        </aside>
      </main>

      {!showLibraryPanel && libraryOpen && (
        <div className="drawer-scrim" onClick={() => setLibraryOpen(false)}>
          <aside
            className="panel drawer"
            aria-label="Library"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.key === 'Escape' && setLibraryOpen(false)}
          >
            <Library onPicked={() => setLibraryOpen(false)} onExportPreset={(st) => exportOne(st)} busy={busy} />
          </aside>
        </div>
      )}

      <AuthDialog />
      <HowTo open={howTo.open} exportedPath={howTo.path} onClose={() => setHowTo((s) => ({ ...s, open: false }))} />
    </div>
  );
}

const THEME_NEXT: Record<ThemePref, ThemePref> = { system: 'light', light: 'dark', dark: 'system' };
const THEME_TEXT: Record<ThemePref, string> = { system: 'Appearance: match system', light: 'Appearance: light', dark: 'Appearance: dark' };

/** Cycles match system, light, dark. The icon shows the current choice. */
function ThemeButton() {
  const { pref } = useTheme();
  const Icon = pref === 'system' ? SystemIcon : pref === 'light' ? SunIcon : MoonIcon;
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label={`${THEME_TEXT[pref]}. Switch to ${THEME_NEXT[pref] === 'system' ? 'match system' : THEME_NEXT[pref]}`}
      title={THEME_TEXT[pref]}
      onClick={() => setThemePref(THEME_NEXT[pref])}
    >
      <Icon />
    </button>
  );
}
