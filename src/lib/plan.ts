// Calorie and macro plan from a body profile. Pure functions, no I/O.
//
// Method:
// - Resting energy (BMR): Mifflin-St Jeor, the equation most dietitians use today.
// - Daily energy (TDEE): BMR x a standard activity factor.
// - Losing or gaining: about 7,700 kcal per kg of body weight, spread over the week,
//   with a calorie floor so the target never drops to an unsafe level.
// - Protein: 1.6-2.2 g per kg is the range supported for people who lift; we use
//   2.0 g/kg when losing (keeps muscle) and 1.8 g/kg otherwise, based on a
//   reference weight (capped at BMI 27) so very heavy people don't get huge targets.
// - Fat: 25% of calories, at least 0.6 g per kg. Carbs: the rest.
// These are estimates to start from; real progress over 2-3 weeks tells you more.
import type { Goals } from '@/db';

export type Sex = 'male' | 'female';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'very' | 'extra';
export type GoalType = 'lose' | 'maintain' | 'gain';

export type Profile = {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activity: Activity;
  goal: GoalType;
  goalWeightKg: number;
  paceKgPerWeek: number; // 0 when maintaining
  /** Optional "reach my goal by" date (YYYY-MM-DD). When set, the pace comes from it. */
  targetDate?: string;
};

export const ACTIVITIES: { key: Activity; label: string; detail: string; factor: number }[] = [
  { key: 'sedentary', label: 'Mostly sitting', detail: 'Desk job, little exercise', factor: 1.2 },
  { key: 'light', label: 'Lightly active', detail: 'Train 1-3 days a week', factor: 1.375 },
  { key: 'moderate', label: 'Active', detail: 'Train 3-5 days a week', factor: 1.55 },
  { key: 'very', label: 'Very active', detail: 'Hard training 6-7 days a week', factor: 1.725 },
  { key: 'extra', label: 'Athlete', detail: 'Twice a day, or a physical job plus training', factor: 1.9 },
];

export const PACES: Record<Exclude<GoalType, 'maintain'>, { kg: number; label: string }[]> = {
  lose: [
    { kg: 0.25, label: 'Slow · 0.25 kg/week' },
    { kg: 0.5, label: 'Steady · 0.5 kg/week' },
    { kg: 0.75, label: 'Fast · 0.75 kg/week' },
  ],
  gain: [
    { kg: 0.25, label: 'Lean · 0.25 kg/week' },
    { kg: 0.5, label: 'Faster · 0.5 kg/week' },
  ],
};

export const KCAL_PER_KG = 7700;

/** Fastest pace we plan for: lose up to 1% of body weight a week (max 1 kg); gain up to 0.5 kg a week. */
export const maxPace = (goal: GoalType, weightKg: number) =>
  goal === 'lose' ? Math.min(1, Math.floor(weightKg * 0.01 * 20) / 20) : goal === 'gain' ? 0.5 : 0;

export const MIN_TARGET_WEEKS = 4;

const DAY = 86400000;
export const weeksBetween = (from: string, to: string) => (Date.parse(to + 'T00:00:00') - Date.parse(from + 'T00:00:00')) / (7 * DAY);

export type TargetPace = {
  /** kg per week needed to arrive on the date. */
  required: number;
  /** kg per week actually planned (capped at the safe maximum). */
  pace: number;
  capped: boolean;
  max: number;
  weeks: number;
};

/** Pace needed to go from weightKg to goalWeightKg by targetDate. Null when the date is too close or in the past. */
export function paceForDate(goal: GoalType, weightKg: number, goalWeightKg: number, targetDate: string, today: string): TargetPace | null {
  const weeks = weeksBetween(today, targetDate);
  if (!(weeks >= MIN_TARGET_WEEKS) || goal === 'maintain') return null;
  const required = Math.abs(goalWeightKg - weightKg) / weeks;
  const max = maxPace(goal, weightKg);
  const pace = Math.round(Math.min(required, max) * 100) / 100;
  return { required, pace, capped: required > max + 0.005, max, weeks };
}

/** The pace a saved profile should use today: from its target date if it has one, else its chosen pace. */
export function currentPace(p: Profile, today: string): number {
  if (p.goal === 'maintain') return 0;
  if (p.targetDate) {
    const t = paceForDate(p.goal, p.weightKg, p.goalWeightKg, p.targetDate, today);
    // Date passed or very close: keep going at the safe maximum rather than stopping.
    return t ? t.pace : maxPace(p.goal, p.weightKg);
  }
  return p.paceKgPerWeek;
}
const FLOOR: Record<Sex, number> = { male: 1500, female: 1200 };

export const bmr = (p: Pick<Profile, 'sex' | 'age' | 'heightCm' | 'weightKg'>) =>
  10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : -161);

