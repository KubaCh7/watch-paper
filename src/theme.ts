import { useSyncExternalStore } from 'react';
import { THEME_PREFS, type ThemePref } from '../shared/ipc';
import { api } from './api';

const KEY = 'wws-theme';
const media = window.matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set<() => void>();

function read(): ThemePref {
  const v = localStorage.getItem(KEY);
  return THEME_PREFS.includes(v as ThemePref) ? (v as ThemePref) : 'system';
}

let pref: ThemePref = read();

function apply() {
  const dark = pref === 'dark' || (pref === 'system' && media.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

/** Call once before the first render, so the page never flashes the wrong colours. */
export function initTheme() {
  apply();
  api.setTheme(pref);
  media.addEventListener('change', () => {
    apply();
    listeners.forEach((l) => l());
  });
}

export function setThemePref(next: ThemePref) {
  pref = next;
  localStorage.setItem(KEY, next);
  api.setTheme(next);
  apply();
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The stored preference and what it resolves to right now. */
export function useTheme(): { pref: ThemePref; dark: boolean } {
  const p = useSyncExternalStore(subscribe, () => pref);
  const dark = useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme === 'dark');
  return { pref: p, dark };
}
