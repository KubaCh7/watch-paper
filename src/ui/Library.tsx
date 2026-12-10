import { useState } from 'react';
import { getDevice } from '../../shared/devices';
import { PRESETS, type Preset } from '../../shared/presets';
import { PALETTES, STYLE_NAMES, type WallpaperState } from '../../shared/state';
import { useStore } from '../store';
import { Segmented } from './controls';
import { DownloadIcon, HeartIcon, PlusIcon, TrashIcon } from './icons';
import { WallpaperCanvas } from './WallpaperCanvas';

export function describe(s: WallpaperState): string {
  if (s.source === 'image') return 'Photo';
  const pattern = STYLE_NAMES[s.style];
  const palette = s.palette === 'custom' ? 'Custom' : PALETTES[s.palette].name;
  return `${pattern} · ${palette}`;
}

type View = 'presets' | 'all' | 'fav';

export function Library({ onPicked, onExportPreset, busy }: { onPicked?: () => void; onExportPreset: (s: WallpaperState) => void; busy: boolean }) {
  const { library, libraryLoaded, currentId, open, toggleFavorite, remove, newWallpaper } = useStore();
  const [chosen, setFilter] = useState<View | null>(null);
  // Until you pick, a fresh install opens on the presets and a used one on your own wallpapers.
  const filter: View = chosen ?? (libraryLoaded && library.length > 0 ? 'all' : 'presets');
  const rows = filter === 'fav' ? library.filter((e) => e.favorite) : library;
  const favCount = library.filter((e) => e.favorite).length;

  return (
    <div className="library">
      <div className="library-head">
        <h2>Library</h2>
        <button type="button" className="icon-btn" aria-label="New wallpaper" title="New wallpaper" onClick={newWallpaper}>
          <PlusIcon />
        </button>
      </div>
      <div className="library-filter">
        <Segmented
          label="Show"
          hideLabel
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'presets', label: 'Presets' },
            { value: 'all', label: `Mine ${library.length}` },
            { value: 'fav', label: `♥ ${favCount}` },
          ]}
        />
      </div>
      {filter === 'presets' ? (
        <PresetList onPicked={onPicked} onExport={onExportPreset} busy={busy} />
      ) : !libraryLoaded ? (
        <ul className="library-list" aria-busy="true" aria-label="Loading library">
          {[0, 1, 2].map((i) => (
            <li key={i} className="lib-row lib-row-skeleton">
              <span className="lib-thumb" />
              <span className="lib-text"><span className="bar" /><span className="bar bar-short" /></span>
            </li>
          ))}
        </ul>
      ) : rows.length === 0 ? (
        <div className="empty">
          {filter === 'fav' ? (
            <p>No favourites yet. Mark a wallpaper with the heart to keep it here.</p>
          ) : (
            <>
              <p>No saved wallpapers yet.</p>
              <p className="muted">Pick a pattern or press Shuffle. Every change saves here on its own, as settings, so files stay tiny.</p>
            </>
          )}
        </div>
      ) : (
        <ul className="library-list" aria-label="Saved wallpapers">
          {rows.map((e) => {
            const d = getDevice(e.state.device);
            const th = 48;
            const tw = Math.round((th * d.width) / d.height);
            return (
              <li key={e.id} className="lib-row" aria-current={e.id === currentId ? 'true' : undefined}>
                <button
                  type="button"
                  className="lib-open"
                  onClick={() => {
                    open(e.id);
                    onPicked?.();
                  }}
                  onKeyDown={(ev) => {
                    if (ev.key === 'Delete' || ev.key === 'Backspace') {
                      ev.preventDefault();
                      if (confirm(`Delete “${e.state.name}”?`)) remove(e.id);
                    }
                  }}
                >
                  <span className="lib-thumb" style={{ width: 48, height: 48 }}>
                    <span style={{ width: tw, height: th, borderRadius: tw * d.cornerRatio, overflow: 'hidden', display: 'block', background: 'var(--active)' }}>
                      <WallpaperCanvas state={e.state} device={e.state.device} width={tw} height={th} priority={0} />
                    </span>
                  </span>
                  <span className="lib-text">
                    <span className="lib-name">{e.state.name}</span>
                    <span className="lib-sub">{describe(e.state)}</span>
                  </span>
                </button>
                <button
                  type="button"
                  className="icon-btn lib-action lib-delete"
                  aria-label={`Delete ${e.state.name}`}
                  title="Delete"
                  onClick={() => {
                    if (confirm(`Delete “${e.state.name}”?`)) remove(e.id);
                  }}
                >
                  <TrashIcon />
                </button>
                <button
                  type="button"
                  className="icon-btn lib-action"
                  aria-label={e.favorite ? `Remove ${e.state.name} from favourites` : `Add ${e.state.name} to favourites`}
                  aria-pressed={e.favorite}
                  onClick={() => toggleFavorite(e.id)}
                >
                  <HeartIcon filled={e.favorite} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function PresetList({ onPicked, onExport, busy }: { onPicked?: () => void; onExport: (s: WallpaperState) => void; busy: boolean }) {
  const { library, openPreset, togglePresetFavorite, currentPresetId, state } = useStore();
  const W = 216;
  const H = 128;
  return (
    <ul className="preset-list" aria-label="Ready-made wallpapers">
      {PRESETS.map((p: Preset) => {
        const fav = library.some((e) => e.presetId === p.id && e.favorite);
        // The card shows a wide crop with no OLED edge; the real export keeps the preset's own finish.
        const thumb: WallpaperState = { ...p.state, layout: { ...p.state.layout, overlay: 'minimal' }, finish: { ...p.state.finish, oled: 0 } };
        const forExport: WallpaperState = { ...p.state, device: state.device, format: state.format, exportScale: state.exportScale };
        return (
          <li key={p.id} className="preset-card" aria-current={currentPresetId === p.id ? 'true' : undefined}>
            <button
              type="button"
              className="preset-open"
              onClick={() => {
                openPreset(p);
                onPicked?.();
              }}
            >
              <span className="preset-img">
                <WallpaperCanvas state={thumb} device={state.device} width={W} height={H} priority={0} />
              </span>
              <span className="preset-meta">
                <span className="preset-name">{p.name}</span>
                <span className="preset-sub">{describe(p.state)}</span>
              </span>
            </button>
            <button
              type="button"
              className="preset-chip preset-dl"
              aria-label={`Download ${p.name}`}
              title="Download PNG for your watch"
              disabled={busy}
              onClick={() => onExport(forExport)}
            >
              <DownloadIcon />
            </button>
            <button
              type="button"
              className="preset-chip preset-fav"
              aria-label={fav ? `Remove ${p.name} from favourites` : `Add ${p.name} to favourites`}
              aria-pressed={fav}
              title={fav ? 'In your favourites' : 'Save to favourites'}
              onClick={() => togglePresetFavorite(p)}
            >
              <HeartIcon filled={fav} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
