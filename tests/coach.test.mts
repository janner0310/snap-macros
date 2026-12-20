import { describeData } from '@/lib/coachAi';
import { cleanList, doseGrams, doseText, supplementLabel, PRESETS } from '@/lib/supplements';
import { plainText } from '@/lib/ai';
let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
ok(doseText({ dose: 5, unit: 'g' }) === '5 g', 'g');
ok(doseText({ dose: 2, unit: 'capsule' }) === '2 capsules', 'plural');
ok(doseText({ dose: 1, unit: 'softgel' }) === '1 softgel', 'single');
ok(doseText({ dose: 1000, unit: 'IU' }) === '1,000 IU', 'IU ' + doseText({ dose: 1000, unit: 'IU' }));
ok(supplementLabel({ name: ' Creatine ', dose: 5, unit: 'g' }) === 'Creatine (5 g)', 'label');
ok(doseGrams({ dose: 500, unit: 'mg' }) === 0.5 && doseGrams({ dose: 1, unit: 'scoop' }) === 0, 'grams');
ok(cleanList([{ id: 'a', name: 'X', dose: 1, unit: 'bogus' }, { id: 1, name: 'bad' }, null]).length === 1, 'clean');
ok(new Set(PRESETS.map((p) => p.name)).size === PRESETS.length, 'unique presets');
for (const p of PRESETS) ok(p.kcal === 0 || Math.abs(p.protein * 4 + p.carbs * 4 + p.fat * 9 - p.kcal) <= Math.max(5, p.kcal * 0.15), 'preset kcal ' + p.name);
ok(plainText('**Hi** there\n* one\n- two\n### Head') === 'Hi there\n• one\n• two\nHead', 'plain ' + JSON.stringify(plainText('**Hi** there\n* one\n- two\n### Head')));
const txt = describeData({
  now: new Date(2026, 11, 19, 20, 30),
  goals: { kcal: 2400, protein: 160, carbs: 260, fat: 75 },
  today: [
    { id: '1', date: '2026-12-19', ts: 1, slot: 'lunch', name: 'Chicken adobo', grams: 150, kcal: 285, protein: 27, carbs: 3, fat: 18, source: 'database', fiber: 0.3, sugar: 1.5, sodium: 975 },
    { id: '2', date: '2026-12-19', ts: 2, slot: 'supplement', name: 'Creatine (5 g)', grams: 5, kcal: 0, protein: 0, carbs: 0, fat: 0, source: 'manual' },
  ],
  week: [{ date: '2026-12-18', kcal: 2300, protein: 150, carbs: 250, fat: 70 }, { date: '2026-12-19', kcal: 285, protein: 27, carbs: 3, fat: 18 }],
  profile: { sex: 'male', age: 28, heightCm: 170, weightKg: 82, activity: 'moderate', goal: 'lose', goalWeightKg: 72, paceKgPerWeek: 0.36, targetDate: '2027-06-30' },
  weights: [{ date: '2026-12-19', kg: 82 }],
  supplements: [
    { id: 'a', name: 'Creatine', dose: 5, unit: 'g', kcal: 0, protein: 0, carbs: 0, fat: 0 },
    { id: 'b', name: 'Fish oil', dose: 1, unit: 'softgel', kcal: 10, protein: 0, carbs: 0, fat: 1 },
  ],
});
console.log(txt);
ok(txt.includes('Eaten today: 285 kcal') && txt.includes('lunch: Chicken adobo 150 g'), 'today');
ok(!txt.includes('supplement: Creatine'), 'supplements not listed as food');
ok(txt.includes('logged on 1 of 7 days') && txt.includes('2,300 kcal'), 'week excludes today');
ok(txt.includes('lose fat to 72 kg by June 2027'), 'goal');
ok(txt.includes('Creatine 5 g (taken today)') && txt.includes('Fish oil 1 softgel (not taken yet today)'), 'supps');
console.log(`${pass}/${pass + fail}`);
