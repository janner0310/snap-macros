// Water: a daily goal, glass sizes and display in ml/L or fl oz. Pure helpers.
import type { Units } from '@/lib/units';

export const ML_PER_OZ = 29.5735;

export type WaterPrefs = {
  /** Daily goal in ml. */
  goalMl: number;
  /** One tap adds this much (ml). */
  glassMl: number;
  /** When true, the goal follows body weight (35 ml per kg). */
  auto: boolean;
};

export const DEFAULT_WATER_GOAL = 2500;
export const WATER_MIN = 1000;
export const WATER_MAX = 6000;
export const WATER_STEP = 250;

/** About 35 ml per kg of body weight, rounded to 250 ml and kept between 1.5 and 4 L. */
export function waterGoalFor(weightKg?: number | null) {
  if (!weightKg || !Number.isFinite(weightKg) || weightKg <= 0) return DEFAULT_WATER_GOAL;
  const ml = Math.round((weightKg * 35) / WATER_STEP) * WATER_STEP;
  return Math.min(4000, Math.max(1500, ml));
}

/** Glass sizes to pick from: metric in ml, imperial as 8/12/16/20 fl oz. */
export const glassSizes = (u: Units) => (u === 'imperial' ? [8, 12, 16, 20].map((oz) => Math.round(oz * ML_PER_OZ)) : [200, 250, 330, 500]);

export const DEFAULT_WATER: WaterPrefs = { goalMl: DEFAULT_WATER_GOAL, glassMl: 250, auto: true };

export function cleanWaterPrefs(raw: unknown, weightKg?: number | null): WaterPrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof WaterPrefs, unknown>>;
  const auto = r.auto !== false;
  const goal = typeof r.goalMl === 'number' && Number.isFinite(r.goalMl) ? Math.min(WATER_MAX, Math.max(WATER_MIN, Math.round(r.goalMl))) : DEFAULT_WATER_GOAL;
  const glass = typeof r.glassMl === 'number' && Number.isFinite(r.glassMl) && r.glassMl >= 50 && r.glassMl <= 1500 ? Math.round(r.glassMl) : 250;
  return { auto, glassMl: glass, goalMl: auto ? waterGoalFor(weightKg) : goal };
}

/** "750 ml", "1.25 L" or, in imperial, "25 oz". */
export function showWater(ml: number, u: Units) {
  if (u === 'imperial') return `${Math.round(ml / ML_PER_OZ)} oz`;
  if (ml < 1000) return `${Math.round(ml)} ml`;
  return `${Math.round(ml / 10) / 100} L`.replace(/(\.\d)0 L$/, '$1 L');
}

/** The amount on a glass button: "+250 ml" or "+8 oz". */
export const glassLabel = (ml: number, u: Units) => (u === 'imperial' ? `${Math.round(ml / ML_PER_OZ)} oz` : `${ml} ml`);

/** Add (or remove, with a negative amount) and keep the day between 0 and 10 L. */
export const addWaterMl = (current: number, delta: number) => Math.min(10000, Math.max(0, Math.round(current + delta)));
