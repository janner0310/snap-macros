// Training vs rest days: which weekdays you train, and eating a little more on those
// days (mostly carbs) and a little less on rest days, so the week averages your plan.
import { fromYmd } from '@/lib/dates';

export type DayType = 'train' | 'rest';
export type GymPrefs = {
  /** Training weekdays, 0 = Sunday … 6 = Saturday. */
  days: number[];
  /** Extra calories on training days as a share (0 = same every day). */
  boost: number;
};

export const BOOSTS = [
  { value: 0, label: 'Same every day' },
  { value: 0.05, label: '+5%' },
  { value: 0.1, label: '+10%' },
  { value: 0.15, label: '+15%' },
];

/** A sensible schedule for N gym days a week (Monday first, rest days spread out). */
export function defaultGymDays(n: number) {
  const plans: number[][] = [[], [1], [1, 4], [1, 3, 5], [1, 2, 4, 5], [1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5, 6]];
  return plans[Math.max(0, Math.min(7, Math.round(n || 0)))];
}

export function cleanGym(raw: unknown, gymDaysCount?: number): GymPrefs {
  const r = (raw && typeof raw === 'object' ? raw : null) as Partial<Record<keyof GymPrefs, unknown>> | null;
  const days = Array.isArray(r?.days)
    ? [...new Set(r.days.filter((d): d is number => typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6))].sort()
    : defaultGymDays(gymDaysCount ?? 0);
  const boost = BOOSTS.some((b) => b.value === r?.boost) ? (r!.boost as number) : 0;
  return { days, boost };
}

/** Training or rest, from the weekly schedule unless the day was switched by hand. */
export function dayTypeFor(date: string, gym: GymPrefs, override?: DayType | null): DayType {
  if (override) return override;
  return gym.days.includes(fromYmd(date).getDay()) ? 'train' : 'rest';
}

/** How much more (up) and less (down) to eat, keeping the weekly average the same. */
export function cycle(gym: GymPrefs) {
  const n = gym.days.length;
  if (!gym.boost || n === 0 || n === 7) return { up: 0, down: 0 };
  let up = gym.boost;
  let down = (up * n) / (7 - n);
  // Never cut rest days by more than 15%: with many gym days, give a smaller boost instead.
  if (down > 0.15) {
    down = 0.15;
    up = (down * (7 - n)) / n;
  }
  return { up, down };
}

type Goals = { kcal: number; protein: number; carbs: number; fat: number };

/** The day's targets. Protein and fat stay put; carbs take up the difference. */
export function dayGoals<G extends Goals>(base: G, gym: GymPrefs, type: DayType): G {
  const { up, down } = cycle(gym);
  const f = type === 'train' ? up : -down;
  if (!f) return base;
  const kcal = Math.round((base.kcal * (1 + f)) / 10) * 10;
  return { ...base, kcal, carbs: Math.max(0, Math.round(base.carbs + (kcal - base.kcal) / 4)) };
}
