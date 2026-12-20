import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

// Calm light palette: soft off-white background, white cards, one muted green
// accent. Warm red is kept for going over a goal or errors only. Soft tints give
// each macro and meal its own gentle color. The dark palette keeps the same roles
// on deep green-grey surfaces, with lighter tints so text stays readable.
const light = {
  bg: '#F4F6F4',
  card: '#FFFFFF',
  ink: '#1D2521',
  mute: '#6A746E',
  line: '#E2E7E3',
  /** Empty part of small progress bars. */
  track: 'rgba(0,0,0,0.07)',
  accent: '#2F6B4F',
  accentSoft: '#E6F0EA',
  over: '#C4553F',
  overSoft: '#FBEAE6',
  note: '#FFF5D9',
  protein: '#3F7CAC',
  carbs: '#D29A3A',
  fat: '#8E6BAA',
  proteinSoft: '#E9F1F8',
  carbsSoft: '#FBF2E2',
  fatSoft: '#F2EDF7',
  fiber: '#4E9A6B',
  sugar: '#D0708A',
  sodium: '#5F8A97',
  /** Text and icons on accent-colored buttons (white in both themes). */
  white: '#FFFFFF',
};

export type Palette = typeof light;

const dark: Palette = {
  bg: '#0F1412',
  card: '#1A211E',
  ink: '#E7ECE9',
  mute: '#9BA69F',
  line: '#2B3430',
  track: 'rgba(255,255,255,0.10)',
  accent: '#3F8F68',
  accentSoft: '#1E3328',
  over: '#E07A62',
  overSoft: '#3A231E',
  note: '#38301C',
  protein: '#6FA6D3',
  carbs: '#E2B25F',
  fat: '#B597D0',
  proteinSoft: '#1C2A36',
  carbsSoft: '#352B1A',
  fatSoft: '#2A2333',
  fiber: '#6DBE8B',
  sugar: '#E690A7',
  sodium: '#86AFBB',
  white: '#FFFFFF',
};

export type ThemeName = 'light' | 'dark';
const PALETTES: Record<ThemeName, Palette> = { light, dark };
let active: ThemeName = 'light';

/** The theme in use right now. */
export const themeName = () => active;
/** Switch palettes. The root layout calls this, then redraws every screen. */
export function setActiveTheme(t: ThemeName) {
  active = t;
}

/** Live view of a set of values per theme: each read gives the active theme's value. */
function live<T extends object>(per: Record<ThemeName, T>): T {
  const out = {} as T;
  for (const k of Object.keys(per.light) as (keyof T)[]) Object.defineProperty(out, k, { enumerable: true, get: () => per[active][k] });
  return out;
}

export const colors: Palette = live(PALETTES);

/**
 * A style sheet that follows the theme: `themed(() => StyleSheet.create({...}))`.
 * Styles are built once per theme, on first use, from the active colors.
 */
export function themed<T extends object>(make: () => T): T {
  const cache: Partial<Record<ThemeName, T>> = {};
  const current = () => (cache[active] ??= make());
  return new Proxy({} as T, {
    get: (_t, k) => current()[k as keyof T],
    has: (_t, k) => k in current(),
    ownKeys: () => Reflect.ownKeys(current()),
    getOwnPropertyDescriptor: (_t, k) => Object.getOwnPropertyDescriptor(current(), k),
  });
}

export const SLOTS = ['breakfast', 'lunch', 'snack', 'dinner', 'drink', 'supplement'] as const;
export type Slot = (typeof SLOTS)[number];

type SlotColors = Record<Slot, { fg: string; bg: string }>;
const SLOT_LIGHT: SlotColors = {
  breakfast: { fg: '#C98A1E', bg: '#FCF3DF' },
  lunch: { fg: '#2F6B4F', bg: '#E6F0EA' },
  snack: { fg: '#C9663A', bg: '#FCEDE4' },
  dinner: { fg: '#5B5FA8', bg: '#ECEDF8' },
  drink: { fg: '#3F7CAC', bg: '#E9F1F8' },
  supplement: { fg: '#8E6BAA', bg: '#F2EDF7' },
};
const SLOT_DARK: SlotColors = {
  breakfast: { fg: '#E3AE4F', bg: '#352A16' },
  lunch: { fg: '#6DBE8B', bg: '#1E3328' },
  snack: { fg: '#E58E63', bg: '#3A2519' },
  dinner: { fg: '#9DA1E6', bg: '#24253D' },
  drink: { fg: '#6FA6D3', bg: '#1C2A36' },
  supplement: { fg: '#B597D0', bg: '#2A2333' },
};

/** A soft color per meal, so each meal card is easy to tell apart at a glance. */
export const SLOT_COLOR: SlotColors = live({ light: SLOT_LIGHT, dark: SLOT_DARK });

export const SLOT_ICON: Record<Slot, ComponentProps<typeof Ionicons>['name']> = {
  breakfast: 'sunny',
  lunch: 'partly-sunny',
  snack: 'nutrition',
  dinner: 'moon',
  drink: 'water',
  supplement: 'flask',
};

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
