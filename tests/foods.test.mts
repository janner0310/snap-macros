import { FOODS, searchFoods } from '@/data/foods';
let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => { c ? pass++ : fail++; if (!c || process.env.V) console.log(c ? 'PASS' : 'FAIL', m); };
console.log('total foods:', FOODS.length);
const names = new Set<string>();
for (const f of FOODS) {
  ok(!names.has(f.name), 'unique ' + f.name); names.add(f.name);
  const calc = f.protein * 4 + f.carbs * 4 + f.fat * 9;
  const off = f.kcal > 50 ? Math.abs(calc - f.kcal) / f.kcal : 0;
  // Beer: most of its calories come from alcohol, which isn't a macro. USDA counts corn at under 4 kcal per gram.
  ok(off < 0.15 || ['Beer, regular', 'Boiled corn (nilagang mais)'].includes(f.name), `macros≈kcal ${f.name}: kcal ${f.kcal} vs ${calc.toFixed(0)} (${(off * 100).toFixed(0)}%)`);
  ok(f.serving > 0 && f.servingLabel.length > 0, 'serving ' + f.name);
}
const top = (q: string) => searchFoods(q).slice(0, 3).map((f) => f.name);
const expect = (q: string, needle: string) => { const t = top(q); ok(t.some((n) => n.includes(needle)), `"${q}" → ${JSON.stringify(t)}`); };
expect('kanin', 'White rice'); expect('manok', 'Chicken'); expect('chickenjoy', 'Fried chicken');
expect('adobo', 'adobo'); expect('mcdo', "McDonald's"); expect('big mac', 'Big Mac'); expect('sinigang', 'sinigang');
expect('itlog', 'Egg'); expect('tapsilog', 'Tapsilog'); expect('jolly spaghetti', 'spaghetti'); expect('lucky me', 'pancit canton');
expect('Pancit', 'Pancit'); expect('chicken mcdo rice', 'Chicken McDo with Rice'); expect('halo halo', 'Halo-halo'); expect('chicken', 'Chicken');
ok(top('chicken')[0].startsWith('Chicken'), 'name matches first: ' + top('chicken')[0]);
// More Filipino dishes (dishesPh.ts), in Tagalog, Bisaya and English
for (const [q, n] of [['hotsilog', 'Hotsilog'], ['bicol express', 'Bicol express'], ['humba', 'Pork humba'], ['afritada', 'Chicken afritada'], ['litson manok', 'Lechon manok'], ['sinugba', 'Grilled'], ['tinowa', 'Tinolang isda'], ['inun-unan', 'Paksiw na bangus'], ['kinilaw', 'Kinilaw na isda'], ['chop suey', 'Chopsuey'], ['tangkong', 'Adobong kangkong'], ['law-uy', 'Utan Bisaya'], ['chaofan', 'Yang chow fried rice'], ['puso', 'White rice, cooked'], ['mami', 'Beef mami'], ['batchoy', 'La Paz batchoy'], ['isaw', 'Isaw'], ['budbud', 'Suman'], ['puto maya', 'Puto maya'], ['kutsinta', 'Kutsinta'], ['binignit', 'Ginataang bilo-bilo'], ['leche flan', 'Leche flan'], ['mangga', 'Mango, ripe'], ['bayabas', 'Guava'], ['san miguel', 'Beer, regular'], ['sardinas', 'Sardines in tomato sauce']]) expect(q, n);
ok(top('adobo').slice(0, 2).join() === 'Pork adobo,Chicken adobo', 'adobo: ' + top('adobo'));
for (const [q, n] of [['rice', 'White rice, cooked'], ['kanin', 'White rice, cooked'], ['manok', 'Chicken breast, cooked'], ['chicken', 'Chicken breast, cooked'], ['itlog', 'Egg, whole'], ['egg', 'Egg, whole'], ['tuna', 'Tuna, canned in water'], ['saging', 'Banana'], ['pancit', 'Pancit lomi']]) ok(top(q)[0] === n, `"${q}" first → ${JSON.stringify(top(q))}`);
ok(top('puto')[0] === 'Puto' && top('lumpia').length === 3 && top('bangus')[0].startsWith('Bangus'), 'the plain name still comes first');
const dish = (n: string) => FOODS.find((f) => f.name === n)!;
// Checked by hand: hotsilog = 170 g sinangag (289) + 1 egg (90) + 90 g hotdog (234) = 613 kcal
ok(Math.abs((dish('Hotsilog').kcal * 306) / 100 - 613) < 2, 'hotsilog adds up: ' + (dish('Hotsilog').kcal * 306) / 100);
// Biko: 400 g malagkit (1480) + 600 g gata (1182) + 250 g brown sugar (950) over 1350 g = 268 kcal per 100 g
ok(dish('Biko').kcal === 268 && dish('Biko').micros!.cholesterol === 0, 'biko adds up: ' + dish('Biko').kcal);
// The second batch, by the names people type
for (const [q, n] of [['papaitan', 'Papaitan'], ['bam-i', 'Pancit bam-i'], ['bam i', 'Pancit bam-i'], ['molo', 'Pancit molo'], ['goto', 'Goto'], ['bagnet', 'Bagnet'], ['sinuglaw', 'Sinuglaw'], ['adobo sa gata', 'Chicken adobo sa gata'], ['sinigang na baka', 'Beef sinigang'], ['relyenong bangus', 'Rellenong bangus'], ['tahong', 'tahong'], ['alimango', 'Steamed crab'], ['tokwa sisig', 'Tokwa sisig'], ['sikwate', 'Tsokolate'], ['kasoy', 'Cashew'], ['pili', 'Pili nuts'], ['guyabano', 'Guyabano'], ['nilagang mais', 'Boiled corn'], ['buko pie', 'Buko pie'], ['kalihim', 'Pan de regla'], ['almondigas', 'Almondigas'], ['pipino', 'pipino']]) expect(q, n);
// Checked by hand: goto = 200 g rice (730) + 300 g tripe (254) + 20 g oil (177) + the rest (16+30+6+9) over 2400 g = 51 kcal per 100 g
ok(dish('Goto').kcal === 51, 'goto adds up: ' + dish('Goto').kcal);
ok(dish('Tuna sandwich').kcal === 247 && dish('Melon (cantaloupe)').kcal === 34, 'sandwich and melon');
// McDonald's totals exact
const bm = FOODS.find((f) => f.name === "McDonald's Big Mac")!;
ok(Math.round((bm.kcal * bm.serving) / 100) === 752 && Math.round((bm.protein * bm.serving) / 100) === 29, 'Big Mac per order = official 752 kcal / 29 g P');
console.log(`${pass}/${pass + fail}`);
for (const f of FOODS) {
  // USDA doesn't list sugar for these fruits, or fiber and sugar for pili, so they stay unknown.
  ok((f.fiber != null || f.name === 'Pili nuts') && f.sodium != null && (f.sugar != null || ['Pomelo (suha)', 'Durian', 'Chico', 'Atis', 'Pili nuts'].includes(f.name)), 'has fiber/sugar/sodium: ' + f.name);
  ok(f.protein + f.carbs + f.fat <= 100, 'macros fit in 100 g: ' + f.name);
  ok((f.fiber ?? 0) + (f.sugar ?? 0) <= f.carbs + 0.6, `fiber+sugar ≤ carbs: ${f.name} (${f.fiber}+${f.sugar} vs ${f.carbs})`);
  ok((f.sodium ?? 0) <= 4000, 'sodium plausible ' + f.name);
}
console.log(`after extras: ${pass}/${pass + fail}`);
