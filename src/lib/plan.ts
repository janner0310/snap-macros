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
// - Macro style shifts this: High protein adds 0.2 g/kg of protein; Lower carb takes fat to 35%.
// - Health check: pregnancy or an eating disorder (now or past) means no calorie cut; a health
//   condition that affects diet keeps any change to the gentlest pace.
// These are estimates to start from; real progress over 2-3 weeks tells you more, and the
// calorie check-in (lib/checkin) feeds that back in as kcalAdjust.
import type { Goals } from '@/db';
import type { Units } from '@/lib/units';

export type Sex = 'male' | 'female';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'very' | 'extra';
export type GoalType = 'lose' | 'maintain' | 'gain';
export type MacroStyle = 'balanced' | 'high_protein' | 'lower_carb';
export type Job = 'sitting' | 'feet' | 'physical';
/** Health check answers that change what the plan allows. */
export type Care = 'pregnant' | 'condition' | 'eating_disorder';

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
  /** Answers from the welcome flow (older profiles don't have them). */
  macroStyle?: MacroStyle;
  job?: Job;
  gymDays?: number;
  care?: Care[];
  /** kcal a day to add to the formula's estimate, learned from real progress (see lib/checkin). */
  kcalAdjust?: number;
  /** When this goal began (YYYY-MM-DD). */
  startedOn?: string;
};

export const ACTIVITIES: { key: Activity; label: string; detail: string; factor: number }[] = [
  { key: 'sedentary', label: 'Mostly sitting', detail: 'Desk job, little exercise', factor: 1.2 },
  { key: 'light', label: 'Lightly active', detail: 'Train 1-3 days a week', factor: 1.375 },
  { key: 'moderate', label: 'Active', detail: 'Train 3-5 days a week', factor: 1.55 },
  { key: 'very', label: 'Very active', detail: 'Hard training 6-7 days a week', factor: 1.725 },
  { key: 'extra', label: 'Athlete', detail: 'Twice a day, or a physical job plus training', factor: 1.9 },
];

export const JOBS: { key: Job; label: string; detail: string }[] = [
  { key: 'sitting', label: 'Mostly sitting', detail: 'Office, school, driving, working from home' },
  { key: 'feet', label: 'On my feet', detail: 'Teaching, retail, nursing, waiting tables' },
  { key: 'physical', label: 'Physical work', detail: 'Construction, farming, warehouse, delivery on foot' },
];

/** A day job and gym days that give this activity level (for plans made before the welcome flow). */
export function jobDaysFor(a: Activity): { job: Job; gymDays: number } {
  return a === 'extra' ? { job: 'physical', gymDays: 4 } : { job: 'sitting', gymDays: { sedentary: 0, light: 1, moderate: 3, very: 5 }[a] };
}

/** Activity level from a day job and gym days per week. */
export function activityFor(job: Job, gymDays: number): Activity {
  const order: Activity[] = ['sedentary', 'light', 'moderate', 'very', 'extra'];
  const fromGym = gymDays <= 0 ? 0 : gymDays <= 2 ? 1 : gymDays <= 4 ? 2 : 3;
  const fromJob = job === 'physical' ? 2 : job === 'feet' ? 1 : 0;
  return order[Math.min(4, fromGym + fromJob)];
}

export const MACRO_STYLES: { key: MacroStyle; label: string; detail: string }[] = [
  { key: 'balanced', label: 'Balanced', detail: 'A bit of everything. Easiest to stick with, rice included 🍚' },
  { key: 'high_protein', label: 'High protein', detail: 'Extra protein to build and keep muscle' },
  { key: 'lower_carb', label: 'Lower carb', detail: 'Fewer carbs, more healthy fats. Good if rice makes you sleepy' },
];

export const CARE: { key: Care; label: string; detail: string }[] = [
  { key: 'pregnant', label: 'Pregnant or breastfeeding', detail: 'Your body needs steady energy right now' },
  { key: 'condition', label: 'A health condition that affects diet', detail: 'e.g. diabetes, kidney or heart disease' },
  { key: 'eating_disorder', label: 'An eating disorder, now or in the past', detail: 'We\'ll keep the focus on fuel, not cutting' },
];

/** What a health check allows: which goals, and the fastest pace. */
export function careLimits(care: Care[] = []) {
  const noCut = care.includes('pregnant') || care.includes('eating_disorder');
  const goals: GoalType[] = care.includes('pregnant') ? ['maintain'] : noCut ? ['maintain', 'gain'] : ['lose', 'maintain', 'gain'];
  const pace = care.length ? 0.25 : Infinity;
  return { goals, pace };
}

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
/** Lowest daily calories we ever plan. */
export const KCAL_FLOOR: Record<Sex, number> = { male: 1500, female: 1200 };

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

/** The goal the plan works with, after the health check. */
const allowedGoal = (p: Profile): GoalType => (careLimits(p.care).goals.includes(p.goal) ? p.goal : 'maintain');

