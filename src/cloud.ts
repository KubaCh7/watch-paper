// Community: accounts and published wallpapers, on Supabase.
// Everything here is optional: without VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY the app stays fully offline
// and the community parts of the interface are hidden.
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';
import { normalizeState, type WallpaperState } from '../shared/state';

const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const cloud: SupabaseClient | null =
  URL_ && KEY ? createClient(URL_, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;

export const cloudEnabled = cloud !== null;

export interface Account {
  id: string;
  email: string;
  username: string;
}

let account: Account | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function toAccount(s: Session | null): Account | null {
  if (!s) return null;
  const meta = s.user.user_metadata ?? {};
  return { id: s.user.id, email: s.user.email ?? '', username: String(meta.username || s.user.email?.split('@')[0] || 'user') };
}

if (cloud) {
  cloud.auth.getSession().then(({ data }) => {
    account = toAccount(data.session);
    emit();
  });
  cloud.auth.onAuthStateChange((_e, s) => {
    account = toAccount(s);
    emit();
  });
}

export function useAccount(): Account | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => account,
  );
}

function need(): SupabaseClient {
  if (!cloud) throw new Error('Community is not set up in this build.');
  return cloud;
}

/** Supabase answers in English with codes; keep the useful part and make the common ones plain. */
function plain(e: { message: string } | null): never {
  const m = e?.message ?? 'Something went wrong';
  if (/invalid login credentials/i.test(m)) throw new Error('Wrong e-mail or password.');
  if (/email not confirmed/i.test(m)) throw new Error('Confirm your e-mail first: open the link we sent you.');
  if (/already registered/i.test(m)) throw new Error('There is already an account with this e-mail. Sign in instead.');
  if (/password should be at least/i.test(m)) throw new Error('The password needs at least 6 characters.');
  if (/fetch|network/i.test(m)) throw new Error('No connection to the community server.');
  throw new Error(m);
}

export const USERNAME_RE = /^[\p{L}\p{N}_.-]{2,24}$/u;

export async function signIn(email: string, password: string) {
  const { error } = await need().auth.signInWithPassword({ email, password });
  if (error) plain(error);
}

/** Returns true when the account is ready, false when the e-mail still has to be confirmed. */
export async function signUp(email: string, password: string, username: string): Promise<boolean> {
  if (!USERNAME_RE.test(username)) throw new Error('Username: 2 to 24 letters, digits, dots, dashes or underscores.');
  const site = typeof location !== 'undefined' && location.protocol.startsWith('http') ? location.origin : 'https://watch-paper.vercel.app';
  const { data, error } = await need().auth.signUp({ email, password, options: { data: { username }, emailRedirectTo: site } });
  if (error) plain(error);
  return data.session !== null;
}

export async function signOut() {
  await need().auth.signOut();
}

export interface Published {
  id: string;
  userId: string;
  author: string;
  name: string;
  state: WallpaperState;
  likes: number;
  createdAt: string;
}

export async function listPublished(opts: { mine?: string } = {}): Promise<Published[]> {
  let q = need().from('wallpaper_feed').select('*').order('created_at', { ascending: false }).limit(120);
  if (opts.mine) q = q.eq('user_id', opts.mine);
  const { data, error } = await q;
  if (error) plain(error);
  // Rows come from other people: every state goes through the same validation as a local file.
  return (data ?? []).map((r: any) => ({
    id: String(r.id),
    userId: String(r.user_id),
    author: String(r.author).slice(0, 40),
    name: String(r.name).slice(0, 60),
    state: normalizeState({ ...r.state, name: String(r.name).slice(0, 60) }),
    likes: Number(r.likes) || 0,
    createdAt: String(r.created_at),
  }));
}

export async function myLikes(userId: string): Promise<Set<string>> {
  const { data, error } = await need().from('likes').select('wallpaper_id').eq('user_id', userId);
  if (error) plain(error);
  return new Set((data ?? []).map((r: any) => String(r.wallpaper_id)));
}

export async function publish(state: WallpaperState, name: string, author: string) {
  if (state.source !== 'procedural') throw new Error('Photos stay on your device; only patterns can be published.');
  const clean = name.trim().slice(0, 60) || 'Untitled';
  // Device and export settings are personal; the published wallpaper is the look.
  const { device: _d, format: _f, exportScale: _e, imageId: _i, ...look } = { ...state, name: clean };
  const { error } = await need().from('wallpapers').insert({ name: clean, author, state: look });
  if (error) plain(error);
}

export async function unpublish(id: string) {
  const { error } = await need().from('wallpapers').delete().eq('id', id);
  if (error) plain(error);
}

export async function setLike(id: string, on: boolean) {
  const c = need();
  const { error } = on ? await c.from('likes').insert({ wallpaper_id: id }) : await c.from('likes').delete().eq('wallpaper_id', id);
  if (error && !/duplicate key/i.test(error.message)) plain(error);
}

// Small signals between distant parts of the UI: "show the sign-in dialog", "the feed changed".
type Fn = () => void;
const authAsks = new Set<Fn>();
const feedListeners = new Set<Fn>();
export function askSignIn() {
  authAsks.forEach((f) => f());
}
export function onAskSignIn(f: Fn) {
  authAsks.add(f);
  return () => {
    authAsks.delete(f);
  };
}
export function feedChanged() {
  feedListeners.forEach((f) => f());
}
export function onFeedChanged(f: Fn) {
  feedListeners.add(f);
  return () => {
    feedListeners.delete(f);
  };
}
