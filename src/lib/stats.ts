// Pure helpers for the Progress screen and the Today header: periods, streaks and
// summaries. No I/O, so it's easy to test.
import { addDays, fromYmd, ymd } from '@/lib/dates';

export type Period = 'week' | 'month' | 'year';

export type DayRow = { date: string; kcal: number; protein: number; carbs: number; fat: number; n: number };
export type GoalsLike = { kcal: number; protein: number; carbs: number; fat: number };

const z = (n: number) => String(n).padStart(2, '0');

/** Monday of the week that contains the date. */
export const weekStart = (d: string) => {
  const day = (fromYmd(d).getDay() + 6) % 7; // Mon = 0
  return addDays(d, -day);
};

export type Range = { period: Period; from: string; to: string; label: string; days: string[] };

/** The week, month or year containing `anchor` (YYYY-MM-DD). */
export function periodRange(period: Period, anchor: string): Range {
  const a = fromYmd(anchor);
  let from: string;
  let to: string;
  let label: string;
  if (period === 'week') {
    from = weekStart(anchor);
    to = addDays(from, 6);
    const f = fromYmd(from);
    const t = fromYmd(to);
    const sameMonth = f.getMonth() === t.getMonth();
    const fm = f.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const tm = t.toLocaleDateString(undefined, sameMonth ? { day: 'numeric' } : { month: 'short', day: 'numeric' });
    label = `${fm} – ${tm}`;
    if (t.getFullYear() !== new Date().getFullYear()) label += `, ${t.getFullYear()}`;
  } else if (period === 'month') {
    from = `${a.getFullYear()}-${z(a.getMonth() + 1)}-01`;
    to = ymd(new Date(a.getFullYear(), a.getMonth() + 1, 0));
    label = a.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  } else {
    from = `${a.getFullYear()}-01-01`;
    to = `${a.getFullYear()}-12-31`;
    label = String(a.getFullYear());
  }
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  return { period, from, to, label, days };
}

/** Move a period forward or back by one step, keeping the anchor sensible. */
export function shiftPeriod(period: Period, anchor: string, step: number) {
  const a = fromYmd(anchor);
  if (period === 'week') return addDays(anchor, 7 * step);
  if (period === 'month') return ymd(new Date(a.getFullYear(), a.getMonth() + step, 1));
  return ymd(new Date(a.getFullYear() + step, 0, 1));
}

/** Days in a row with something logged, ending today (or yesterday, if today is still empty). */
export function streak(loggedDates: Iterable<string>, today: string) {
  const set = new Set(loggedDates);
  let d = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export type Bar = { key: string; label: string; value: number; logged: boolean; isFuture: boolean };

export type Summary = {
  loggedDays: number;
  /** Days in the period so far (future days don't count). */
  elapsedDays: number;
  totalKcal: number;
  avg: { kcal: number; protein: number; carbs: number; fat: number };
  /** Logged days within ±10% of the calorie goal. */
  onTarget: number;
  /** Logged days that reached the protein goal. */
  proteinHit: number;
  /** Share of calories from each macro (0..1), from 4/4/9 kcal per gram. */
  split: { protein: number; carbs: number; fat: number };
  bars: Bar[];
  best: { date: string; protein: number } | null;
};

const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleDateString(undefined, { month: 'narrow' }));

export function summarize(range: Range, rows: DayRow[], goals: GoalsLike, today: string): Summary {
  const byDate = new Map(rows.filter((r) => r.date >= range.from && r.date <= range.to && r.n > 0).map((r) => [r.date, r]));
  const logged = [...byDate.values()];
  const sum = (k: 'kcal' | 'protein' | 'carbs' | 'fat') => logged.reduce((a, r) => a + r[k], 0);
  const n = logged.length;
  const avg = {
    kcal: n ? sum('kcal') / n : 0,
    protein: n ? sum('protein') / n : 0,
    carbs: n ? sum('carbs') / n : 0,
    fat: n ? sum('fat') / n : 0,
  };
  const macroKcal = avg.protein * 4 + avg.carbs * 4 + avg.fat * 9;
  const split = macroKcal
    ? { protein: (avg.protein * 4) / macroKcal, carbs: (avg.carbs * 4) / macroKcal, fat: (avg.fat * 9) / macroKcal }
    : { protein: 0, carbs: 0, fat: 0 };

  let bars: Bar[];
  if (range.period === 'year') {
    const year = range.from.slice(0, 4);
    bars = MONTHS.map((label, i) => {
      const key = `${year}-${z(i + 1)}`;
      const inMonth = logged.filter((r) => r.date.startsWith(key));
      const value = inMonth.length ? inMonth.reduce((a, r) => a + r.kcal, 0) / inMonth.length : 0;
      return { key, label, value, logged: inMonth.length > 0, isFuture: `${key}-01` > today };
    });
  } else {
    bars = range.days.map((d) => {
      const r = byDate.get(d);
      const dt = fromYmd(d);
      const label =
        range.period === 'week'
          ? dt.toLocaleDateString(undefined, { weekday: 'narrow' })
          : dt.getDate() === 1 || dt.getDate() % 5 === 0
            ? String(dt.getDate())
            : '';
      return { key: d, label, value: r?.kcal ?? 0, logged: !!r, isFuture: d > today };
    });
  }

  const best = logged.reduce<{ date: string; protein: number } | null>(
    (b, r) => (!b || r.protein > b.protein ? { date: r.date, protein: r.protein } : b),
    null,
  );

  return {
    loggedDays: n,
    elapsedDays: range.days.filter((d) => d <= today).length,
    totalKcal: sum('kcal'),
    avg,
    onTarget: goals.kcal > 0 ? logged.filter((r) => Math.abs(r.kcal - goals.kcal) <= goals.kcal * 0.1).length : 0,
    proteinHit: goals.protein > 0 ? logged.filter((r) => r.protein >= goals.protein).length : 0,
    split,
    bars,
    best,
  };
}

export const greeting = (d = new Date()) => {
  const h = d.getHours();
  return h < 5 ? 'Late night fuel' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};
