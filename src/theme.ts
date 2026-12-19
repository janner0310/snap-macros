// Calm light palette: soft off-white background, white cards, one muted green
// accent. Warm red is kept for going over a goal or errors only.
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
  white: '#FFFFFF',
};

export const SLOTS = ['breakfast', 'lunch', 'snack', 'dinner', 'drink', 'supplement'] as const;
export type Slot = (typeof SLOTS)[number];

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
