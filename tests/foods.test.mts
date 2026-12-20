import { FOODS, searchFoods } from '@/data/foods';
let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => { c ? pass++ : fail++; if (!c || process.env.V) console.log(c ? 'PASS' : 'FAIL', m); };
console.log('total foods:', FOODS.length);
const names = new Set<string>();
for (const f of FOODS) {
  ok(!names.has(f.name), 'unique ' + f.name); names.add(f.name);
  const calc = f.protein * 4 + f.carbs * 4 + f.fat * 9;
  const off = f.kcal > 50 ? Math.abs(calc - f.kcal) / f.kcal : 0;
  ok(off < 0.15, `macros≈kcal ${f.name}: kcal ${f.kcal} vs ${calc.toFixed(0)} (${(off * 100).toFixed(0)}%)`);
  ok(f.serving > 0 && f.servingLabel.length > 0, 'serving ' + f.name);
}
const top = (q: string) => searchFoods(q).slice(0, 3).map((f) => f.name);
const expect = (q: string, needle: string) => { const t = top(q); ok(t.some((n) => n.includes(needle)), `"${q}" → ${JSON.stringify(t)}`); };
expect('kanin', 'White rice'); expect('manok', 'Chicken'); expect('chickenjoy', 'Fried chicken');
expect('adobo', 'adobo'); expect('mcdo', "McDonald's"); expect('big mac', 'Big Mac'); expect('sinigang', 'sinigang');
expect('itlog', 'Egg'); expect('tapsilog', 'Tapsilog'); expect('jolly spaghetti', 'spaghetti'); expect('lucky me', 'pancit canton');
expect('Pancit', 'Pancit'); expect('chicken mcdo rice', 'Chicken McDo with Rice'); expect('halo halo', 'Halo-halo'); expect('chicken', 'Chicken');
ok(top('chicken')[0].startsWith('Chicken'), 'name matches first: ' + top('chicken')[0]);
// McDonald's totals exact
const bm = FOODS.find((f) => f.name === "McDonald's Big Mac")!;
ok(Math.round((bm.kcal * bm.serving) / 100) === 752 && Math.round((bm.protein * bm.serving) / 100) === 29, 'Big Mac per order = official 752 kcal / 29 g P');
console.log(`${pass}/${pass + fail}`);
for (const f of FOODS) {
  ok(f.fiber != null && f.sugar != null && f.sodium != null, 'has fiber/sugar/sodium: ' + f.name);
  ok((f.fiber ?? 0) + (f.sugar ?? 0) <= f.carbs + 0.6, `fiber+sugar ≤ carbs: ${f.name} (${f.fiber}+${f.sugar} vs ${f.carbs})`);
  ok((f.sodium ?? 0) <= 4000, 'sodium plausible ' + f.name);
}
console.log(`after extras: ${pass}/${pass + fail}`);
