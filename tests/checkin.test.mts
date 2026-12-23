import * as C from '@/lib/checkin';
import { carryOver, makePlan, weeklyTrend, type Profile } from '@/lib/plan';
import { addDays } from '@/lib/dates';
let pass = 0, fail = 0;
const ok = (c: boolean, msg: string) => { c ? pass++ : fail++; console.log(c ? 'PASS' : 'FAIL', msg); };
const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;

const today = '2026-12-23';
const man: Profile = { sex: 'male', age: 30, heightCm: 180, weightKg: 85, activity: 'moderate', goal: 'lose', goalWeightKg: 75, paceKgPerWeek: 0.5 };
// Repeatable day-to-day weight noise, about +-0.6 kg.
const wobble = (i: number) => 0.45 * Math.sin(i * 2.4) + 0.2 * Math.cos(i * 5.1);

type Sim = { p?: Partial<Profile>; burn: number; eat: number | ((i: number) => number); every?: number; len?: number; noise?: number; target?: number; endKg?: number; state?: C.CheckInState | null; changed?: string | null };
/** Someone who really burns `burn` and eats `eat`, for the last `len` days. */
function sim({ p, burn, eat, every = 1, len = 28, noise = 1, target, endKg = 85, state = null, changed = null }: Sim) {
  const profile = { ...man, ...p };
  const food = (i: number) => (typeof eat === 'function' ? eat(i) : eat);
  const days = Array.from({ length: len }, (_, i) => ({ date: addDays(today, i - len), kcal: food(i) }));
  const kgs = [0];
  for (let i = 0; i < len; i++) kgs.push(kgs[i] + ((typeof eat === 'function' ? 2000 : eat) - burn) / 7700);
  const weights = kgs.map((k, i) => ({ date: addDays(today, i - len), kg: endKg + k - kgs[len] + noise * wobble(i) })).filter((_, i) => (len - i) % every === 0);
  const goals = makePlan({ ...profile, weightKg: endKg }).goals;
  if (target) { goals.carbs += Math.round((target - goals.kcal) / 4); goals.kcal = target; }
  return { today, profile, goals, weights, days, state, goalsChangedOn: changed } satisfies C.CheckInInput;
}
const text = (c: C.CheckIn) => C.checkInText(c, 'metric');
const planKcal = makePlan(man).goals.kcal; // 85 kg: burn about 2,837, target about 2,290

// --- Finds the real burn ---
{
  const c = C.checkIn(sim({ burn: 2550, eat: planKcal }));
  ok(c.status === 'adjust' && near(c.burn, 2550, 90), `finds a real burn of 2,550 through noise: ${'burn' in c ? Math.round(c.burn) : c.status}`);
  ok(c.status === 'adjust' && c.to < c.from && c.from - c.to <= C.MAX_CUT && c.to % 10 === 0, `losing too slowly: a small cut (${c.status === 'adjust' ? `${c.from} -> ${c.to}` : c.status})`);
  ok(c.status === 'adjust' && c.stepped && /small steps/.test(text(c)!.body), 'a big gap is closed in small steps');
  if (c.status === 'adjust') {
    ok(c.goals.kcal === c.to && c.goals.protein === makePlan({ ...man }).goals.protein, 'protein stays, carbs take the change');
    ok(near(c.goals.protein * 4 + c.goals.carbs * 4 + c.goals.fat * 9, c.to, 15), 'new macros add up to the new target');
    ok(makePlan(c.profile).goals.kcal === c.to, `re-planning keeps what was learned: ${makePlan(c.profile).goals.kcal}`);
    ok(!/-/.test(text(c)!.body) && /lose 0.5 kg\/week/.test(text(c)!.body), 'plain words, no minus signs: ' + text(c)!.body);
  }
}
{
  const c = C.checkIn(sim({ burn: 3250, eat: planKcal }));
  ok(c.status === 'adjust' && c.to > c.from && c.to - c.from <= C.MAX_RAISE + 5, `losing too fast: eat more (${c.status === 'adjust' ? `${c.from} -> ${c.to}` : c.status})`);
}
ok(C.checkIn(sim({ burn: planKcal + 550, eat: planKcal })).status === 'on_track', 'on pace: keep the target');
{
  // Repeated check-ins settle on the right target instead of overshooting.
  let profile: Profile = { ...man }; let target = planKcal; const steps: number[] = [];
  for (let k = 0; k < 6; k++) {
    const c = C.checkIn(sim({ p: profile, burn: 2500, eat: target, target }));
    if (c.status !== 'adjust') break;
    profile = c.profile; target = c.to; steps.push(target);
  }
  ok(near(target, 1950, 110), `repeated check-ins settle near 1,950: ${steps.join(' -> ')}`);
}
{
  // Someone who always logs 15% low still gets a target that works in their own numbers.
  const real = 2300, logged = real * 0.85;
  const s = sim({ burn: 2837, eat: real, target: Math.round(logged / 10) * 10 });
  s.days = s.days.map((d) => ({ ...d, kcal: logged }));
  ok(['on_track', 'unclear'].includes(C.checkIn(s).status), 'steady under-logging on pace: no needless change: ' + C.checkIn(s).status);
}

