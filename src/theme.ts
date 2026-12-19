import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

// Calm light palette: soft off-white background, white cards, one muted green
// accent. Warm red is kept for going over a goal or errors only. Soft tints give
// each macro and meal its own gentle color.
export const colors = {
  bg: '#F4F6F4',
  card: '#FFFFFF',
  ink: '#1D2521',
  mute: '#6A746E',
  line: '#E2E7E3',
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
  white: '#FFFFFF',
};

export const SLOTS = ['breakfast', 'lunch', 'snack', 'dinner', 'drink', 'supplement'] as const;
export type Slot = (typeof SLOTS)[number];

/** A soft color per meal, so each meal card is easy to tell apart at a glance. */
export const SLOT_COLOR: Record<Slot, { fg: string; bg: string }> = {
  breakfast: { fg: '#C98A1E', bg: '#FCF3DF' },
  lunch: { fg: '#2F6B4F', bg: '#E6F0EA' },
  snack: { fg: '#C9663A', bg: '#FCEDE4' },
  dinner: { fg: '#5B5FA8', bg: '#ECEDF8' },
  drink: { fg: '#3F7CAC', bg: '#E9F1F8' },
  supplement: { fg: '#8E6BAA', bg: '#F2EDF7' },
};

export const SLOT_ICON: Record<Slot, ComponentProps<typeof Ionicons>['name']> = {
  breakfast: 'sunny',
  lunch: 'partly-sunny',
  snack: 'nutrition',
  dinner: 'moon',
  drink: 'water',
  supplement: 'flask',
};

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
