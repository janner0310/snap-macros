import * as st from '@/lib/stats';
const ok = (c: boolean, m: string) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
ok(st.weekStart('2026-12-19') === '2026-12-14', 'week starts Monday (Sat Dec 19 -> Mon Dec 14)');
ok(st.weekStart('2026-12-14') === '2026-12-14', 'Monday is its own week start');
ok(st.weekStart('2026-12-20') === '2026-12-14', 'Sunday belongs to the week before');
const w = st.periodRange('week', '2026-12-19'); ok(w.days.length === 7 && w.to === '2026-12-20', 'week range is 7 days');
const m = st.periodRange('month', '2026-02-10'); ok(m.from === '2026-02-01' && m.to === '2026-02-28' && m.days.length === 28, 'February 2026 has 28 days');
const y = st.periodRange('year', '2024-06-01'); ok(y.days.length === 366, 'leap year has 366 days');
ok(st.shiftPeriod('month', '2026-01-31', 1) === '2026-02-01', 'next month from Jan 31 lands in Feb');
ok(st.shiftPeriod('year', '2026-12-19', -1) === '2025-01-01', 'previous year');
ok(st.shiftPeriod('week', '2026-12-19', -1) === '2026-12-12', 'previous week');
ok(st.streak(['2026-12-19','2026-12-18','2026-12-17','2026-12-15'], '2026-12-19') === 3, 'streak counts consecutive days to today');
ok(st.streak(['2026-12-18','2026-12-17'], '2026-12-19') === 2, 'streak survives an empty today');
ok(st.streak(['2026-12-16'], '2026-12-19') === 0, 'streak breaks after a missed day');
const goals = { kcal: 2000, protein: 150, carbs: 200, fat: 70 };
const rows = [
  { date: '2026-12-14', kcal: 2000, protein: 150, carbs: 200, fat: 70, n: 3 },
  { date: '2026-12-15', kcal: 2600, protein: 120, carbs: 300, fat: 90, n: 4 },
  { date: '2026-12-30', kcal: 9999, protein: 1, carbs: 1, fat: 1, n: 1 }, // outside the week
];
const s = st.summarize(w, rows, goals, '2026-12-19');
ok(s.loggedDays === 2 && s.elapsedDays === 6, 'counts logged and elapsed days, ignoring future and out-of-range');
ok(s.avg.kcal === 2300 && s.totalKcal === 4600, 'average and total calories');
ok(s.onTarget === 1 && s.proteinHit === 1, 'on-target and protein-goal days');
ok(Math.abs(s.split.protein + s.split.carbs + s.split.fat - 1) < 1e-9, 'macro split adds up to 100%');
ok(s.bars.length === 7 && s.bars[6].isFuture && s.bars[1].value === 2600, 'one bar per day, future days marked');
ok(s.best?.date === '2026-12-14', 'best protein day');
const ys = st.summarize(st.periodRange('year', '2026-12-19'), rows, goals, '2026-12-19');
ok(ys.bars.length === 12 && ys.bars[11].value === (2000 + 2600 + 9999) / 3, 'year view: 12 monthly bars of avg per logged day');
const e = st.summarize(w, [], goals, '2026-12-19');
ok(e.loggedDays === 0 && e.avg.kcal === 0 && e.best === null && e.split.protein === 0, 'empty period is all zeros, no crash');
