// Calorie check-in: compares what someone ate with how their weight moved, works out what
// their body really burns, and suggests a new daily target. Pure functions, no I/O.
//
// Method (energy balance):
// - Trend: a straight line through the weigh-ins of the last 4 weeks, so daily ups and downs even out.
// - Real burn = average calories eaten - (weight change per day x 7,700 kcal per kg).
//   Someone who always logs a little low still gets a useful target, because the target is
//   in the same "logged" calories.
// - New target = real burn + what the goal's pace needs.
//
// It stays careful, because logs have gaps and weight is noisy:
// - Needs 2 weeks of weigh-ins and most days fully logged. Days that look half-logged don't count.
// - The first week of a new plan is skipped: early weight changes are mostly water.
// - Suggests a change only when it's bigger than the noise in the weigh-ins, and only in small steps.
// - Never goes below the plan's calorie floor, never cuts for someone underweight, and is off for
//   pregnancy or an eating disorder.
import type { Goals } from '@/db';
import { bmi, bmr, currentPace, dailyDelta, KCAL_FLOOR, KCAL_PER_KG, makePlan, type Profile, type WeighIn } from '@/lib/plan';
import { addDays, fromYmd } from '@/lib/dates';
import { showPace, type Units } from '@/lib/units';

export const WINDOW_DAYS = 28;
export const MIN_SPAN_DAYS = 14;
export const MIN_WEIGH_INS = 4;
export const MAX_CUT = 150;
export const MAX_RAISE = 250;
/** Smaller differences than this aren't worth changing a target for. */
export const SMALL = 70;
const SETTLE_DAYS = 7;
const MIN_LOGGED_SHARE = 0.75;
/** Day-to-day weight swings (kg) assumed at least this big, so a few lucky weigh-ins don't look certain. */
const MIN_NOISE_KG = 0.4;
export const WAIT_AFTER = { accepted: 14, skipped: 7, targets: 7 };

/** The last answer to a check-in. */
export type CheckInState = { date: string; answer: 'accepted' | 'skipped' };

