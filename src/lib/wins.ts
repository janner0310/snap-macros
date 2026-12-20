// Wins: milestones for logging, body progress and habits, personal bests, and the
// weekly recap. Pure functions over what the app already stores (food days, daily
// totals, weigh-ins, the plan), so it's easy to test.
import { addDays, fromYmd } from '@/lib/dates';
import type { Profile, WeighIn } from '@/lib/plan';
import { weekStart, type DayRow, type GoalsLike } from '@/lib/stats';
import { KG_PER_LB, showWeight, weightUnit, type Units } from '@/lib/units';

export type WinGroup = 'logging' | 'body' | 'habits';

export type WinData = {
  today: string;
  /** Days with food logged (any order). */
  logged: string[];
  /** Daily totals for logged days. */
  days: DayRow[];
  goals: GoalsLike;
  /** Oldest first. */
  weighIns: WeighIn[];
  profile: Profile | null;
  units: Units;
  /** Days the water goal was reached (any order). */
  waterDays?: string[];
};

export type Win = {
  id: string;
  group: WinGroup;
  emoji: string;
  title: string;
  /** Shown when it's earned, e.g. on the celebration card. */
  body: string;
  /** What's left, for wins not earned yet. */
  hint: string;
  earned: boolean;
  have: number;
  need: number;
  /** The day it was earned. */
  on?: string;
  /** Bigger wins win the spotlight when several arrive at once. */
  rank: number;
};

/** What's been celebrated: win id -> day earned. Lives in the synced settings table. */
export type WinsState = { earned: Record<string, string>; recap?: string };

type Check = { have: number; need: number; on?: string };

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/** The day a sorted list of dates first reaches `need` items. */
function countReach(asc: string[], need: number): Check {
  return { have: Math.min(asc.length, need), need, on: asc.length >= need ? asc[need - 1] : undefined };
}

/** The day a run of consecutive dates first reaches `need`. */
function runReach(asc: string[], need: number): Check & { best: number } {
  let run = 0;
  let best = 0;
  let prev = '';
  let on: string | undefined;
  for (const d of asc) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    prev = d;
    best = Math.max(best, run);
    if (!on && run >= need) on = d;
  }
  return { have: Math.min(best, need), need, on, best };
}

