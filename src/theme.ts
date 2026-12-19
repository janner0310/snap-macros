export const colors = {
  bg: '#FFFFFF',
  card: '#FAF6F4',
  ink: '#1B1614',
  mute: '#6D625D',
  line: '#EBE4E0',
  red: '#E8442E',
  deep: '#17352B',
  yellow: '#FFD23F',
  white: '#FFFFFF',
};

export const SLOTS = ['breakfast', 'lunch', 'snack', 'dinner', 'drink', 'supplement'] as const;
export type Slot = (typeof SLOTS)[number];

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
