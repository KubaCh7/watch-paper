import { useEffect, useState } from 'react';
import { askSignIn, cloudEnabled, listPublished, myLikes, onFeedChanged, setLike, unpublish, useAccount, type Published } from '../cloud';
import { getDevice } from '../../shared/devices';
import { FEATURED, FEATURED_AUTHOR, PRESETS, type Preset } from '../../shared/presets';
import { PALETTES, STYLE_NAMES, type WallpaperState } from '../../shared/state';
import { useStore } from '../store';
import { Segmented, Switch } from './controls';
import { DownloadIcon, HeartIcon, PlusIcon, TrashIcon } from './icons';
import { WallpaperCanvas } from './WallpaperCanvas';

export function describe(s: WallpaperState): string {
  if (s.source === 'image') return 'Photo';
  const pattern = STYLE_NAMES[s.style];
  const palette = s.palette === 'custom' ? 'Custom' : PALETTES[s.palette].name;
  return `${pattern} · ${palette}`;
}

type View = 'presets' | 'users' | 'all' | 'fav';

export function Library({ onPicked, onExportPreset, busy }: { onPicked?: () => void; onExportPreset: (s: WallpaperState) => void; busy: boolean }) {
  const { library, libraryLoaded, currentId, open, toggleFavorite, remove, newWallpaper } = useStore();
  const [chosen, setFilter] = useState<View | null>(null);
  // Until you pick, a fresh install opens on the gallery and a used one on your own wallpapers.
  const filter: View = chosen ?? (libraryLoaded && library.length > 0 ? 'all' : 'presets');
  const gallery = filter === 'presets' || filter === 'users';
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
          label="Library section"
          hideLabel
          value={gallery ? 'gallery' : 'mine'}
          onChange={(v) => setFilter(v === 'gallery' ? 'presets' : 'all')}
          options={[
            { value: 'gallery', label: 'Gallery' },
            { value: 'mine', label: `Mine ${library.length}` },
          ]}
        />
        <div className="subfilter" role="radiogroup" aria-label={gallery ? 'Gallery' : 'Mine'}>
          {(gallery
            ? [['presets', 'Presets'], ['users', 'From users']]
            : [['all', 'All'], ['fav', `Favourites ${favCount}`]]
          ).map(([v, label]) => (
            <button key={v} type="button" role="radio" aria-checked={filter === v} className="chip" onClick={() => setFilter(v as View)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {filter === 'presets' ? (
        <PresetList onPicked={onPicked} onExport={onExportPreset} busy={busy} />
      ) : filter === 'users' ? (
        <CommunityList onPicked={onPicked} onExport={onExportPreset} busy={busy} />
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

interface CardProps {
  title: string;
  sub: string;
  state: WallpaperState;
  current: boolean;
  busy: boolean;
  onOpen: () => void;
  onDownload: () => void;
  heart: { pressed: boolean; count?: number; label: string; onToggle: () => void };
  onDelete?: () => void;
}

const CARD_W = 216;
const CARD_H = 128;

/** A gallery card: wide crop of the wallpaper, download and heart over it, name below. */
function WallpaperCard({ title, sub, state, current, busy, onOpen, onDownload, heart, onDelete }: CardProps) {
  const { state: mine } = useStore();
  // Wide crop with no OLED edge; the export keeps the wallpaper's own finish.
  const thumb: WallpaperState = { ...state, layout: { ...state.layout, overlay: 'minimal' }, finish: { ...state.finish, oled: 0 } };
  return (
    <li className="preset-card" aria-current={current ? 'true' : undefined}>
      <button type="button" className="preset-open" onClick={onOpen}>
        <span className="preset-img">
          <WallpaperCanvas state={thumb} device={mine.device} width={CARD_W} height={CARD_H} priority={0} />
        </span>
        <span className="preset-meta">
          <span className="preset-name">{title}</span>
          <span className="preset-sub">{sub}</span>
        </span>
      </button>
      <button type="button" className="preset-chip preset-dl" aria-label={`Download ${title}`} title="Download PNG for your watch" disabled={busy} onClick={onDownload}>
        <DownloadIcon />
      </button>
      <button
        type="button"
        className={`preset-chip preset-fav${heart.count !== undefined ? ' with-count' : ''}`}
        aria-label={heart.label}
        aria-pressed={heart.pressed}
        title={heart.label}
        onClick={heart.onToggle}
      >
        <HeartIcon filled={heart.pressed} />
        {heart.count !== undefined && <span className="num">{heart.count}</span>}
      </button>
      {onDelete && (
        <button type="button" className="icon-btn preset-delete" aria-label={`Delete ${title} from From users`} title="Delete from From users" onClick={onDelete}>
          <TrashIcon />
        </button>
      )}
    </li>
  );
}

function withMine(s: WallpaperState, mine: WallpaperState): WallpaperState {
  return { ...s, device: mine.device, format: mine.format, exportScale: mine.exportScale };
}

type ListProps = { onPicked?: () => void; onExport: (s: WallpaperState) => void; busy: boolean };

function PresetList({ onPicked, onExport, busy }: ListProps) {
  const { library, openPreset, togglePresetFavorite, currentPresetId, state } = useStore();
  return (
    <ul className="preset-list" aria-label="Ready-made wallpapers">
      {PRESETS.map((p: Preset) => {
        const fav = library.some((e) => e.presetId === p.id && e.favorite);
        return (
          <WallpaperCard
            key={p.id}
            title={p.name}
            sub={describe(p.state)}
            state={p.state}
            current={currentPresetId === p.id}
            busy={busy}
            onOpen={() => (openPreset(p), onPicked?.())}
            onDownload={() => onExport(withMine(p.state, state))}
            heart={{ pressed: fav, label: fav ? `Remove ${p.name} from favourites` : `Add ${p.name} to favourites`, onToggle: () => togglePresetFavorite(p) }}
          />
        );
      })}
    </ul>
  );
}

function CommunityList({ onPicked, onExport, busy }: ListProps) {
  const { openPreset, currentPresetId, state, library, togglePresetFavorite } = useStore();
  const account = useAccount();
  const [onlyMine, setOnlyMine] = useState(false);
  const [rows, setRows] = useState<Published[] | null>(null);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const mineOnly = onlyMine && account ? account.id : undefined;

  useEffect(() => onFeedChanged(() => setTick((t) => t + 1)), []);
  useEffect(() => {
    if (!cloudEnabled) return;
    let alive = true;
    setError(null);
    listPublished({ mine: mineOnly })
      .then((r) => alive && setRows(r))
      .catch((e) => alive && (setError((e as Error).message), setRows([])));
    if (account) myLikes(account.id).then((s) => alive && setLiked(s)).catch(() => {});
    else setLiked(new Set());
    return () => {
      alive = false;
    };
  }, [mineOnly, account, tick]);

  const like = async (p: Published) => {
    if (!account) return askSignIn();
    const on = !liked.has(p.id);
    // Show it at once; put it back if the server says no.
    const flip = (yes: boolean) => {
      setLiked((s) => {
        const n = new Set(s);
        if (yes) n.add(p.id);
        else n.delete(p.id);
        return n;
      });
      setRows((rs) => rs && rs.map((r) => (r.id === p.id ? { ...r, likes: r.likes + (yes ? 1 : -1) } : r)));
    };
    flip(on);
    try {
      await setLike(p.id, on);
    } catch (e) {
      flip(!on);
      setError((e as Error).message);
    }
  };

  const del = async (p: Published) => {
    if (!confirm(`Delete “${p.name}” from From users? Your own copy in Mine stays.`)) return;
    try {
      await unpublish(p.id);
      setRows((rs) => rs && rs.filter((r) => r.id !== p.id));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const featured = onlyMine ? [] : FEATURED.map((p) => {
    const fav = library.some((e) => e.presetId === p.id && e.favorite);
    return (
      <WallpaperCard
        key={p.id}
        title={p.name}
        sub={`by ${FEATURED_AUTHOR}`}
        state={p.state}
        current={currentPresetId === p.id}
        busy={busy}
        onOpen={() => (openPreset(p), onPicked?.())}
        onDownload={() => onExport(withMine(p.state, state))}
        heart={{ pressed: fav, label: fav ? `Remove ${p.name} from favourites` : `Add ${p.name} to favourites`, onToggle: () => togglePresetFavorite(p) }}
      />
    );
  });

  return (
    <>
      {account && (
        <div className="community-scope">
          <Switch label="Only mine" checked={onlyMine} onChange={setOnlyMine} />
        </div>
      )}
      {error && <p className="form-error lib-error" role="alert">{error}</p>}
      <ul className="preset-list" aria-label="Wallpapers from users" aria-busy={cloudEnabled && rows === null}>
        {featured}
        {cloudEnabled && rows === null && [0, 1].map((i) => <li key={`s${i}`} className="preset-card preset-skeleton" />)}
        {cloudEnabled &&
          rows?.map((p) => {
            const on = liked.has(p.id);
            return (
              <WallpaperCard
                key={p.id}
                title={p.name}
                sub={`by ${p.author}`}
                state={p.state}
                current={currentPresetId === `user-${p.id}`}
                busy={busy}
                onOpen={() => (openPreset({ id: `user-${p.id}`, name: p.name, state: p.state }), onPicked?.())}
                onDownload={() => onExport(withMine(p.state, state))}
                heart={{ pressed: on, count: p.likes, label: on ? `Unlike ${p.name}` : `Like ${p.name}`, onToggle: () => like(p) }}
                onDelete={account?.id === p.userId ? () => del(p) : undefined}
              />
            );
          })}
        <li className="feed-note">
          {!cloudEnabled ? (
            <p className="muted">Publishing your own wallpapers here arrives with accounts.</p>
          ) : rows && rows.length === 0 && mineOnly ? (
            <p className="muted">You have not published anything yet. Use Publish under Export.</p>
          ) : !account ? (
            <>
              <p className="muted">Have one to share? Publish it from under Export; it needs an account.</p>
              <button type="button" className="btn btn-secondary" onClick={askSignIn}>Sign in or create an account</button>
            </>
          ) : (
            <p className="muted">Click any card to open it and make it yours; Publish under Export puts it here.</p>
          )}
        </li>
      </ul>
    </>
  );
}
