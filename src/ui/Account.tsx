import { useEffect, useRef, useState, type FormEvent } from 'react';
import { askSignIn, cloudEnabled, feedChanged, onAskSignIn, publish, signIn, signOut, signUp, useAccount } from '../cloud';
import { useStore } from '../store';
import { CloseIcon, PublishIcon, UserIcon } from './icons';

function useDialog(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return ref;
}

/** Top bar: "Sign in", or your name with a menu to sign out. Hidden when the build has no community server. */
export function AccountButton({ compact }: { compact?: boolean }) {
  const account = useAccount();
  const [menu, setMenu] = useState(false);
  if (!cloudEnabled) return null;
  if (!account)
    return (
      <button type="button" className="btn btn-ghost" onClick={askSignIn} aria-label="Sign in or create an account">
        <UserIcon /> {!compact && 'Sign in'}
      </button>
    );
  return (
    <div className="account">
      <button type="button" className="btn btn-ghost" aria-expanded={menu} aria-haspopup="menu" onClick={() => setMenu((v) => !v)} title={account.email}>
        <span className="avatar" aria-hidden="true">{account.username.slice(0, 1).toUpperCase()}</span>
        {!compact && <span className="account-name">{account.username}</span>}
      </button>
      {menu && (
        <div className="menu" role="menu" onKeyDown={(e) => e.key === 'Escape' && setMenu(false)}>
          <p className="menu-note">{account.email}</p>
          <button
            type="button"
            role="menuitem"
            autoFocus
            onClick={() => {
              setMenu(false);
              signOut();
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

/** Sign in or create an account. Opens whenever something asks for it (askSignIn). */
export function AuthDialog() {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const ref = useDialog(open);
  const account = useAccount();

  useEffect(() => onAskSignIn(() => (setOpen(true), setError(null), setSent(null))), []);
  useEffect(() => {
    if (account) setOpen(false);
  }, [account]);
  if (!cloudEnabled) return null;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get('email') ?? '').trim();
    const password = String(f.get('password') ?? '');
    setBusy(true);
    setError(null);
    try {
      if (mode === 'in') await signIn(email, password);
      else if (!(await signUp(email, password, String(f.get('username') ?? '').trim()))) setSent(email);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog ref={ref} className="dialog dialog-narrow" aria-labelledby="auth-title" onClose={() => setOpen(false)} onCancel={() => setOpen(false)}>
      <div className="dialog-head">
        <h2 id="auth-title">{mode === 'in' ? 'Sign in' : 'Create an account'}</h2>
        <button type="button" className="icon-btn" aria-label="Close" onClick={() => setOpen(false)}>
          <CloseIcon />
        </button>
      </div>
      {sent ? (
        <>
          <p>We sent a link to <strong>{sent}</strong>. Open it to confirm your account, then sign in here.</p>
          <div className="dialog-actions">
            <button type="button" className="btn btn-primary" onClick={() => (setSent(null), setMode('in'))}>Sign in</button>
          </div>
        </>
      ) : (
        <form className="form" onSubmit={submit}>
          <p className="note">An account lets you publish your wallpapers, delete them again, and like other people's.</p>
          {mode === 'up' && (
            <label className="form-field">
              <span>Username</span>
              <input name="username" className="input" required minLength={2} maxLength={24} pattern="[\p{L}\p{N}_.\-]{2,24}" autoComplete="username" aria-describedby="username-hint" />
              <span id="username-hint" className="note">Shown on what you publish. 2 to 24 letters, digits, dots, dashes or underscores.</span>
            </label>
          )}
          <label className="form-field">
            <span>E-mail</span>
            <input name="email" type="email" className="input" required autoComplete="email" />
          </label>
          <label className="form-field">
            <span>Password</span>
            <input name="password" type="password" className="input" required minLength={6} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} aria-describedby={mode === 'up' ? 'pw-hint' : undefined} />
            {mode === 'up' && <span id="pw-hint" className="note">At least 6 characters.</span>}
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="dialog-actions">
            <button type="button" className="btn btn-ghost" onClick={() => (setMode(mode === 'in' ? 'up' : 'in'), setError(null))}>
              {mode === 'in' ? 'Create an account' : 'I have an account'}
            </button>
            <span className="grow" />
            <button type="submit" className="btn btn-primary" disabled={busy} aria-busy={busy}>
              {busy && <span className="spinner" aria-hidden="true" />} {mode === 'in' ? 'Sign in' : 'Create account'}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}

/** "Publish" in the export panel: asks for a name, then puts the wallpaper in From users. */
export function PublishButton() {
  const { state } = useStore();
  const account = useAccount();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const ref = useDialog(open);
  if (!cloudEnabled) return null;
  const photo = state.source === 'image';

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!account) return;
    setBusy(true);
    setError(null);
    try {
      await publish(state, String(new FormData(e.currentTarget).get('name') ?? ''), account.username);
      setDone(true);
      feedChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className="btn btn-secondary btn-block"
        disabled={photo}
        title={photo ? 'Photos stay on your device; only patterns can be published' : undefined}
        onClick={() => (account ? (setOpen(true), setDone(false), setError(null)) : askSignIn())}
      >
        <PublishIcon /> Publish to From users
      </button>
      <dialog ref={ref} className="dialog dialog-narrow" aria-labelledby="pub-title" onClose={() => setOpen(false)} onCancel={() => setOpen(false)}>
        <div className="dialog-head">
          <h2 id="pub-title">{done ? 'Published' : 'Publish wallpaper'}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={() => setOpen(false)}>
            <CloseIcon />
          </button>
        </div>
        {done ? (
          <>
            <p>It is in Library, Gallery, From users. You can delete it there at any time.</p>
            <div className="dialog-actions">
              <button type="button" className="btn btn-primary" onClick={() => setOpen(false)}>Done</button>
            </div>
          </>
        ) : (
          <form className="form" onSubmit={submit}>
            <p className="note">Everyone can see, open and download it, signed {account ? `“${account.username}”` : ''}. Only the settings are shared, not a file.</p>
            <label className="form-field">
              <span>Name</span>
              <input name="name" className="input" required maxLength={60} defaultValue={state.name} key={String(open)} />
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="dialog-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={busy} aria-busy={busy}>
                {busy && <span className="spinner" aria-hidden="true" />} Publish
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
