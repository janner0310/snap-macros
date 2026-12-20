import { readFileSync } from 'node:fs';
import * as g from '@/lib/guess';
import * as d from '@/data/dishes';
const labels: string[] = JSON.parse(readFileSync(new URL('../src/data/foodLabels.json', import.meta.url), 'utf8'));
const ok = (c: boolean, m: string) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const name = (l: string) => d.matchDish(l)?.name ?? null;

ok(labels.length === 2024 && labels[0] === '', '2024 labels, background has no name');
ok(name('New York-style pizza') === 'Pizza', 'pizza family');
ok(name('Fried chicken') === 'Fried chicken' && name('Chicken nugget') === 'Fried chicken', 'fried chicken beats plain chicken');
ok(name('Butter chicken') === 'Chicken dish', 'other chicken dishes');
ok(name('Chicken curry') === 'Curry', 'longest keyword wins (chicken curry -> curry)');
ok(name('Fried rice') === 'Fried rice dish' && name('White rice') === 'Rice dish', 'fried rice vs plain rice');
ok(name('Rice pudding') !== 'Rice dish', 'rice pudding is not a rice bowl');
ok(name('Banana split') === 'Ice cream', 'banana split is ice cream');
ok(name('Eggs Benedict') === 'Egg dish' && name('Omelette') === 'Egg dish', 'egg dishes');
ok(name('Peanut butter') === 'Peanut butter', 'cleaned quoted label matches');
ok(name('Subway') === null || name('Subway') === 'Sandwich', 'no crash on odd names');
ok(name('Pineapple') === null, 'whole-word match: "pie" does not match "Pineapple"');
ok(name('Chaudin') === null, 'unknown dish has no match');

const matched = labels.filter((l) => l && d.matchDish(l)).length;
console.log(`info: ${matched} of ${labels.filter(Boolean).length} named dishes get a nutrition estimate`);

const scores = new Uint8Array(2024);
scores[0] = 200; // background must be skipped
scores[283] = 150; // Fried chicken
scores[471] = 60;  // Fried rice
scores[12] = 90;   // unnamed /g/ id must be skipped
scores[5] = 5;     // below threshold
const top = g.topGuesses(scores, labels);
ok(top.length === 2 && top[0].label === 'Fried chicken' && top[1].label === 'Fried rice', 'top guesses skip background, unnamed and tiny scores');
ok(Math.abs(top[0].score - 150 / 256) < 1e-9, 'uint8 output converted to probability');
const it = g.guessToItem(top[0])!;
ok(it.grams === 170 && Math.round(it.kcal) === 442 && it.confidence === 'low', 'serving nutrition and confidence');
ok(g.guessToItem({ label: 'Chaudin', score: 0.9, dish: null }) === null, 'no item without a dish match');
const sq = g.centerSquare(4000, 3000);
ok(sq.width === 3000 && sq.originX === 500 && sq.originY === 0, 'center square crop (landscape)');
const sq2 = g.centerSquare(1080, 1920);
ok(sq2.height === 1080 && sq2.originY === 420, 'center square crop (portrait)');
ok(name('Chicken soup') === 'Soup / stew' && name('Chicken salad') === 'Salad', 'dish type beats main ingredient');
ok(name('Beef noodle soup') === 'Noodle soup' && name('Pork dumplings') === 'Dumplings', 'more dish-type checks');
ok(name('Roast beef') === 'Beef' && name('White rice') === 'Rice dish', 'ingredient words still work alone');