/** Days in a row ending today, or yesterday while today is still empty. */
function currentRun(set: Set<string>, today: string) {
  let d = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

const uniqAsc = (xs: string[]) => [...new Set(xs)].sort();

/** Days that reached the protein goal, oldest first. */
const proteinDays = (d: WinData) => (d.goals.protein > 0 ? d.days.filter((r) => r.n > 0 && r.protein >= d.goals.protein).map((r) => r.date).sort() : []);
/** Days within 10% of the calorie goal, oldest first. */
const targetDays = (d: WinData) =>
  d.goals.kcal > 0 ? d.days.filter((r) => r.n > 0 && Math.abs(r.kcal - d.goals.kcal) <= d.goals.kcal * 0.1).map((r) => r.date).sort() : [];

/** The first week (Mon–Sun) with `need` on-target days, and the most in any week. */
function weekReach(asc: string[], need: number): Check & { best: number } {
  const per = new Map<string, number>();
  let on: string | undefined;
  let best = 0;
  for (const d of asc) {
    const w = weekStart(d);
    const n = (per.get(w) ?? 0) + 1;
    per.set(w, n);
    best = Math.max(best, n);
    if (!on && n >= need) on = d;
  }
  return { have: Math.min(best, need), need, on, best };
}

/** Where the weight goal started and how far it is. Null without a lose or gain goal. */
export function bodyGoal(d: WinData) {
  const p = d.profile;
  if (!p || p.goal === 'maintain') return null;
  const start = d.weighIns[0]?.kg ?? p.weightKg;
  const dir = p.goal === 'lose' ? -1 : 1;
  const total = (p.goalWeightKg - start) * dir;
  if (!(total > 0.1)) return null;
  const current = d.weighIns.at(-1)?.kg ?? start;
  /** Share of the way (0..1+) at a weight. */
  const progress = (kg: number) => ((kg - start) * dir) / total;
  return { dir, start, goal: p.goalWeightKg, current, total, progress, lose: p.goal === 'lose' };
}

export function computeWins(d: WinData, state?: WinsState | null): Win[] {
  const out: Win[] = [];
  const add = (w: Omit<Win, 'earned' | 'have' | 'need' | 'on' | 'hint'>, c: Check, hint: (left: number) => string) => {
    const stored = state?.earned[w.id];
    const earned = !!stored || c.on != null;
    out.push({ ...w, have: earned ? c.need : c.have, need: c.need, earned, on: stored ?? c.on, hint: earned ? '' : hint(c.need - c.have) });
  };

  // Logging
  const logged = uniqAsc(d.logged);
  const set = new Set(logged);
  const now = currentRun(set, d.today);
  add({ id: 'first_log', group: 'logging', emoji: '🍽️', title: 'First meal logged', body: 'Every journey starts with one entry. You made it.', rank: 1 }, countReach(logged, 1), () => 'Log your first meal');
  const DAYS: [number, string, string, number][] = [
    [7, '📅', 'A full week of food logged. Great start!', 3],
    [30, '🗓️', '30 days logged. This is becoming a real habit.', 6],
    [100, '💯', '100 days logged. That takes real commitment.', 9],
    [365, '🏅', 'A whole year of days logged. Incredible.', 12],
  ];
  for (const [n, emoji, body, rank] of DAYS)
    add({ id: `days_${n}`, group: 'logging', emoji, title: `${n} days logged`, body, rank }, countReach(logged, n), (l) => `${plural(l, 'more day')} to go`);
  const STREAKS: [number, string, string, number][] = [
    [3, '🔥', 'Three days in a row. The streak has started!', 2],
    [7, '🔥', 'A full week without missing a day.', 5],
    [30, '⚡', 'A 30-day streak. Unstoppable.', 8],
    [100, '🏆', 'A 100-day streak. Legendary.', 11],
  ];
  for (const [n, emoji, body, rank] of STREAKS) {
    const c = runReach(logged, n);
    add({ id: `streak_${n}`, group: 'logging', emoji, title: `${n}-day streak`, body, rank }, { ...c, have: Math.min(now, n) }, () =>
      now > 0 ? `${plural(n - now, 'more day')} in a row` : `Log ${plural(n, 'day')} in a row`,
    );
  }

  // Body
  const g = bodyGoal(d);
  if (g) {
    const verb = g.lose ? 'down' : 'up';
    const firstKg = d.units === 'imperial' ? 2 * KG_PER_LB : 1;
    const firstLabel = d.units === 'imperial' ? 'First 2 lb' : 'First kilo';
    const reached = (share: number): Check => {
      const hit = d.weighIns.find((w) => g.progress(w.kg) >= share - 1e-9);
      const pct = Math.max(0, Math.round(g.progress(g.current) * 100));
      return { have: Math.min(pct, Math.round(share * 100)), need: Math.round(share * 100), on: hit?.date };
    };
    const left = (share: number) => {
      const kg = Math.max(0, (g.start + g.dir * g.total * share - g.current) * g.dir);
      return kg > 0 ? `${showWeight(kg, d.units)} more to go` : 'Log a weigh-in to unlock';
    };
    if (g.total > firstKg) {
      const hit = d.weighIns.find((w) => (w.kg - g.start) * g.dir >= firstKg - 1e-9);
      const moved = Math.max(0, (g.current - g.start) * g.dir);
      const u = (kg: number) => Math.round((d.units === 'imperial' ? kg / KG_PER_LB : kg) * 10) / 10;
      add(
        { id: 'body_first', group: 'body', emoji: '⚖️', title: `${firstLabel} ${verb}`, body: `${firstLabel} ${verb}! The scale is moving your way.`, rank: 4 },
        { have: Math.min(u(moved), u(firstKg)), need: u(firstKg), on: hit?.date },
        () => `${Math.max(0, Math.round((u(firstKg) - u(moved)) * 10) / 10)} ${weightUnit(d.units)} more to go`,
      );
    }
    add({ id: 'body_25', group: 'body', emoji: '🌱', title: 'A quarter of the way', body: 'A quarter of the way to your goal weight. Keep going!', rank: 7 }, reached(0.25), () => left(0.25));
    add({ id: 'body_50', group: 'body', emoji: '⛰️', title: 'Halfway there', body: 'Halfway to your goal weight. The hardest part is behind you.', rank: 10 }, reached(0.5), () => left(0.5));
    add({ id: 'body_75', group: 'body', emoji: '🚀', title: 'Three quarters done', body: 'Three quarters of the way. The finish line is close.', rank: 13 }, reached(0.75), () => left(0.75));
    add(
      { id: 'body_goal', group: 'body', emoji: '🏆', title: 'Goal weight reached', body: `You reached ${showWeight(g.goal, d.units)}. You did this!`, rank: 20 },
      reached(1),
      () => left(1),
    );
  }
  add({ id: 'weigh_4', group: 'body', emoji: '📏', title: 'Checked in 4 times', body: 'Four weigh-ins. Tracking your weight keeps you honest.', rank: 2 }, countReach(d.weighIns.map((w) => w.date), 4), (l) =>
    `${plural(l, 'more weigh-in')}`,
  );
  add({ id: 'weigh_12', group: 'body', emoji: '📈', title: '12 weigh-ins', body: 'Twelve weigh-ins. Now your trend line tells the real story.', rank: 5 }, countReach(d.weighIns.map((w) => w.date), 12), (l) =>
    `${plural(l, 'more weigh-in')}`,
  );

  // Habits
  const pDays = proteinDays(d);
  add({ id: 'protein_1', group: 'habits', emoji: '💪', title: 'Protein goal hit', body: 'You hit your protein goal. Your muscles say thanks.', rank: 2 }, countReach(pDays, 1), () => 'Reach your protein goal once');
  const pRun = runReach(pDays, 5);
  const pNow = currentRun(new Set(pDays), d.today);
  add(
    { id: 'protein_row5', group: 'habits', emoji: '🥩', title: 'Protein 5 days in a row', body: 'Five days in a row on protein. That builds real results.', rank: 6 },
    { ...pRun, have: Math.min(pNow, 5) },
    () => (pNow > 0 ? `${plural(5 - pNow, 'more day')} in a row` : 'Hit protein 5 days in a row'),
  );
  add({ id: 'protein_30', group: 'habits', emoji: '🏋️', title: 'Protein goal hit 30 times', body: '30 days on protein. Consistency like this shows.', rank: 8 }, countReach(pDays, 30), (l) =>
    `${plural(l, 'more day')} to go`,
  );
  const tDays = targetDays(d);
  add(
    { id: 'target_week', group: 'habits', emoji: '🎯', title: '5 on-target days in a week', body: 'Five days on your calorie target in one week. Bullseye!', rank: 7 },
    weekReach(tDays, 5),
    (l) => `${plural(l, 'more on-target day')} in one week`,
  );
  add({ id: 'target_30', group: 'habits', emoji: '🧭', title: '30 days on calorie target', body: '30 days within your calorie target. You know your numbers.', rank: 9 }, countReach(tDays, 30), (l) =>
    `${plural(l, 'more day')} to go`,
  );
  const wDays = uniqAsc(d.waterDays ?? []);
  const wNow = currentRun(new Set(wDays), d.today);
  add({ id: 'water_1', group: 'habits', emoji: '💧', title: 'Water goal hit', body: 'You reached your water goal. Hydration helps every workout.', rank: 2 }, countReach(wDays, 1), () => 'Reach your water goal once');
  add(
    { id: 'water_7', group: 'habits', emoji: '🌊', title: 'Water goal 7 days in a row', body: 'A full week of hitting your water goal. Well hydrated!', rank: 6 },
    { ...runReach(wDays, 7), have: Math.min(wNow, 7) },
    () => (wNow > 0 ? `${plural(7 - wNow, 'more day')} in a row` : 'Hit your water goal 7 days in a row'),
  );
  return out;
}

/** Wins earned but not celebrated yet, biggest first. */
export const newWins = (wins: Win[], state: WinsState | null) => wins.filter((w) => w.earned && !state?.earned[w.id]).sort((a, b) => b.rank - a.rank);

/** Remember every earned win (with its day) so it's celebrated once and stays earned. */
export function rememberWins(wins: Win[], state: WinsState | null, today: string): WinsState {
  const earned = { ...(state?.earned ?? {}) };
  for (const w of wins) if (w.earned && !earned[w.id]) earned[w.id] = w.on ?? today;
  return { ...state, earned };
}

export function cleanWinsState(raw: unknown): WinsState | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as { earned?: unknown; recap?: unknown };
  const earned: Record<string, string> = {};
  if (r.earned && typeof r.earned === 'object')
    for (const [k, v] of Object.entries(r.earned)) if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && k.length < 40) earned[k] = v;
  const recap = typeof r.recap === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.recap) ? r.recap : undefined;
  return recap ? { earned, recap } : { earned };
}

