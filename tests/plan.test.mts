import * as P from '@/lib/plan';
let pass = 0, fail = 0;
const ok = (c: boolean, msg: string) => { c ? pass++ : fail++; console.log(c ? 'PASS' : 'FAIL', msg); };
const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;

// Mifflin-St Jeor reference: male 80kg 180cm 30y = 800+1125-150+5 = 1780
ok(P.bmr({ sex: 'male', age: 30, heightCm: 180, weightKg: 80 }) === 1780, 'BMR male 1780');
// female 60kg 165cm 25y = 600+1031.25-125-161 = 1345.25
ok(near(P.bmr({ sex: 'female', age: 25, heightCm: 165, weightKg: 60 }), 1345.25, 0.01), 'BMR female 1345.25');
const base = { sex: 'male', age: 30, heightCm: 180, weightKg: 80, activity: 'moderate', goal: 'maintain', goalWeightKg: 80, paceKgPerWeek: 0 } as const;
ok(near(P.tdee(base), 1780 * 1.55, 0.01), 'TDEE moderate = 2759');
const m = P.makePlan(base);
ok(m.goals.kcal === 2760, 'maintain kcal rounded 2760: ' + m.goals.kcal);
ok(m.goals.protein === 144, 'maintain protein 1.8 g/kg = 144: ' + m.goals.protein);
ok(m.weeksToGoal === null, 'maintain has no goal date');
const macroK = (g: any) => g.protein * 4 + g.carbs * 4 + g.fat * 9;
ok(near(macroK(m.goals), m.goals.kcal, 12), 'macros add up to kcal: ' + macroK(m.goals));

const l = P.makePlan({ ...base, goal: 'lose', goalWeightKg: 72, paceKgPerWeek: 0.5 });
ok(near(l.dailyChange, -550, 10), 'lose 0.5/wk ≈ -550 kcal/day: ' + l.dailyChange);
ok(l.goals.protein === 160, 'lose protein 2.0 g/kg = 160: ' + l.goals.protein);
ok(near(l.weeksToGoal!, 16, 0.5), '8 kg at 0.5/wk ≈ 16 weeks: ' + l.weeksToGoal);
ok(near(macroK(l.goals), l.goals.kcal, 12), 'lose macros add up');

// floor: small sedentary woman fast loss
const f = P.makePlan({ sex: 'female', age: 40, heightCm: 152, weightKg: 55, activity: 'sedentary', goal: 'lose', goalWeightKg: 50, paceKgPerWeek: 0.75 });
ok(f.floored && f.goals.kcal === 1200, 'floor at 1200 for women: ' + f.goals.kcal);
ok(f.goals.carbs >= 0 && near(macroK(f.goals), 1200, 15), 'floored macros valid: ' + JSON.stringify(f.goals));
ok(f.weeksToGoal! > 5 / 0.75, 'floored plan takes longer than requested pace');

// heavy person protein capped at BMI 27 reference
const h = P.makePlan({ ...base, weightKg: 150, goal: 'lose', goalWeightKg: 100, paceKgPerWeek: 0.75 });
ok(h.goals.protein === Math.round(27 * 1.8 * 1.8 * 2.0), 'protein capped for heavy: ' + h.goals.protein);

const g = P.makePlan({ ...base, goal: 'gain', goalWeightKg: 85, paceKgPerWeek: 0.25 });
ok(near(g.dailyChange, 275, 10), 'gain 0.25/wk ≈ +275: ' + g.dailyChange);

// checks
ok(P.checkProfile({ ...base }).length === 0, 'valid profile passes');
ok(P.checkProfile({ ...base, age: 16 }).length === 1, 'under 18 rejected');
ok(P.checkProfile({ ...base, goal: 'lose', goalWeightKg: 85 }).some((e) => e.includes('below your current')), 'lose with higher goal rejected');
ok(P.checkProfile({ ...base, goal: 'lose', goalWeightKg: 55 }).some((e) => e.includes('healthy range')), 'goal below BMI 18.5 rejected');
ok(P.checkProfile({ ...base, goal: 'gain', goalWeightKg: 75 }).length === 1, 'gain with lower goal rejected');

// healthy range 180cm: 59.9 - 80.7
const r = P.healthyRange(180);
ok(near(r.min, 59.94, 0.01) && near(r.max, 80.68, 0.01), 'healthy range 180cm');
ok(P.bmiLabel(P.bmi(80, 180)) === 'Healthy range' && P.bmiLabel(31) === 'Obese range', 'BMI labels');

// trend: -0.5 kg/week over 3 weeks
const today = '2026-12-19';
const day = (n: number) => new Date(Date.parse(today + 'T00:00:00') - n * 86400000);
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const pts = [21, 14, 7, 0].map((n) => ({ date: ymd(day(n)), kg: 80 - (21 - n) * (0.5 / 7) }));
ok(near(P.weeklyTrend(pts, today)!, -0.5, 0.01), 'trend -0.5 kg/week: ' + P.weeklyTrend(pts, today));
ok(P.weeklyTrend(pts.slice(-2), today) === null, 'too few points → null');
ok(P.weeklyTrend([{ date: ymd(day(2)), kg: 80 }, { date: ymd(day(1)), kg: 79 }, { date: today, kg: 79.5 }], today) === null, 'span < 7 days → null');
console.log(`${pass}/${pass + fail}`);