/** kcal a day below (-) or above (+) what they burn, for the plan's pace. */
export function dailyDelta(p: Profile) {
  const goal = allowedGoal(p);
  const sign = goal === 'lose' ? -1 : goal === 'gain' ? 1 : 0;
  return sign === 0 ? 0 : (sign * Math.min(p.paceKgPerWeek, careLimits(p.care).pace) * KCAL_PER_KG) / 7;
}

export function makePlan(p: Profile): Plan {
  const base = bmr(p);
  const maintenance = tdee(p) + (Number.isFinite(p.kcalAdjust) ? p.kcalAdjust! : 0);
  const goal = allowedGoal(p);
  const wanted = maintenance + dailyDelta(p);
  const floor = KCAL_FLOOR[p.sex];
  const floored = wanted < floor;
  const kcal = round10(Math.max(wanted, floor));

  const refWeight = Math.min(p.weightKg, 27 * (p.heightCm / 100) ** 2);
  const style = p.macroStyle ?? 'balanced';
  let protein = Math.round(refWeight * ((goal === 'lose' ? 2.0 : 1.8) + (style === 'high_protein' ? 0.2 : 0)));
  let fat = Math.round(Math.max((kcal * (style === 'lower_carb' ? 0.35 : 0.25)) / 9, p.weightKg * 0.6));
  // Very low targets: keep protein, trim fat to its minimum before carbs go below zero.
  if (protein * 4 + fat * 9 > kcal) fat = Math.round(Math.max(p.weightKg * 0.6, (kcal - protein * 4) / 9));
  if (protein * 4 + fat * 9 > kcal) protein = Math.round((kcal - fat * 9) / 4);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));

  const diff = Math.abs(p.goalWeightKg - p.weightKg);
  const actualPace = Math.abs(kcal - maintenance) * 7 / KCAL_PER_KG;
  const weeksToGoal = goal === 'maintain' || diff < 0.05 || actualPace < 0.01 ? null : diff / actualPace;

  return { bmr: base, maintenance, goals: { kcal, protein, carbs, fat }, dailyChange: kcal - maintenance, floored, weeksToGoal };
}

/** Problems with a profile, in plain words. Empty when it's fine. */
export function checkProfile(p: Partial<Profile>, units: Units = 'metric'): string[] {
  const out: string[] = [];
  const imp = units === 'imperial';
  const wRange = imp ? '77 and 660 lb' : '35 and 300 kg';
  if (!p.age || p.age < 18 || p.age > 90) out.push('Age must be between 18 and 90. This calculator is not meant for teenagers.');
  if (!p.heightCm || p.heightCm < 130 || p.heightCm > 230) out.push(imp ? 'Height should be between 4 ft 3 in and 7 ft 6 in.' : 'Height should be between 130 and 230 cm.');
  if (!p.weightKg || p.weightKg < 35 || p.weightKg > 300) out.push(`Weight should be between ${wRange}.`);
  if (p.goal && p.goal !== 'maintain') {
    if (!p.goalWeightKg || p.goalWeightKg < 35 || p.goalWeightKg > 300) out.push(`Enter a goal weight between ${wRange}.`);
    else if (p.weightKg && p.goal === 'lose' && p.goalWeightKg >= p.weightKg) out.push('To lose weight, the goal weight must be below your current weight.');
    else if (p.weightKg && p.goal === 'gain' && p.goalWeightKg <= p.weightKg) out.push('To gain weight, the goal weight must be above your current weight.');
    if (p.heightCm && p.goal === 'lose' && p.goalWeightKg && bmi(p.goalWeightKg, p.heightCm) < 18.5)
      out.push('That goal weight is below the healthy range for your height. Pick a higher goal.');
  }
  return out;
}

/**
 * Fields to keep when a plan is edited: the learned correction, as long as the things the formula
 * uses to guess activity are the same, and the start date, as long as the goal is.
 */
export function carryOver(prev: Profile | null, next: Profile, today: string): Profile {
  const sameBody = prev && prev.sex === next.sex && prev.activity === next.activity;
  return {
    ...next,
    ...(sameBody && prev.kcalAdjust ? { kcalAdjust: prev.kcalAdjust } : {}),
    ...(!prev || prev.goal !== next.goal ? { startedOn: today } : prev.startedOn ? { startedOn: prev.startedOn } : {}),
  };
}

export type WeighIn = { date: string; kg: number };

/** Weekly change in kg from weigh-ins in the last `days` days (least-squares slope). Null with too little data. */
export function weeklyTrend(list: WeighIn[], today: string, days = 28): number | null {
  const end = Date.parse(today + 'T00:00:00');
  const pts = list
    .map((w) => ({ x: (Date.parse(w.date + 'T00:00:00') - end) / 86400000, y: w.kg }))
    .filter((p) => p.x <= 0 && p.x >= -days);
  if (pts.length < 3) return null;
  const span = Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x));
  if (span < 7) return null;
  const mx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
  const my = pts.reduce((a, p) => a + p.y, 0) / pts.length;
  const num = pts.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0);
  const den = pts.reduce((a, p) => a + (p.x - mx) ** 2, 0);
  return den === 0 ? null : (num / den) * 7;
}
