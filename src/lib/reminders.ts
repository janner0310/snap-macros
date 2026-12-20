// Reminders: what to remind and when, as plain data. Pure, so it's easy to test.
// The app schedules one-off reminders for the next 7 days and rebuilds them whenever
// it opens or something is logged, so today's reminder can be skipped once that meal
// is logged, the water goal is reached or the supplements are ticked off.
// After those 7 days come a few "come back" nudges (days 7, 10, 14, 21, 30): they only
// ever fire if the app isn't opened, since opening it plans everything again.
import { addDays, fromYmd } from '@/lib/dates';
import type { Units } from '@/lib/units';
import { showWater } from '@/lib/water';

export type Time = { h: number; m: number };
export type ReminderKind = 'breakfast' | 'lunch' | 'dinner' | 'water' | 'supplements' | 'weighIn';

export type ReminderPrefs = {
  on: Record<ReminderKind, boolean>;
  breakfast: Time;
  lunch: Time;
  dinner: Time;
  supplements: Time;
  weighIn: Time;
  /** 0 = Sunday … 6 = Saturday. */
  weighInDay: number;
  water: Time[];
};

export const KINDS: ReminderKind[] = ['breakfast', 'lunch', 'dinner', 'water', 'supplements', 'weighIn'];

export const DEFAULT_REMINDERS: ReminderPrefs = {
  on: { breakfast: false, lunch: false, dinner: false, water: false, supplements: false, weighIn: false },
  breakfast: { h: 8, m: 0 },
  lunch: { h: 12, m: 30 },
  dinner: { h: 19, m: 0 },
  supplements: { h: 8, m: 30 },
  weighIn: { h: 7, m: 0 },
  weighInDay: 1,
  water: [
    { h: 10, m: 0 },
    { h: 14, m: 0 },
    { h: 17, m: 0 },
  ],
};

export const MAX_WATER_TIMES = 5;
export const DAYS_AHEAD = 7;

const cleanTime = (raw: unknown, fallback: Time): Time => {
  const r = raw as Partial<Time> | null;
  const h = typeof r?.h === 'number' && Number.isInteger(r.h) && r.h >= 0 && r.h <= 23 ? r.h : null;
  const m = typeof r?.m === 'number' && Number.isInteger(r.m) && r.m >= 0 && r.m <= 59 ? r.m : null;
  return h != null && m != null ? { h, m } : fallback;
};

export function cleanReminders(raw: unknown): ReminderPrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const on = { ...DEFAULT_REMINDERS.on };
  const rawOn = (r.on && typeof r.on === 'object' ? r.on : {}) as Record<string, unknown>;
  for (const k of KINDS) on[k] = rawOn[k] === true;
  const water = Array.isArray(r.water) ? r.water.slice(0, MAX_WATER_TIMES).map((t) => cleanTime(t, { h: -1, m: -1 })).filter((t) => t.h >= 0) : DEFAULT_REMINDERS.water;
  const day = typeof r.weighInDay === 'number' && Number.isInteger(r.weighInDay) && r.weighInDay >= 0 && r.weighInDay <= 6 ? r.weighInDay : DEFAULT_REMINDERS.weighInDay;
  return {
    on,
    breakfast: cleanTime(r.breakfast, DEFAULT_REMINDERS.breakfast),
    lunch: cleanTime(r.lunch, DEFAULT_REMINDERS.lunch),
    dinner: cleanTime(r.dinner, DEFAULT_REMINDERS.dinner),
    supplements: cleanTime(r.supplements, DEFAULT_REMINDERS.supplements),
    weighIn: cleanTime(r.weighIn, DEFAULT_REMINDERS.weighIn),
    weighInDay: day,
    water: water.length ? sortTimes(water) : DEFAULT_REMINDERS.water,
  };
}

export const anyOn = (p: ReminderPrefs) => KINDS.some((k) => p.on[k]);

const mins = (t: Time) => t.h * 60 + t.m;
export const sortTimes = (ts: Time[]) => [...ts].sort((a, b) => mins(a) - mins(b));

/** Move a time by some minutes, wrapping around midnight. */
export function shiftTime(t: Time, by: number): Time {
  const x = (((mins(t) + by) % 1440) + 1440) % 1440;
  return { h: Math.floor(x / 60), m: x % 60 };
}

/** "8:00 AM" */
export function showTime(t: Time) {
  const h12 = t.h % 12 || 12;
  return `${h12}:${String(t.m).padStart(2, '0')} ${t.h < 12 ? 'AM' : 'PM'}`;
}

/** Today, as far as reminders care. */
export type DayState = {
  date: string;
  /** Meals with food logged today. */
  meals: string[];
  waterMl: number;
  waterGoalMl: number;
  supplements: number;
  supplementsTaken: number;
  weighedIn: boolean;
};

export type ReminderContext = {
  now: number;
  today: DayState;
  name: string;
  streak: number;
  units: Units;
  /** First supplement names, for the reminder text. */
  supplementNames: string[];
};

export type Planned = { id: string; kind: ReminderKind | 'comeback'; at: number; title: string; body: string; url: string };

/** Days from today for the nudges sent only when the app hasn't been opened since. */
export const COMEBACK_DAYS = [7, 10, 14, 21, 30];

function comebackText(i: number, name: string): { title: string; body: string } {
  const hi = name ? `, ${name}` : '';
  return pick(
    [
      { title: `Still with us${hi}? 💪`, body: 'Your goals are waiting. Log one meal today to get back on track.' },
      { title: 'Quick check-in 🍽️', body: 'No pressure: snapping just one meal today keeps your progress going.' },
      { title: `We miss you${hi} 👋`, body: 'A fresh start takes a few seconds. Open Snap Macros and log your next meal.' },
      { title: 'Back at it? 🔁', body: 'Every logged day counts. Pick up where you left off.' },
      { title: `Your plan is still here${hi} 📋`, body: 'Log today and see how much protein you need.' },
    ],
    i,
  );
}

