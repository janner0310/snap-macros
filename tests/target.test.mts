import { paceForDate, currentPace, maxPace, makePlan, type Profile } from '@/lib/plan';
import { endOfMonthAfter, monthsBetween } from '@/lib/dates';
let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const today = '2026-12-19';
ok(endOfMonthAfter(today, 6) === '2027-06-30', 'June 2027 end ' + endOfMonthAfter(today, 6));
ok(endOfMonthAfter(today, 2) === '2027-02-28', 'Feb end');
ok(endOfMonthAfter('2027-01-31', 1) === '2027-02-28', 'Jan31+1');
ok(monthsBetween(today, '2027-06-30') === 6, 'months between');
// 82 -> 72 kg by June 2027 (~27.6 weeks): 0.36 kg/week
const t = paceForDate('lose', 82, 72, '2027-06-30', today)!;
ok(t && Math.abs(t.weeks - 27.57) < 0.1, 'weeks ' + t?.weeks);
ok(Math.abs(t.required - 10 / t.weeks) < 1e-9 && !t.capped && t.pace === 0.36, 'pace ' + JSON.stringify(t));
// 82 -> 62 by March 2027: needs ~1.9 kg/wk, capped at 0.8 (1% of 82 rounded down to .05)
const c = paceForDate('lose', 82, 62, '2027-03-31', today)!;
ok(c.capped && c.pace === 0.8 && c.max === 0.8, 'capped ' + JSON.stringify(c));
ok(maxPace('lose', 150) === 1 && maxPace('gain', 70) === 0.5, 'max pace');
// too close
ok(paceForDate('lose', 82, 72, '2026-12-31', today) === null, 'too close');
ok(paceForDate('lose', 82, 72, '2026-01-01', today) === null, 'past');
// gain
const g = paceForDate('gain', 65, 70, '2027-12-31', today)!;
ok(!g.capped && g.pace > 0.08 && g.pace < 0.1, 'gain ' + JSON.stringify(g));
// currentPace
const p: Profile = { sex: 'male', age: 28, heightCm: 170, weightKg: 82, activity: 'moderate', goal: 'lose', goalWeightKg: 72, paceKgPerWeek: 0.36, targetDate: '2027-06-30' };
ok(currentPace(p, today) === 0.36, 'current pace');
ok(currentPace({ ...p, targetDate: undefined, paceKgPerWeek: 0.5 }, today) === 0.5, 'no date');
ok(currentPace(p, '2027-07-15') === 0.8, 'date passed -> max');
const plan = makePlan({ ...p, paceKgPerWeek: currentPace(p, today) });
ok(plan.goals.kcal > 2100 && plan.goals.kcal < 2500 && plan.weeksToGoal! > 26 && plan.weeksToGoal! < 30, 'plan ' + plan.goals.kcal + ' ' + plan.weeksToGoal);
console.log(`${pass}/${pass + fail}`);
