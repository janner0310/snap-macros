// The theme choice (Auto follows the phone; or always light or dark), saved on this phone only.
import type { SQLiteDatabase } from 'expo-sqlite';
import { useSyncExternalStore } from 'react';
import { getLocalPref, setLocalPref } from '@/db';

export type ThemeMode = 'system' | 'light' | 'dark';
export const THEME_MODES: { key: ThemeMode; label: string }[] = [
  { key: 'system', label: 'Auto' },
  { key: 'light', label: 'Light' },
  { key: 'dark', label: 'Dark' },
];

let mode: ThemeMode | null = null; // null until loaded
let reopen: string | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};

export const cleanThemeMode = (v: unknown): ThemeMode => (v === 'light' || v === 'dark' ? v : 'system');

/** The saved choice, or null while it's loading. */
export const useThemeMode = () => useSyncExternalStore(subscribe, () => mode, () => mode);

export async function loadThemeMode(db: SQLiteDatabase) {
  mode = cleanThemeMode(await getLocalPref(db, 'theme'));
  emit();
}

/** Change the theme. `from` is the screen to come back to after the app redraws. */
export async function setThemeMode(db: SQLiteDatabase, m: ThemeMode, from?: string) {
  await setLocalPref(db, 'theme', m);
  reopen = from ?? null;
  mode = m;
  emit();
}

/** The screen to reopen after a theme change (once). */
export function takeReopen() {
  const r = reopen;
  reopen = null;
  return r;
}