const pick = <T,>(list: T[], i: number) => list[((i % list.length) + list.length) % list.length];

function text(kind: ReminderKind, day: number, ctx: ReminderContext, water?: { i: number; of: number }): { title: string; body: string } {
  const hi = ctx.name ? `, ${ctx.name}` : '';
  const streakLine = ctx.streak >= 2 && day <= 1 ? ` Keep your ${ctx.streak}-day streak going 🔥` : '';
  switch (kind) {
    case 'breakfast':
      return pick(
        [
          { title: `Good morning${hi}! 🍳`, body: 'Log breakfast to start the day strong.' },
          { title: `Breakfast time${hi} ☀️`, body: 'What fueled your morning? Snap it in a few seconds.' },
          { title: 'Rise and log 🍳', body: 'A logged breakfast makes the rest of the day easier to plan.' },
        ],
        day,
      );
    case 'lunch':
      return pick(
        [
          { title: 'Lunch time 🍛', body: `Snap your meal, it only takes a few seconds.${streakLine}` },
          { title: `Kain na${hi}! 🍛`, body: `Don't forget to log your lunch.${streakLine}` },
          { title: 'Midday check-in 🥗', body: `Log lunch and see how much protein is left for today.${streakLine}` },
        ],
        day,
      );
    case 'dinner':
      return pick(
        [
          { title: 'Dinner check-in 🍽️', body: `Log dinner and see how your day adds up.${streakLine}` },
          { title: `How was dinner${hi}? 🍲`, body: `Add it now so tomorrow's plan stays on point.${streakLine}` },
          { title: 'Close the day strong 🌙', body: `One more log and today is complete.${streakLine}` },
        ],
        day,
      );
    case 'water': {
      const progress =
        day === 0 && ctx.today.waterMl > 0 ? ` You're at ${showWater(ctx.today.waterMl, ctx.units)} of ${showWater(ctx.today.waterGoalMl, ctx.units)}.` : '';
      return pick(
        [
          { title: 'Water break 💧', body: `A glass now keeps you on track.${progress}` },
          { title: 'Time to hydrate 💧', body: `Your muscles work better when you drink enough.${progress}` },
          { title: 'Sip, sip 💧', body: `Grab a glass of water and tap + on Today.${progress}` },
        ],
        day + (water?.i ?? 0),
      );
    }
    case 'supplements': {
      const names = ctx.supplementNames.slice(0, 2).join(' and ');
      return { title: 'Supplement time 💊', body: names ? `Take your ${names}, then tick them off on Today.` : 'Tick off your supplements on Today.' };
    }
    case 'weighIn':
      return { title: `Weigh-in day${hi} ⚖️`, body: 'Step on the scale before breakfast for the truest number.' };
  }
}

const URL: Record<ReminderKind, (slot?: string) => string> = {
  breakfast: () => '/add?slot=breakfast',
  lunch: () => '/add?slot=lunch',
  dinner: () => '/add?slot=dinner',
  water: () => '/',
  supplements: () => '/',
  weighIn: () => '/goals',
};

/** Every reminder to schedule for the next `days` days, soonest first. */
export function planReminders(p: ReminderPrefs, ctx: ReminderContext, days = DAYS_AHEAD): Planned[] {
  const out: Planned[] = [];
  const t = ctx.today;
  for (let d = 0; d < days; d++) {
    const date = addDays(t.date, d);
    const base = fromYmd(date);
    const at = (time: Time) => new Date(base.getFullYear(), base.getMonth(), base.getDate(), time.h, time.m).getTime();
    const push = (kind: ReminderKind, time: Time, suffix = '', water?: { i: number; of: number }) => {
      const when = at(time);
      if (when <= ctx.now + 30_000) return; // already past (or about to be)
      out.push({ id: `sm-${kind}${suffix}-${date}`, kind, at: when, url: URL[kind](), ...text(kind, d, ctx, water) });
    };
    const isToday = d === 0;
    for (const meal of ['breakfast', 'lunch', 'dinner'] as const) {
      if (!p.on[meal] || (isToday && t.meals.includes(meal))) continue;
      push(meal, p[meal]);
    }
    if (p.on.water && !(isToday && t.waterMl >= t.waterGoalMl)) p.water.forEach((time, i) => push('water', time, `${i}`, { i, of: p.water.length }));
    if (p.on.supplements && t.supplements > 0 && !(isToday && t.supplementsTaken >= t.supplements)) push('supplements', p.supplements);
    if (p.on.weighIn && base.getDay() === p.weighInDay && !(isToday && t.weighedIn)) push('weighIn', p.weighIn);
  }
  // Nudges for when the app goes unopened, at the person's lunch time.
  const comeback: Planned[] = [];
  if (anyOn(p)) {
    COMEBACK_DAYS.forEach((d, i) => {
      const date = addDays(t.date, d);
      const base = fromYmd(date);
      const when = new Date(base.getFullYear(), base.getMonth(), base.getDate(), p.lunch.h, p.lunch.m).getTime();
      if (when > ctx.now + 30_000) comeback.push({ id: `sm-comeback-${date}`, kind: 'comeback', at: when, url: '/', ...comebackText(i, ctx.name) });
    });
  }
  // iOS keeps at most 64 scheduled; leave room for the nudges.
  return [...out.sort((a, b) => a.at - b.at).slice(0, 60 - comeback.length), ...comeback].sort((a, b) => a.at - b.at);
}
