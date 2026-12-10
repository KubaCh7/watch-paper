import { useState } from 'react';
import { getDevice } from '../../shared/devices';
import { PALETTES, STYLE_NAMES, type WallpaperState } from '../../shared/state';
import { useStore } from '../store';
import { Segmented } from './controls';
import { HeartIcon, PlusIcon, TrashIcon } from './icons';
import { WallpaperCanvas } from './WallpaperCanvas';

export function describe(s: WallpaperState): string {
  if (s.source === 'image') return 'Photo';
  const pattern = STYLE_NAMES[s.style];
  const palette = s.palette === 'custom' ? 'Custom' : PALETTES[s.palette].name;
  return `${pattern} · ${palette}`;
}

export function Library({ onPicked }: { onPicked?: () => void }) {
  const { library, libraryLoaded, currentId, open, toggleFavorite, remove, newWallpaper } = useStore();
  const [filter, setFilter] = useState<'all' | 'fav'>('all');
  const rows = filter === 'fav' ? library.filter((e) => e.favorite) : library;
  const favCount = library.filter((e) => e.favorite).length;

  return (
    <div className="library">
      <div className="library-head">
        <h2>
          Library <span className="muted num">{library.length}</span>
        </h2>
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
            { value: 'all', label: 'All' },
            { value: 'fav', label: `Favourites ${favCount}` },
          ]}
        />
      </div>
      {!libraryLoaded ? (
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