export function cleanCheckInState(raw: unknown): CheckInState | null {
  const r = raw as Partial<CheckInState> | null;
  if (!r || typeof r !== 'object' || typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return null;
  return r.answer === 'accepted' || r.answer === 'skipped' ? { date: r.date, answer: r.answer } : null;
}

export type Numbers = {
  goal: Profile['goal'];
  /** Average logged calories on complete days. */
  avgIntake: number;
  /** Weight change in kg per week (negative = losing). */
  trend: number;
  /** The plan's change in kg per week (negative = losing). */
  wanted: number;
  /** What the body seems to burn a day. */
  burn: number;
  /** What the plan assumed until now. */
  assumedBurn: number;
  /** Days between the first and last weigh-in used. */
  days: number;
  target: number;
};

export type CheckIn =
  | { status: 'off'; why: 'no_plan' | 'care' | 'reached' }
  | { status: 'collecting'; need: 'weigh_ins' | 'recent_weigh_in' | 'time' | 'food'; count: number; of: number; ready?: string }
  | { status: 'waiting'; next: string }
  | ({ status: 'log_gaps' | 'on_track' | 'unclear' | 'lowest' | 'eat_less' | 'eat_more' } & Numbers)
  | ({ status: 'adjust'; from: number; to: number; stepped: boolean; goals: Goals; profile: Profile } & Numbers);

export type CheckInInput = {
  today: string;
  profile: Profile | null;
  goals: Goals;
  weights: WeighIn[];
  /** Daily totals of logged food. */
  days: { date: string; kcal: number }[];
  state: CheckInState | null;
  /** When the daily targets last changed. */
  goalsChangedOn?: string | null;
};

const dayNo = (d: string) => Math.round(Date.parse(d + 'T00:00:00Z') / 86400000);
const later = (a: string, b: string) => (a > b ? a : b);
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

/** Slope (kg per day) of a line through the weigh-ins, and how uncertain it is (standard error). */
export function fitTrend(list: WeighIn[]) {
  const n = list.length;
  const xs = list.map((w) => dayNo(w.date));
  const mx = xs.reduce((a, x) => a + x, 0) / n;
  const my = list.reduce((a, w) => a + w.kg, 0) / n;
  const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const slope = xs.reduce((a, x, i) => a + (x - mx) * (list[i].kg - my), 0) / sxx;
  const sse = list.reduce((a, w, i) => a + (w.kg - my - slope * (xs[i] - mx)) ** 2, 0);
  const noise = Math.max(MIN_NOISE_KG, Math.sqrt(sse / Math.max(1, n - 2)));
  return { slope, error: noise / Math.sqrt(sxx) };
}

/** New targets: protein and fat stay as they are and carbs take the change, like training days. */
function shiftGoals(goals: Goals, to: number, planned: Goals): Goals {
  const carbs = Math.round(goals.carbs + (to - goals.kcal) / 4);
  return carbs >= 50 ? { ...goals, kcal: to, carbs } : { ...planned, kcal: to };
}

export function checkIn(i: CheckInInput): CheckIn {
  const { today, profile, goals } = i;
  if (!profile) return { status: 'off', why: 'no_plan' };
  if (profile.care?.some((c) => c === 'pregnant' || c === 'eating_disorder')) return { status: 'off', why: 'care' };
  const known = i.weights.filter((w) => w.date <= today);
  const current = known.at(-1)?.kg ?? profile.weightKg;
  if ((profile.goal === 'lose' && current <= profile.goalWeightKg) || (profile.goal === 'gain' && current >= profile.goalWeightKg))
    return { status: 'off', why: 'reached' };

  // The same up-to-date profile the Goals tab plans from.
  const live: Profile = { ...profile, weightKg: current, goalWeightKg: profile.goal === 'maintain' ? current : profile.goalWeightKg };
  live.paceKgPerWeek = currentPace(live, today);

  // --- Is there enough to go on? ---
  let from = addDays(today, -WINDOW_DAYS);
  if (profile.startedOn) from = later(from, addDays(profile.startedOn, SETTLE_DAYS));
  // A day far below resting needs is almost always a day that wasn't fully logged.
  const fullDay = Math.max(600, bmr(live) * 0.6);
  const full = i.days.filter((d) => d.date >= from && d.date < today && d.kcal >= fullDay);
  const firstFood = full.reduce<string | null>((a, d) => (a && a < d.date ? a : d.date), null);
  if (firstFood) from = later(from, firstFood);
  let used = known.filter((w) => w.date >= from);
  if (used.length) {
    // Drop typos (e.g. 82 instead of 72): nobody moves 5% from the middle of a month's weigh-ins.
    const mid = median(used.map((w) => w.kg));
    used = used.filter((w) => Math.abs(w.kg - mid) <= mid * 0.05);
  }
  const ready = addDays(used[0]?.date ?? later(from, today), MIN_SPAN_DAYS);
  if (used.length < MIN_WEIGH_INS) return { status: 'collecting', need: 'weigh_ins', count: used.length, of: MIN_WEIGH_INS, ready: later(ready, today) };
  const first = used[0].date;
  const last = used[used.length - 1].date;
  const span = dayNo(last) - dayNo(first);
  if (dayNo(today) - dayNo(last) > 4) return { status: 'collecting', need: 'recent_weigh_in', count: used.length, of: used.length + 1 };
  if (span < MIN_SPAN_DAYS) return { status: 'collecting', need: 'time', count: span, of: MIN_SPAN_DAYS, ready: later(ready, addDays(today, 1)) };
  // Food eaten between the first and last weigh-in is what moved the weight.
  const eaten = full.filter((d) => d.date >= first && d.date < last);
  const needDays = Math.ceil(span * MIN_LOGGED_SHARE);
  if (eaten.length < needDays) return { status: 'collecting', need: 'food', count: eaten.length, of: needDays };

  // --- Give the last change time to show ---
  const waits = [
    i.state && addDays(i.state.date, WAIT_AFTER[i.state.answer]),
    i.goalsChangedOn && addDays(i.goalsChangedOn, WAIT_AFTER.targets),
  ].filter((d): d is string => !!d && d > today);
  if (waits.length) return { status: 'waiting', next: waits.reduce(later) };

  // --- What does the body really burn? ---
  const { slope, error } = fitTrend(used);
  const avgIntake = eaten.reduce((a, d) => a + d.kcal, 0) / eaten.length;
  const burn = avgIntake - slope * KCAL_PER_KG;
  const plan = makePlan(live);
  const formula = plan.maintenance - (live.kcalAdjust ?? 0);
  const delta = dailyDelta(live);
  const n: Numbers = {
    goal: live.goal,
    avgIntake,
    trend: slope * 7,
    wanted: (delta * 7) / KCAL_PER_KG,
    burn,
    assumedBurn: plan.maintenance,
    days: span,
    target: goals.kcal,
  };
  // Too far from any normal body: food is probably missing from the log (or logged twice).
  if (burn < formula * 0.7 || burn > formula * 1.4) return { status: 'log_gaps', ...n };

  const noise = Math.max(SMALL, error * KCAL_PER_KG);
  const gap = slope * KCAL_PER_KG - delta; // above 0: losing slower (or gaining faster) than planned
  const offTarget = Math.max(150, goals.kcal * 0.08);
  // A new number won't help someone who isn't eating the current one yet.
  if (gap > noise && avgIntake > goals.kcal + offTarget) return { status: 'eat_less', ...n };
  if (gap < -noise && avgIntake < goals.kcal - offTarget) return { status: 'eat_more', ...n };

  const floor = KCAL_FLOOR[live.sex];
  const ideal = Math.max(floor, burn + delta);
  const diff = ideal - goals.kcal;
  if (burn + delta < goals.kcal - noise && (goals.kcal <= floor || bmi(current, live.heightCm) < 18.5)) return { status: 'lowest', ...n };
  if (Math.abs(diff) <= SMALL) return { status: 'on_track', ...n };
  if (Math.abs(diff) <= noise) return { status: 'unclear', ...n };

  const step = Math.max(-MAX_CUT, Math.min(MAX_RAISE, diff));
  const to = Math.max(floor, Math.round((goals.kcal + step) / 10) * 10);
  // Remember what was learned as a correction to the formula, so later re-plans keep it.
  const kcalAdjust = Math.round(to <= floor ? burn - formula : to - delta - formula);
  const next: Profile = { ...live, kcalAdjust };
  return {
    status: 'adjust',
    from: goals.kcal,
    to,
    stepped: Math.abs(diff) > Math.abs(step) + SMALL,
    goals: shiftGoals(goals, to, makePlan(next).goals),
    profile: next,
    ...n,
  };
}

// --- Words ---

const kcal = (x: number) => `${(Math.round(x / 10) * 10).toLocaleString('en-US')} kcal`;
const shortDate = (d: string) => fromYmd(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const moved = (kgPerWeek: number, u: Units) =>
  Math.abs(kgPerWeek) < 0.05 ? 'your weight stayed about the same' : `you ${kgPerWeek < 0 ? 'lost' : 'gained'} about ${showPace(Math.abs(kgPerWeek), u)}`;

const planned = (n: Numbers, u: Units) =>
  Math.abs(n.wanted) < 0.01 ? 'Your plan is to stay the same.' : `Your plan is to ${n.wanted < 0 ? 'lose' : 'gain'} ${showPace(Math.abs(n.wanted), u)}.`;

/** Title and message for the check-in card. Null when there's nothing to show. */
export function checkInText(c: CheckIn, u: Units): { title: string; body: string } | null {
  switch (c.status) {
    case 'off':
      return null;
    case 'collecting': {
      const title = 'Learning how your body responds';
      const why = 'The app compares what you eat with your weight, then checks if your calories need a change.';
      if (c.need === 'weigh_ins')
        return { title, body: `${why} Weigh in ${plural(c.of - c.count, 'more time', 'more times')} and keep logging your food. Ready around ${shortDate(c.ready!)}.` };
      if (c.need === 'recent_weigh_in') return { title, body: `${why} Log today's weight to get your check-in.` };
      if (c.need === 'time') return { title, body: `${why} Keep logging food and weight. Ready around ${shortDate(c.ready!)}.` };
      return { title, body: `${why} It needs more days with all your meals logged: ${c.count} of ${c.of} so far.` };
    }
    case 'waiting':
      return { title: 'Calorie check-in', body: `Your next check-in is around ${shortDate(c.next)}. Keep logging your food and weight until then.` };
    case 'log_gaps':
      return {
        title: 'Your log and weight don’t match yet',
        body: `You logged about ${kcal(c.avgIntake)} a day and ${moved(c.trend, u)}. ${
          c.burn < c.assumedBurn ? 'Some food may be missing from your log, like oil, drinks or snacks' : 'Some portions may be logged bigger than they were'
        }, so we won't change your target. Log everything as closely as you can for 2 weeks and we'll check again.`,
      };
    case 'on_track':
      return { title: 'Your calories are right on 👍', body: `You ate about ${kcal(c.avgIntake)} a day and ${moved(c.trend, u)}. ${planned(c, u)} Keep your target at ${kcal(c.target)}.` };
    case 'unclear':
      return {
        title: 'No change needed for now',
        body: `You ate about ${kcal(c.avgIntake)} a day and ${moved(c.trend, u)}. ${planned(c, u)} That's too close to normal ups and downs to call. Weighing in 3 or more mornings a week makes this clearer.`,
      };
    case 'lowest':
      return {
        title: 'Your calories are low enough',
        body: `${cap(moved(c.trend, u))}. ${planned(c, u)} We won't suggest eating less than you do now. A slower pace or a bit more walking is the safer way to keep going.`,
      };
    case 'eat_less':
      return {
        title: 'Aim for your target first',
        body: `You ate about ${kcal(c.avgIntake)} a day, around ${kcal(c.avgIntake - c.target)} over your target, and ${moved(c.trend, u)}. Your target of ${kcal(c.target)} doesn't need to change. Getting closer to it will get you moving.`,
      };
    case 'eat_more':
      return {
        title: 'Eat up to your target',
        body: `You ate about ${kcal(c.avgIntake)} a day, around ${kcal(c.target - c.avgIntake)} under your target, and ${moved(c.trend, u)}. ${planned(c, u)} Eating your full ${kcal(c.target)} will bring you back to your plan.`,
      };
    case 'adjust':
      return {
        title: c.to > c.from ? 'You can eat a bit more' : 'Time for a small change',
        body:
          `In the last ${plural(Math.round(c.days / 7), 'week', 'weeks')} you ate about ${kcal(c.avgIntake)} a day and ${moved(c.trend, u)}. ${planned(c, u)} ` +
          `Your body seems to burn about ${kcal(c.burn)} a day, not the ${kcal(c.assumedBurn)} we estimated.` +
          (c.stepped ? " We'll go in small steps and check again in 2 weeks." : ''),
      };
  }
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