export const tdee = (p: Pick<Profile, 'sex' | 'age' | 'heightCm' | 'weightKg' | 'activity'>) =>
  bmr(p) * (ACTIVITIES.find((a) => a.key === p.activity)?.factor ?? 1.2);

export const bmi = (weightKg: number, heightCm: number) => weightKg / (heightCm / 100) ** 2;

/** Healthy weight range for a height (BMI 18.5-24.9), in kg. */
export const healthyRange = (heightCm: number) => {
  const m2 = (heightCm / 100) ** 2;
  return { min: 18.5 * m2, max: 24.9 * m2 };
};

export const bmiLabel = (b: number) => (b < 18.5 ? 'Underweight' : b < 25 ? 'Healthy range' : b < 30 ? 'Overweight' : 'Obese range');

export type Plan = {
  bmr: number;
  maintenance: number;
  goals: Goals;
  dailyChange: number; // kcal below (-) or above (+) maintenance
  floored: boolean; // the target was raised to the safety floor
  weeksToGoal: number | null;
};

const round10 = (x: number) => Math.round(x / 10) * 10;

export function makePlan(p: Profile): Plan {
  const base = bmr(p);
  const maintenance = tdee(p);
  const sign = p.goal === 'lose' ? -1 : p.goal === 'gain' ? 1 : 0;
  const pace = sign === 0 ? 0 : p.paceKgPerWeek;
  const wanted = maintenance + (sign * pace * KCAL_PER_KG) / 7;
  const floor = FLOOR[p.sex];
  const floored = wanted < floor;
  const kcal = round10(Math.max(wanted, floor));

  const refWeight = Math.min(p.weightKg, 27 * (p.heightCm / 100) ** 2);
  let protein = Math.round(refWeight * (p.goal === 'lose' ? 2.0 : 1.8));
  let fat = Math.round(Math.max((kcal * 0.25) / 9, p.weightKg * 0.6));
  // Very low targets: keep protein, trim fat to its minimum before carbs go below zero.
  if (protein * 4 + fat * 9 > kcal) fat = Math.round(Math.max(p.weightKg * 0.6, (kcal - protein * 4) / 9));
  if (protein * 4 + fat * 9 > kcal) protein = Math.round((kcal - fat * 9) / 4);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));

  const diff = Math.abs(p.goalWeightKg - p.weightKg);
  const actualPace = Math.abs(kcal - maintenance) * 7 / KCAL_PER_KG;
  const weeksToGoal = sign === 0 || diff < 0.05 || actualPace < 0.01 ? null : diff / actualPace;

  return { bmr: base, maintenance, goals: { kcal, protein, carbs, fat }, dailyChange: kcal - maintenance, floored, weeksToGoal };
}

/** Problems with a profile, in plain words. Empty when it's fine. */
export function checkProfile(p: Partial<Profile>): string[] {
  const out: string[] = [];
  if (!p.age || p.age < 18 || p.age > 90) out.push('Age must be between 18 and 90. This calculator is not meant for teenagers.');
  if (!p.heightCm || p.heightCm < 130 || p.heightCm > 230) out.push('Height should be between 130 and 230 cm.');
  if (!p.weightKg || p.weightKg < 35 || p.weightKg > 300) out.push('Weight should be between 35 and 300 kg.');
  if (p.goal && p.goal !== 'maintain') {
    if (!p.goalWeightKg || p.goalWeightKg < 35 || p.goalWeightKg > 300) out.push('Enter a goal weight between 35 and 300 kg.');
    else if (p.weightKg && p.goal === 'lose' && p.goalWeightKg >= p.weightKg) out.push('To lose weight, the goal weight must be below your current weight.');
    else if (p.weightKg && p.goal === 'gain' && p.goalWeightKg <= p.weightKg) out.push('To gain weight, the goal weight must be above your current weight.');
    if (p.heightCm && p.goal === 'lose' && p.goalWeightKg && bmi(p.goalWeightKg, p.heightCm) < 18.5)
      out.push('That goal weight is below the healthy range for your height. Pick a higher goal.');
  }
  return out;
}

export type WeighIn = { date: string; kg: number };

/** Weekly change in kg from weigh-ins in the last `days` days (least-squares slope). Null with too little data. */
export function weeklyTrend(list: WeighIn[], today: string, days = 28): number | null {
  const end = Date.parse(today + 'T00:00:00');
  const pts = list
    .map((w) => ({ x: (Date.parse(w.date + 'T00:00:00') - end) / 86400000, y: w.kg }))
    .filter((p) => p.x <= 0 && p.x > -days);
  if (pts.length < 3) return null;
  const span = Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x));
  if (span < 7) return null;
  const mx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
  const my = pts.reduce((a, p) => a + p.y, 0) / pts.length;
  const num = pts.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0);
  const den = pts.reduce((a, p) => a + (p.x - mx) ** 2, 0);
  return den === 0 ? null : (num / den) * 7;
}