/** The next win to aim for: the unearned one closest to done. */
export function nextWin(wins: Win[]) {
  return wins.filter((w) => !w.earned).sort((a, b) => b.have / b.need - a.have / a.need || a.rank - b.rank)[0] ?? null;
}

export type Bests = {
  longestStreak: number;
  loggedDays: number;
  bestProtein: { g: number; date: string } | null;
  bestTargetWeek: number;
  /** Weight change since the first weigh-in (kg, + is up). */
  change: { kg: number; since: string } | null;
};

export function personalBests(d: WinData): Bests {
  const logged = uniqAsc(d.logged);
  const best = d.days.filter((r) => r.n > 0).reduce<{ g: number; date: string } | null>((b, r) => (!b || r.protein > b.g ? { g: r.protein, date: r.date } : b), null);
  const w = d.weighIns;
  return {
    longestStreak: runReach(logged, Infinity).best,
    loggedDays: logged.length,
    bestProtein: best && best.g > 0 ? best : null,
    bestTargetWeek: weekReach(targetDays(d), Infinity).best,
    change: w.length >= 2 ? { kg: w[w.length - 1].kg - w[0].kg, since: w[0].date } : null,
  };
}

export type Recap = {
  /** Monday of the week being recapped. */
  week: string;
  to: string;
  logged: number;
  proteinHit: number;
  onTarget: number;
  /** Weight change over the week (kg), when there are weigh-ins to compare. */
  weight: number | null;
  cheer: string;
};

