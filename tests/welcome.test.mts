// Welcome flow math: units, activity from job and gym days, eating style, health check, about-me data.
import { describeData } from '@/lib/coachAi';
import { cleanMe, firstName, whyPhrase } from '@/lib/me';
import { activityFor, careLimits, checkProfile, jobDaysFor, makePlan, type Activity, type Profile } from '@/lib/plan';
import { cmToFtIn, ftInToCm, showHeight, showPace, showWeight, weightFrom, weightIn } from '@/lib/units';

let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

// Units
ok(showWeight(72.5, 'metric') === '72.5 kg', 'kg');
ok(showWeight(72.5, 'imperial') === '159.8 lb', 'lb ' + showWeight(72.5, 'imperial'));
ok(Math.abs(weightFrom(160, 'imperial') - 72.57) < 0.01, 'lb to kg');
ok(weightIn(weightFrom(180, 'imperial'), 'imperial') === 180, 'lb round trip');
ok(showPace(0.5, 'imperial') === '1.1 lb/week' && showPace(0.25, 'metric') === '0.25 kg/week' && showPace(0.75, 'metric') === '0.75 kg/week', 'pace text');
ok(weightIn(Math.round(weightFrom(145, 'imperial') * 100) / 100, 'imperial') === 145, '145 lb survives storage rounding');
const h = cmToFtIn(175);
ok(h.ft === 5 && h.in === 9, '175 cm = 5 ft 9 in');
ok(cmToFtIn(182.88).ft === 6 && cmToFtIn(182.88).in === 0, '6 ft exactly, no 5 ft 12 in');
ok(Math.abs(ftInToCm(5, 9) - 175.26) < 0.01, 'ft/in to cm');
ok(showHeight(175, 'imperial') === '5 ft 9 in' && showHeight(175.4, 'metric') === '175 cm', 'height text');

// Activity from job + gym days, and back again for old profiles
ok(activityFor('sitting', 0) === 'sedentary', 'desk, no gym');
ok(activityFor('sitting', 3) === 'moderate', 'desk, 3 days');
ok(activityFor('feet', 3) === 'very', 'on feet, 3 days');
ok(activityFor('physical', 6) === 'extra', 'capped at athlete');
for (const a of ['sedentary', 'light', 'moderate', 'very', 'extra'] as Activity[]) {
  const jd = jobDaysFor(a);
  ok(activityFor(jd.job, jd.gymDays) === a, 'round trip ' + a);
}

// Eating style
const base: Profile = { sex: 'male', age: 30, heightCm: 175, weightKg: 80, activity: 'moderate', goal: 'lose', goalWeightKg: 72, paceKgPerWeek: 0.5 };
const bal = makePlan(base);
const hp = makePlan({ ...base, macroStyle: 'high_protein' });
const lc = makePlan({ ...base, macroStyle: 'lower_carb' });
ok(makePlan({ ...base, macroStyle: 'balanced' }).goals.protein === bal.goals.protein, 'balanced = old default');
ok(hp.goals.kcal === bal.goals.kcal && hp.goals.protein > bal.goals.protein && hp.goals.carbs < bal.goals.carbs, 'high protein: same kcal, more protein');
ok(lc.goals.kcal === bal.goals.kcal && lc.goals.fat > bal.goals.fat && lc.goals.carbs < bal.goals.carbs, 'lower carb: more fat, fewer carbs');
for (const p of [bal, hp, lc]) ok(Math.abs(p.goals.protein * 4 + p.goals.carbs * 4 + p.goals.fat * 9 - p.goals.kcal) <= 12, 'macros add up');

// Health check
ok(careLimits([]).goals.length === 3 && careLimits([]).pace === Infinity, 'no care: no limits');
ok(careLimits(['pregnant']).goals.join() === 'maintain', 'pregnant: maintain only');
ok(!careLimits(['eating_disorder']).goals.includes('lose'), 'ED: no cutting');
ok(careLimits(['condition']).pace === 0.25 && careLimits(['condition']).goals.includes('lose'), 'condition: gentle pace');
const preg = makePlan({ ...base, sex: 'female', care: ['pregnant'] });
ok(preg.dailyChange === 0 || Math.abs(preg.dailyChange) < 6, 'pregnant plan has no deficit');
const ed = makePlan({ ...base, care: ['eating_disorder'] });
ok(Math.abs(ed.dailyChange) < 6 && ed.weeksToGoal === null, 'ED lose request becomes maintenance');
const cond = makePlan({ ...base, paceKgPerWeek: 0.75, care: ['condition'] });
ok(Math.abs(cond.dailyChange + (0.25 * 7700) / 7) < 6, 'condition caps the deficit at 0.25 kg/week: ' + cond.dailyChange);

// Unit-aware checks
ok(checkProfile({ ...base, weightKg: 20 }, 'imperial').some((m) => m.includes('lb')), 'imperial message in lb');
ok(checkProfile({ ...base, heightCm: 100 }, 'imperial').some((m) => m.includes('ft')), 'imperial height message');

// About me
ok(firstName('  Juan Dela Cruz ') === 'Juan', 'first name');
const me = cleanMe({ name: ' Ana ', units: 'imperial', why: 'event', whyNote: ' my wedding ' });
ok(me.name === 'Ana' && me.units === 'imperial' && me.whyNote === 'my wedding', 'clean me');
ok(cleanMe({ units: 'stones', why: 'fame' }).units === 'metric' && cleanMe({ why: 'fame' }).why === undefined, 'bad values dropped');
ok(cleanMe({ why: 'health', whyNote: 'x' }).whyNote === undefined, 'note only for events');
ok(cleanMe(null).name === '' && cleanMe('junk').units === 'metric', 'junk is safe');
ok(whyPhrase(me) === 'my wedding' && whyPhrase({ why: 'strength' }) === 'getting stronger' && whyPhrase({}) === null, 'why phrase');

// Coach gets name, units, motivation and the health check
const txt = describeData({
  now: new Date(2026, 11, 20, 9, 0),
  goals: { kcal: 2000, protein: 140, carbs: 200, fat: 60 },
  today: [],
  week: [],
  profile: { ...base, gymDays: 4, job: 'feet', macroStyle: 'high_protein', care: ['condition'] },
  weights: [{ date: '2026-12-20', kg: 80 }],
  supplements: [],
  me,
});
ok(txt.includes('Their name: Ana'), 'coach name');
ok(txt.includes('lb') && txt.includes('176.4 lb'), 'coach units: ' + txt.match(/Latest weight[^\n]*/)?.[0]);
ok(txt.includes('big event') && txt.includes('my wedding'), 'coach why');
ok(txt.includes('works out 4 days a week') && txt.includes('on my feet') && txt.includes('high protein'), 'coach habits');
ok(txt.includes('Health check') && txt.includes('never push weight loss'), 'coach care');
const plain = describeData({ now: new Date(2026, 11, 20, 9, 0), goals: { kcal: 2000, protein: 140, carbs: 200, fat: 60 }, today: [], week: [], profile: null, weights: [], supplements: [] });
ok(!plain.includes('Their name') && !plain.includes('Health check'), 'no me, no extra lines');

console.log(`${pass}/${pass + fail}`);
