// Wins: milestones, celebrate-once state, personal bests and the weekly recap.
import { addDays } from '@/lib/dates';
import type { Profile } from '@/lib/plan';
import type { DayRow } from '@/lib/stats';
import { cleanWinsState, computeWins, newWins, nextWin, personalBests, proudLine, rememberWins, weeklyRecap, type WinData } from '@/lib/wins';

let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

const today = '2026-12-20'; // a Sunday
const goals = { kcal: 2000, protein: 150, carbs: 200, fat: 60 };
const back = (n: number) => Array.from({ length: n }, (_, i) => addDays(today, -i));
const row = (date: string, kcal = 2000, protein = 160): DayRow => ({ date, kcal, protein, carbs: 200, fat: 60, n: 2 });
const base = (over: Partial<WinData> = {}): WinData => ({ today, logged: [], days: [], goals, weighIns: [], profile: null, units: 'metric', ...over });
const win = (d: WinData, id: string, st?: Parameters<typeof computeWins>[1]) => computeWins(d, st).find((w) => w.id === id)!;
const lose: Profile = { sex: 'female', age: 30, heightCm: 160, weightKg: 70, activity: 'light', goal: 'lose', goalWeightKg: 62, paceKgPerWeek: 0.5 };

// Nothing yet
const empty = computeWins(base());
ok(empty.every((w) => !w.earned), 'nothing earned on a fresh install');
ok(!empty.some((w) => w.id.startsWith('body_')), 'no body milestones without a goal');
ok(win(base(), 'first_log').hint === 'Log your first meal', 'first hint');
ok(nextWin(empty)?.id != null, 'there is always a next win');

// Logging
const days10 = back(10);
const d10 = base({ logged: days10, days: days10.map((d) => row(d)) });
ok(win(d10, 'first_log').earned && win(d10, 'first_log').on === addDays(today, -9), 'first log dated');
ok(win(d10, 'days_7').earned && win(d10, 'days_7').on === addDays(today, -3), '7 days dated on the 7th day');
ok(!win(d10, 'days_30').earned && win(d10, 'days_30').hint === '20 more days to go', '30 days hint');
ok(win(d10, 'streak_7').earned && !win(d10, 'streak_30').earned, 'streaks');
ok(win(d10, 'streak_30').hint === '20 more days in a row', 'streak hint uses current run');
const gap = base({ logged: [...back(5), ...back(20).slice(8)] }); // 5 now, older run of 12
ok(win(gap, 'streak_7').earned, 'older 12-day run earns 7');
ok(win(gap, 'streak_30').have === 5, 'progress shows current run');
const yesterdayOnly = base({ logged: back(4).slice(1) }); // today empty
ok(win(yesterdayOnly, 'streak_3').earned && win(yesterdayOnly, 'streak_7').have === 3, 'run counts through yesterday');

// Habits
const mixed = base({ logged: days10, days: days10.map((d, i) => row(d, i % 2 ? 2600 : 2000, i < 6 ? 160 : 90)) });
ok(win(mixed, 'protein_1').earned && win(mixed, 'protein_row5').earned, 'protein 5 in a row');
ok(!win(mixed, 'protein_30').earned && win(mixed, 'protein_30').have === 6, 'protein count');
const tw = win(mixed, 'target_week');
ok(!tw.earned, 'alternating days never get 5 in one week');
const weekGood = base({ logged: back(7), days: back(7).map((d) => row(d, 2100)) });
ok(win(weekGood, 'target_week').earned, '7 on target in one week');
ok(!win(base({ logged: back(3), days: back(3).map((d) => row(d, 2000, 100)) }), 'protein_1').earned, 'protein below goal');
ok(!win(base({ goals: { ...goals, protein: 0 }, logged: back(3), days: back(3).map((d) => row(d)) }), 'protein_1').earned, 'no protein goal, no win');