/** Last week (Mon–Sun) in numbers. Null when nothing was logged then. */
export function weeklyRecap(d: WinData): Recap | null {
  const week = addDays(weekStart(d.today), -7);
  const to = addDays(week, 6);
  const inWeek = (x: string) => x >= week && x <= to;
  const logged = uniqAsc(d.logged).filter(inWeek).length;
  if (!logged) return null;
  const lastIn = [...d.weighIns].reverse().find((w) => inWeek(w.date));
  const before = [...d.weighIns].reverse().find((w) => w.date < week);
  const cheer = logged >= 6 ? 'Solid week!' : logged >= 4 ? 'Good week. Keep it going!' : 'Every logged day counts.';
  return {
    week,
    to,
    logged,
    proteinHit: proteinDays(d).filter(inWeek).length,
    onTarget: targetDays(d).filter(inWeek).length,
    weight: lastIn && before ? lastIn.kg - before.kg : null,
    cheer,
  };
}

/** A warm, personal line: "Proud of you, Ana. One step closer to feeling healthier." */
export function proudLine(name: string, why: string | null) {
  const who = name ? `Proud of you, ${name}.` : 'Proud of you.';
  return why ? `${who} One step closer to ${why}.` : `${who} Keep showing up.`;
}

/** "Dec 14 – 20" */
export function weekLabel(from: string, to: string) {
  const f = fromYmd(from);
  const t = fromYmd(to);
  const fm = f.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const tm = t.toLocaleDateString(undefined, f.getMonth() === t.getMonth() ? { day: 'numeric' } : { month: 'short', day: 'numeric' });
  return `${fm} – ${tm}`;
}