// --- Stays quiet when unsure ---
ok(C.checkIn(sim({ burn: planKcal + 550 - 160, eat: planKcal, every: 7 })).status !== 'adjust', 'weekly weigh-ins and a small gap: no change');
ok(C.checkIn(sim({ burn: 2840, eat: planKcal, len: 9 })).status === 'collecting', 'under 2 weeks of data: still learning');
{
  const s = sim({ burn: 2550, eat: planKcal });
  s.days = s.days.filter((_, i) => i % 2 === 0);
  const c = C.checkIn(s);
  ok(c.status === 'collecting' && c.need === 'food' && c.count < c.of, 'half the days not logged: asks for food');
  const h = sim({ burn: 2550, eat: (i) => (i % 2 ? planKcal : 700) });
  ok(C.checkIn(h).status === 'collecting', 'half-logged days (700 kcal) do not count as full days');
}
{
  const s = sim({ burn: 2550, eat: planKcal });
  s.weights = s.weights.filter((w) => w.date < addDays(today, -6));
  const c = C.checkIn(s);
  ok(c.status === 'collecting' && c.need === 'recent_weigh_in', 'no weigh-in this week: asks for one');
  ok(C.checkIn({ ...s, weights: [] }).status === 'collecting' && !!text(C.checkIn({ ...s, weights: [] })), 'no weigh-ins at all: friendly message');
  ok(C.checkIn({ ...s, weights: [], days: [] }).status === 'collecting', 'a brand-new user: no crash');
}
ok(C.checkIn(sim({ burn: 1700, eat: 1700, target: 1700 })).status === 'log_gaps', 'an impossible burn means missing food, not a lower target');
{
  const a = C.checkIn(sim({ burn: 2550, eat: planKcal }));
  const s = sim({ burn: 2550, eat: planKcal });
  s.weights[20] = { ...s.weights[20], kg: 95 };
  const b = C.checkIn(s);
  ok(a.status === 'adjust' && b.status === 'adjust' && Math.abs(a.burn - b.burn) < 40, 'a typo weigh-in (95 kg) is ignored');
}
ok(C.checkIn(sim({ p: { startedOn: addDays(today, -15) }, burn: 2550, eat: planKcal })).status === 'collecting', 'new plan: the first week (water weight) is skipped');
ok(C.checkIn(sim({ p: { startedOn: addDays(today, -22) }, burn: 2400, eat: planKcal })).status !== 'collecting', '3 weeks into a new plan: ready');

// --- Eating off target ---
ok(C.checkIn(sim({ burn: 2840, eat: 2800 })).status === 'eat_less', 'eating 500 over the target: hit the target first, no cut');
ok(C.checkIn(sim({ burn: 2840, eat: 1750 })).status === 'eat_more', 'eating 500 under and losing fast: eat up to the target');