// Body (lose 70 -> 62, 8 kg)
const wi = (pairs: [number, number][]) => pairs.map(([ago, kg]) => ({ date: addDays(today, -ago), kg }));
const b1 = base({ profile: lose, weighIns: wi([[30, 70], [20, 69.2], [10, 67.9], [1, 68.5]]) });
ok(win(b1, 'body_first').earned && win(b1, 'body_first').on === addDays(today, -10), 'first kilo when 1 kg down');
ok(win(b1, 'body_25').earned && win(b1, 'body_25').on === addDays(today, -10), '25% (2 kg) reached at 67.9');
ok(!win(b1, 'body_50').earned && win(b1, 'body_50').hint === '2.5 kg more to go', 'halfway hint from current 68.5');
ok(win(b1, 'body_goal').hint === '6.5 kg more to go', 'goal hint');
const st1 = rememberWins(computeWins(b1), null, today);
const bounced = base({ profile: lose, weighIns: wi([[30, 70], [1, 70.5]]) });
ok(win(bounced, 'body_25', st1).earned && !win(bounced, 'body_25').earned, 'earned body wins stay earned after a bounce');
const gain: Profile = { ...lose, goal: 'gain', weightKg: 60, goalWeightKg: 64 };
const g1 = base({ profile: gain, units: 'imperial', weighIns: wi([[20, 60], [2, 61]]) });
ok(win(g1, 'body_first').title === 'First 2 lb up' && win(g1, 'body_first').earned, 'imperial first 2 lb (1 kg)');
ok(win(g1, 'body_25').earned && !win(g1, 'body_50').earned, 'gain 25%');
ok(win(g1, 'body_50').hint === '2.2 lb more to go', 'imperial hint');
const goalHit = base({ profile: lose, weighIns: wi([[60, 70], [1, 61.8]]) });
ok(['body_first', 'body_25', 'body_50', 'body_75', 'body_goal'].every((id) => win(goalHit, id).earned), 'all body wins at goal');
ok(!computeWins(base({ profile: { ...lose, goal: 'maintain' } })).some((w) => w.id.startsWith('body_')), 'maintain has no body milestones');
ok(computeWins(base({ profile: { ...lose, goal: 'maintain' } })).some((w) => w.id === 'weigh_4'), 'weigh-in wins for everyone');
ok(!computeWins(base({ profile: { ...lose, goalWeightKg: 69.5 } })).some((w) => w.id === 'body_first'), 'no first-kilo win when the goal is under a kilo away');
ok(win(base({ weighIns: wi([[9, 70], [6, 70], [3, 70], [0, 70]]) }), 'weigh_4').earned, '4 weigh-ins');

// Celebrate once
const w10 = computeWins(d10);
const fresh = newWins(w10, null);
ok(fresh.length === w10.filter((w) => w.earned).length && fresh[0].rank >= fresh.at(-1)!.rank, 'new wins biggest first');
const st = rememberWins(w10, null, today);
ok(newWins(computeWins(d10, st), st).length === 0, 'nothing new after remembering');
ok(st.earned.days_7 === addDays(today, -3), 'remembered with the day earned');
const more = base({ logged: back(31), days: back(31).map((d) => row(d)) });
ok(newWins(computeWins(more, st), st).some((w) => w.id === 'days_30'), 'later wins still pop');
ok(rememberWins(w10, { earned: {}, recap: '2026-12-07' }, today).recap === '2026-12-07', 'recap kept');

// Clean
ok(cleanWinsState(null) === null && cleanWinsState('x') === null, 'clean junk');
const c = cleanWinsState({ earned: { a: '2026-01-01', b: 5, c: 'nope' }, recap: '2026-12-14' })!;
ok(c.earned.a === '2026-01-01' && !('b' in c.earned) && !('c' in c.earned) && c.recap === '2026-12-14', 'clean keeps good values');

// Bests
const pb = personalBests(base({ logged: [...back(5), ...back(20).slice(8)], days: [row(today, 2000, 210), row(addDays(today, -2), 1500, 120)], weighIns: wi([[30, 70], [1, 68.4]]) }));
ok(pb.longestStreak === 12 && pb.loggedDays === 17, 'longest streak and days');
ok(pb.bestProtein?.g === 210 && pb.bestProtein.date === today, 'best protein');
ok(Math.abs(pb.change!.kg + 1.6) < 1e-9, 'weight change');
ok(personalBests(base()).change === null && personalBests(base()).bestProtein === null, 'empty bests');

// Weekly recap: last week is Dec 7 – 13
const lw = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-12', '2026-12-13'];
const rc = weeklyRecap(base({ logged: [...lw, today], days: lw.map((d, i) => row(d, i < 3 ? 2000 : 2600, i < 4 ? 160 : 100)), weighIns: wi([[16, 70], [9, 69.4], [8, 69.1]]) }))!;
ok(rc.week === '2026-12-07' && rc.to === '2026-12-13', 'recap week');
ok(rc.logged === 6 && rc.proteinHit === 4 && rc.onTarget === 3, 'recap counts');
ok(Math.abs(rc.weight! + 0.9) < 1e-9, 'recap weight change');
ok(rc.cheer === 'Solid week!', 'cheer');
ok(weeklyRecap(base({ logged: [today] })) === null, 'no recap without last week');
ok(weeklyRecap(base({ logged: ['2026-12-08'] }))!.weight === null, 'no weight without weigh-ins');

// Wording
ok(proudLine('Ana', 'feeling healthier') === 'Proud of you, Ana. One step closer to feeling healthier.', 'proud line');
ok(proudLine('', null) === 'Proud of you. Keep showing up.', 'proud line plain');

console.log(`${pass}/${pass + fail}`);