// --- Safety ---
for (const care of [['pregnant'], ['eating_disorder'], ['condition', 'eating_disorder']] as Profile['care'][])
  ok(C.checkIn(sim({ p: { sex: 'female', care }, burn: 2300, eat: 2200 })).status === 'off', `off for ${care!.join(' + ')}`);
{
  const small: Partial<Profile> = { sex: 'female', heightCm: 155, age: 40, activity: 'sedentary', goalWeightKg: 50, paceKgPerWeek: 0.5 };
  const c = C.checkIn(sim({ p: small, burn: 1350, eat: 1300, target: 1300, endKg: 60 }));
  ok(c.status === 'adjust' && c.to === 1200, `never below the 1,200 floor: ${c.status === 'adjust' ? c.to : c.status}`);
  const f = C.checkIn(sim({ p: small, burn: 1350, eat: 1200, target: 1200, endKg: 60 }));
  ok(f.status === 'lowest' && /won't suggest eating less/.test(text(f)!.body), 'already at the floor: no cut, a kinder suggestion');
  const thin = C.checkIn(sim({ p: { goal: 'maintain', goalWeightKg: 55, paceKgPerWeek: 0 }, burn: 2100, eat: 2350, target: 2350, endKg: 55 }));
  ok(thin.status === 'lowest', 'underweight: never suggests eating less: ' + thin.status);
}
ok(C.checkIn(sim({ endKg: 74.5, burn: 2550, eat: planKcal })).status === 'off', 'goal reached: no check-in');
ok(C.checkIn({ ...sim({ burn: 2550, eat: 2300 }), profile: null }).status === 'off', 'no plan: no check-in');

// --- Other goals ---
{
  const g = C.checkIn(sim({ p: { goal: 'gain', goalWeightKg: 90, paceKgPerWeek: 0.25 }, burn: 3150, eat: 3110 }));
  ok(g.status === 'adjust' && g.to > g.from, `building muscle but not gaining: eat more (${g.status === 'adjust' ? `${g.from} -> ${g.to}` : g.status})`);
  const m = C.checkIn(sim({ p: { goal: 'maintain', paceKgPerWeek: 0 }, burn: 2550, eat: 2840 }));
  ok(m.status === 'adjust' && m.to < m.from && /stay the same/.test(text(m)!.body), 'maintaining but gaining: a small cut');
}

// --- Waiting between check-ins ---
const wait = (state: C.CheckInState | null, changed: string | null = null) => C.checkIn(sim({ burn: 2550, eat: planKcal, state, changed }));
ok(wait({ date: addDays(today, -13), answer: 'accepted' }).status === 'waiting' && wait({ date: addDays(today, -14), answer: 'accepted' }).status === 'adjust', 'waits 2 weeks after a change');
ok(wait({ date: addDays(today, -6), answer: 'skipped' }).status === 'waiting' && wait({ date: addDays(today, -7), answer: 'skipped' }).status === 'adjust', 'asks again a week after "Not now"');
ok(wait(null, addDays(today, -2)).status === 'waiting', 'waits after targets were changed by hand');
ok(C.cleanCheckInState({ date: '2026-12-01', answer: 'accepted' })?.answer === 'accepted' && !C.cleanCheckInState({ date: 'x', answer: 'accepted' }) && !C.cleanCheckInState({ date: '2026-12-01', answer: 'maybe' }) && !C.cleanCheckInState(null), 'saved answers are checked');

// --- Editing the plan ---
{
  const prev: Profile = { ...man, kcalAdjust: -200, startedOn: '2026-10-01' };
  const same = carryOver(prev, { ...man, age: 31 }, today);
  ok(same.kcalAdjust === -200 && same.startedOn === '2026-10-01', 'a small edit keeps what was learned');
  ok(carryOver(prev, { ...man, activity: 'light' }, today).kcalAdjust === undefined, 'a new activity level starts the estimate over');
  const goal = carryOver(prev, { ...man, goal: 'gain', goalWeightKg: 90 }, today);
  ok(goal.kcalAdjust === -200 && goal.startedOn === today, 'a new goal keeps the burn but restarts the clock');
  ok(carryOver(null, man, today).startedOn === today, 'a first plan starts today');
  ok(makePlan(prev).goals.kcal === planKcal - 200, 'the plan uses the learned burn');
}
ok(/lb\/week/.test(C.checkInText(C.checkIn(sim({ burn: 2550, eat: planKcal })), 'imperial')!.body), 'pounds for imperial users');
{
  const i = sim({ burn: 2550, eat: planKcal, every: 2 });
  const c = C.checkIn(i);
  ok('trend' in c && near(c.trend, weeklyTrend(i.weights, today)!, 0.001), 'the card and the Goals tab show the same weekly change');
}
console.log(`${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
