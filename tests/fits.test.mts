import { FOODS } from '@/data/foods';
import * as P from '@/data/pairings';
import { INGREDIENTS } from '@/data/ingredients';
import { cleanHidden, DONE_KCAL, findFits, fitNotes, fitOf, lightFits, mealNeed, mealsAfter, misfit, nextMeal, portions, portionText, reached, reachedText, type FitInput, type MealSlot, type Need } from '@/lib/fits';
import { foodItem } from '@/lib/meals';
import { fromFood, type Recipe } from '@/lib/recipes';
let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const near = (a: number, b: number, d = 0.5) => Math.abs(a - b) <= d;
const food = (n: string) => FOODS.find((f) => f.name === n)!;

// Every food named in the pairings exists
const listed = [P.MAINS, P.PLATES, P.BREAKFAST_PLATES, P.BREAKFAST_MAINS, P.SANDWICH_MAINS, P.SNACK_MAINS, P.SNACKS, P.LEAN, P.FATTY, P.CARBY].flatMap((x) => Object.values(x).flat());
const all = new Set([...listed, ...P.VEGETABLES, ...P.FRUITS, ...P.ROOTS, ...P.NOT_WHEN_PREGNANT, ...P.HAS_VEGETABLES, 'White rice, cooked', 'Garlic fried rice (sinangag)', 'Pandesal', 'Whole wheat bread', 'Oats, dry', 'Blueberries', 'Fried egg']);
for (const n of all) {
  ok(!!food(n), 'in the food list: ' + n);
  const p = food(n) ? portions(food(n)) : [];
  ok(p.some((x) => x.mult === 1) && p.every((x) => x.amount && x.item.kcal > 0 && !/NaN|undefined/.test(x.amount)), 'has portions: ' + n);
}
ok(!all.has('Beer, regular') && !all.has('Cola') && !all.has('Olive oil'), 'no drinks or oils suggested');

// Portion wording
for (const [label, x, want] of [
  ['1 cup', 1.5, '1½ cups'], ['1 cup', 0.5, '½ cup'], ['1/2 cup', 1.5, '¾ cup'], ['1/2 cup', 2, '1 cup'], ['1/4 chicken, no bones', 2, '½ chicken, no bones'], ['1/4 chicken, no bones', 1.5, null],
  ['2 pieces', 0.5, '1 piece'], ['2 pieces, no bones', 2, '4 pieces, no bones'], ['1 piece', 1.5, null], ['1 large egg', 3, '3 large eggs'], ['1 large egg', 0.5, null], ['1 can drained', 2, '2 cans drained'],
  ['4 oz', 1.5, '6 oz'], ['100 g', 1.5, '150 g'], ['1 oz (23 nuts)', 2, '2 oz'], ['1 oz (23 nuts)', 1, '1 oz (23 nuts)'], ['1 serving (2 pcs)', 2, '2 servings'], ['1 glass', 2, '2 glasses'], ['1 sandwich', 2, '2 sandwiches'],
  ['1 medium', 1, '1 medium'], ['1 medium, flesh', 0.5, '½ medium, flesh'], ['1/2 fish', 2, '1 fish'], ['1 serving with skin', 1.5, '1½ servings with skin'],
] as [string, number, string | null][]) ok(portionText(label, x) === want, `${label} × ${x} → ${portionText(label, x)}, want ${want}`);
ok(portions(food('Egg, whole')).map((p) => p.amount).join() === '1 large egg,2 large eggs,3 large eggs,4 large eggs', 'eggs come whole, up to 4');
ok(portions(food("McDonald's Big Mac"), 1).length === 1, 'one Big Mac, no halves');
ok(portions(food('White rice, cooked'), 3).length === 6, 'rice from ½ to 3 cups');

// Which meal, and its share
ok(nextMeal('lunch', ['breakfast']) === 'lunch' && nextMeal('lunch', ['lunch']) === 'snack' && nextMeal('dinner', ['dinner']) === 'snack' && nextMeal('lunch', ['lunch', 'snack']) === 'dinner', 'next meal');
ok(mealsAfter('breakfast', ['snack']).join() === 'lunch,dinner' && mealsAfter('dinner', []).length === 0, 'meals after');
const left: Need = { kcal: 1400, protein: 130, carbs: 130, fat: 45 };
const lunch = mealNeed(left, 1800, 'lunch', ['breakfast']);
ok(near(lunch.kcal, 1400 * (0.35 / 0.75)) && near(lunch.protein, 130 * (0.35 / 0.75)) && !lunch.capped, 'lunch takes its share: ' + lunch.kcal);
ok(near(mealNeed(left, 2400, 'dinner', ['breakfast', 'lunch']).kcal, 1400), 'dinner takes the rest');
ok(near(mealNeed({ ...left, kcal: 700 }, 1800, 'lunch', ['breakfast'], true).kcal, 700), 'use everything');
const big = mealNeed({ kcal: 2000, protein: 150, carbs: 200, fat: 60 }, 2000, 'dinner', []);
ok(big.capped && near(big.kcal, 1200) && near(big.protein, 90), 'one meal is at most 60% of the day');
const just = mealNeed({ kcal: 1234, protein: 88, carbs: 120, fat: 38 }, 2000, 'dinner', ['breakfast', 'lunch']);
ok(!just.capped && near(just.kcal, 1234), 'no cap for the last few bites');
ok(near(mealNeed({ ...left, kcal: 200 }, 1800, 'snack', []).kcal, 100) && near(mealNeed({ ...left, kcal: 70 }, 1800, 'snack', []).kcal, 70), 'no crumbs');
ok(mealNeed({ kcal: 500, protein: -10, carbs: -3, fat: 5 }, 2000, 'dinner', []).protein === 0, 'never a negative need');

// Scoring
const need: Need = { kcal: 600, protein: 50, carbs: 60, fat: 18 };
ok(misfit(need, need) === 0 && fitOf(need, need) === 'great', 'perfect match');
ok(misfit({ ...need, protein: 25 }, need) > misfit({ ...need, kcal: 450 }, need), 'missing protein is worse than missing calories');
ok(misfit({ ...need, fat: 36 }, need) > misfit({ ...need, fat: 9 }, need), 'too much fat is worse than too little');
ok(fitOf({ ...need, protein: 30 }, need) !== 'great' && fitOf({ ...need, fat: 30 }, need) !== 'great', 'great needs protein and fat right');

// Suggestions across many days
const base: Omit<FitInput, 'left' | 'need' | 'slot'> = { eaten: new Set(), recent: [], recipes: [], meals: [], hidden: [], avoid: [], sodiumToday: 900 };
const run = (l: Need, goal: number, slot: MealSlot, logged: string[], extra: Partial<FitInput> = {}) => findFits({ ...base, left: l, need: mealNeed(l, goal, slot, logged), slot, ...extra });
const SCENES: [string, Need, number, MealSlot, string[]][] = [
  ['fresh breakfast', { kcal: 2200, protein: 160, carbs: 230, fat: 70 }, 2200, 'breakfast', []],
  ['small breakfast', { kcal: 1500, protein: 110, carbs: 150, fat: 48 }, 1500, 'breakfast', []],
  ['cut lunch', left, 1800, 'lunch', ['breakfast']],
  ['snack', { kcal: 850, protein: 75, carbs: 80, fat: 25 }, 1800, 'snack', ['breakfast', 'lunch']],
  ['protein-short dinner', { kcal: 600, protein: 65, carbs: 40, fat: 15 }, 2000, 'dinner', ['breakfast', 'lunch']],
  ['protein-done dinner', { kcal: 700, protein: -5, carbs: 90, fat: 25 }, 2200, 'dinner', ['breakfast', 'lunch']],
  ['tiny dinner', { kcal: 250, protein: 30, carbs: 15, fat: 6 }, 2000, 'dinner', ['breakfast', 'lunch', 'snack']],
  ['bulk dinner', { kcal: 1300, protein: 60, carbs: 170, fat: 38 }, 3200, 'dinner', ['breakfast', 'lunch', 'snack']],
  ['low-carb lunch', { kcal: 1500, protein: 120, carbs: 60, fat: 80 }, 2000, 'lunch', ['breakfast']],
  ['fat used up', { kcal: 500, protein: 45, carbs: 60, fat: -8 }, 2000, 'dinner', ['breakfast', 'lunch', 'snack']],
  ['almost done', { kcal: DONE_KCAL, protein: 3, carbs: 5, fat: 1 }, 2000, 'snack', ['dinner']],
];
for (const [name, l, goal, slot, logged] of SCENES) {
  const n = mealNeed(l, goal, slot, logged);
  const r = run(l, goal, slot, logged);
  ok(r.length > 0, `${name}: has ideas`);
  ok(r.every((i) => i.total.kcal <= l.kcal + 10 && i.total.kcal <= n.kcal * 1.1 + 0.01), `${name}: never over what's left`);
  ok(new Set(r.map((i) => i.id)).size === r.length, `${name}: no repeats`);
  ok(r.every((i) => new Set(i.parts.map((p) => p.name)).size === i.parts.length), `${name}: no food twice in one idea`);
  ok(r.every((i) => near(i.total.kcal, i.parts.reduce((a, p) => a + p.item.kcal, 0)) && near(i.total.protein, i.parts.reduce((a, p) => a + p.item.protein, 0))), `${name}: totals add up`);
  if (name !== 'almost done') ok(r[0].fit === 'great', `${name}: the first idea fits (${r[0].fit})`);
  const groups = r.slice(0, 6).map((i) => i.group);
  if (name !== 'snack' && name !== 'almost done') ok(new Set(groups).size >= 3, `${name}: variety in the first six (${groups})`);
  ok(JSON.stringify(run(l, goal, slot, logged)) === JSON.stringify(r), `${name}: same answer every time`);
}
// Checked by hand: 1 chicken breast (248 kcal, 47 g) + 1 cup rice (205, 4.3) + chopsuey (196, 13)
const cut = run(left, 1800, 'lunch', ['breakfast'])[0];
ok(cut.parts.map((p) => p.name).join() === 'Chicken breast, cooked,White rice, cooked,Chopsuey' && near(cut.total.kcal, 649, 2) && near(cut.total.protein, 63.8, 1), 'lunch by hand: ' + JSON.stringify(cut.total));
ok(run(left, 1800, 'lunch', ['breakfast']).filter((i) => i.parts.some((p) => p.name === 'Chopsuey')).length < 40, 'sides vary');
const snacks = run({ kcal: 850, protein: 75, carbs: 80, fat: 25 }, 1800, 'snack', ['breakfast', 'lunch']).slice(0, 6);
ok(new Set(snacks.flatMap((i) => i.parts.slice(1).map((p) => p.name))).size >= 3, 'fruit varies: ' + snacks.map((i) => i.parts[1]?.name));
ok(run(left, 1800, 'breakfast', []).every((i) => !i.parts.some((p) => p.name.startsWith("McDonald's"))), 'no burgers at breakfast');

// Hidden foods, pregnancy, foods you know
const top = cut.main;
ok(!run(left, 1800, 'lunch', ['breakfast'], { hidden: [top] }).some((i) => i.parts.some((p) => p.name === top)), 'hidden food is gone');
ok(!run(left, 1800, 'lunch', ['breakfast'], { hidden: ['Chopsuey'] }).some((i) => i.parts.some((p) => p.name === 'Chopsuey')), 'hidden as a side too');
const has = (r: ReturnType<typeof run>, n: string) => r.some((i) => i.main === n);
ok(has(run(left, 1800, 'lunch', ['breakfast']), 'Kinilaw na isda') || has(run({ ...left, kcal: 500 }, 1800, 'lunch', []), 'Kinilaw na isda'), 'kinilaw is normally possible');
for (const k of [500, 900, 1400]) ok(!has(run({ ...left, kcal: k }, 1800, 'lunch', ['breakfast'], { care: ['pregnant'] }), 'Kinilaw na isda'), 'no raw fish in pregnancy');
const at = (r: ReturnType<typeof run>, n: string) => r.findIndex((i) => i.main === n);
const known = run(left, 1800, 'lunch', ['breakfast'], { eaten: new Set(['chicken inasal (leg quarter)']) });
ok(at(known, 'Chicken inasal (leg quarter)') < at(run(left, 1800, 'lunch', ['breakfast']), 'Chicken inasal (leg quarter)') && known.find((i) => i.main.startsWith('Chicken inasal'))!.mine, 'foods you eat move up');

// Your recipes, saved meals and past foods
const ing = (n: string, g: number) => fromFood(INGREDIENTS.find((f) => f.name === n)!, g);
const adobo: Recipe = { id: 'a', name: "Mama's adobo", servings: 4, cookedGrams: 800, items: [ing('Chicken breast, skinless, raw', 900), ing('Soy sauce', 80), ing('Cooking oil (vegetable)', 20)] };
const mine = run(left, 1800, 'lunch', ['breakfast'], { recipes: [adobo] });
const m = mine.find((i) => i.id === 'recipe:a')!;
ok(at(mine, "Mama's adobo") < 3 && m.mine && m.parts[0].item.source === 'recipe' && m.parts.some((p) => p.name === 'White rice, cooked'), 'recipe comes first, with rice: ' + at(mine, "Mama's adobo"));
ok(!run(left, 1800, 'lunch', ['breakfast'], { recipes: [{ ...adobo, name: 'Protein shake' }] }).find((i) => i.id === 'recipe:a')?.parts.some((p) => p.name === 'White rice, cooked'), 'no rice with a shake');
const meal = { id: 'm', name: 'Gym lunch', items: [foodItem(food('Chicken breast, cooked'), 150), foodItem(food('White rice, cooked'), 237)] };
const sm = run(left, 1800, 'lunch', ['breakfast'], { meals: [meal] }).find((i) => i.id === 'meal:m')!;
ok(sm.title === 'Gym lunch' && sm.parts.length === 2 && sm.main === 'Gym lunch', 'saved meal as it is');
ok(!run(left, 1800, 'lunch', ['breakfast'], { meals: [meal], hidden: ['Gym lunch'] }).some((i) => i.id === 'meal:m'), 'saved meal can be hidden');
const photo = { ...foodItem(food('Chicken breast, cooked'), 200), name: 'Carinderia chicken', source: 'photo', slot: 'dinner' };
ok(run(left, 1800, 'lunch', ['breakfast'], { recent: [photo] }).some((i) => i.main === 'Carinderia chicken'), 'a past dinner can be lunch');
ok(!run(left, 1800, 'breakfast', [], { recent: [photo] }).some((i) => i.main === 'Carinderia chicken'), 'but not breakfast');

// When the day is done
const light = lightFits({ eaten: new Set(), hidden: [], avoid: [], sodiumToday: 1500 });
ok(light.length >= 4 && light.every((i) => i.total.kcal <= 132.1), 'light ideas are light');

// Once a macro is reached
const goals: Need = { kcal: 2200, protein: 150, carbs: 250, fat: 65 };
const key = (l: Need, g = goals) => { const r = reached(l, g); return r && `${r.done}>${r.missing}`; };
ok(key({ kcal: 900, protein: 60, carbs: 100, fat: 25 }) === null, 'nothing reached yet');
ok(key({ kcal: 600, protein: 7.5, carbs: 100, fat: 20 }) === 'protein>carbs,fat' && key({ kcal: 600, protein: 7.6, carbs: 100, fat: 20 }) === null, 'reached from 95%');
ok(key({ kcal: 500, protein: 60, carbs: -30, fat: 28 }) === 'carbs>protein,fat' && key({ kcal: 300, protein: 0, carbs: 0, fat: 33 }) === 'protein,carbs>fat', 'over counts as reached');
ok(key({ kcal: 59, protein: 0, carbs: 50, fat: 10 }) === null && key({ kcal: -200, protein: 0, carbs: 50, fat: 10 }) === null, 'no calories left: nothing to push');
ok(key({ kcal: 300, protein: 0, carbs: 0, fat: 0 }) === null && key({ kcal: 100, protein: 0, carbs: 11, fat: 4 }) === null, 'nothing useful left to fill');
ok(key({ kcal: 500, protein: 60, carbs: 0, fat: 30 }, { ...goals, carbs: 0 }) === null, 'a target of 0 is never "reached"');
const said = (l: Need, gentle = false) => { const t = reachedText(reached(l, goals)!, l, gentle); return `${t.title}|${t.text}`; };
ok(said({ kcal: 300, protein: 0, carbs: 50, fat: 10 }) === 'Protein reached 💪|You still have 50 g carbs and 10 g fat. See what fits.', 'message: ' + said({ kcal: 300, protein: 0, carbs: 50, fat: 10 }));
ok(said({ kcal: 150, protein: 0, carbs: 90, fat: 20 }) === 'Protein reached 💪|You have 150 kcal left, best spent on carbs and fat. See what fits.', 'calories come first');
ok(said({ kcal: 500, protein: 60, carbs: -5, fat: 28 }).startsWith('Carbs reached|'), 'only protein gets the arm');
ok(!/reached|💪|\d/.test(said({ kcal: 300, protein: 0, carbs: 50, fat: 10 }, true)), 'gentle: no numbers or cheering');

const LAST: MealSlot[] = ['breakfast', 'lunch', 'snack', 'dinner'];
const after = (l: Need, slot: MealSlot, extra: Partial<FitInput> = {}) => run(l, 2200, slot, LAST.filter((m) => m !== slot), { goals, ...extra });
for (const [name, l, slot, most] of [
  ['protein, dinner', { kcal: 600, protein: 0, carbs: 100, fat: 20 }, 'dinner', 'cf'],
  ['protein, lunch', { kcal: 700, protein: -20, carbs: 100, fat: 32 }, 'lunch', 'cf'],
  ['protein, breakfast', { kcal: 500, protein: 0, carbs: 80, fat: 18 }, 'breakfast', 'cf'],
  ['protein, snack', { kcal: 300, protein: 0, carbs: 50, fat: 10 }, 'snack', 'cf'],
  ['carbs, dinner', { kcal: 500, protein: 60, carbs: 0, fat: 28 }, 'dinner', 'pf'],
  ['fat, dinner', { kcal: 500, protein: 45, carbs: 80, fat: 0 }, 'dinner', 'pc'],
  ['protein and carbs, snack', { kcal: 180, protein: 0, carbs: 0, fat: 20 }, 'snack', 'f'],
  ['protein and fat, dinner', { kcal: 320, protein: -10, carbs: 80, fat: -3 }, 'dinner', 'c'],
  ['carbs and fat, snack', { kcal: 160, protein: 40, carbs: 0, fat: 0 }, 'snack', 'p'],
  ['little left', { kcal: 150, protein: 0, carbs: 90, fat: 20 }, 'snack', 'cf'],
] as [string, Need, MealSlot, string][]) {
  const r = after(l, slot);
  ok(r.length >= 3 && r.every((i) => i.total.kcal <= l.kcal + 10), `${name} reached: ${r.length} ideas, within the calories left`);
  // What the first ideas are made of, in calories
  for (const i of r.slice(0, 3)) {
    const filled = (most.includes('p') ? i.total.protein * 4 : 0) + (most.includes('c') ? i.total.carbs * 4 : 0) + (most.includes('f') ? i.total.fat * 9 : 0);
    ok(filled >= i.total.kcal * 0.7, `${name} reached: ${i.parts.map((p) => p.name).join(' + ')} is mostly what's missing`);
  }
}
const pro = { kcal: 300, protein: 0, carbs: 50, fat: 10 };
const yogurt = after(pro, 'snack').find((i) => i.main === 'Greek yogurt, nonfat plain' && i.parts.length === 1);
ok(!yogurt || yogurt.fit !== 'great', 'plain yogurt is no great fit once protein is done');
ok(after({ kcal: 600, protein: 0, carbs: 100, fat: 20 }, 'dinner').slice(0, 3).every((i) => i.parts.some((p) => p.name === 'White rice, cooked')), 'dinner is still a meal, not a snack');
ok(!after(pro, 'snack', { avoid: ['milk', 'peanut', 'treenut'] }).some((i) => i.parts.some((p) => /Milk|cheese|Peanut|Almond|Pili|Cashew/.test(p.name))), 'filters still count');
ok(!after(pro, 'snack', { hidden: ['Apple'] }).some((i) => i.parts.some((p) => p.name === 'Apple')), 'hidden foods stay hidden');
ok(JSON.stringify(run(left, 1800, 'lunch', ['breakfast'], { goals: { kcal: 1800, protein: 150, carbs: 180, fat: 60 } })) === JSON.stringify(run(left, 1800, 'lunch', ['breakfast'])), 'nothing changes before that');
ok(JSON.stringify(lightFits({ eaten: new Set(), hidden: [], avoid: [], sodiumToday: 1500, goals: { ...goals, fat: 100 } } as Parameters<typeof lightFits>[0])) === JSON.stringify(light), 'light ideas ignore the targets');
const rl = { kcal: 300, protein: 0, carbs: 50, fat: 10 };
const rn = fitNotes({ total: { kcal: 250, protein: 4, carbs: 27, fat: 10, sodium: 50 } }, rl, rl, 500, reached(rl, goals));
ok(rn.join('|') === 'Covers the 10 g fat you have left|Adds 27 of the 50 g carbs you have left', 'reached notes: ' + rn.join('|'));

// Notes
const notes = fitNotes({ total: { kcal: 600, protein: 40, carbs: 80, fat: 30, sodium: 1500 } }, need, { kcal: 600, protein: 50, carbs: 60, fat: 18 }, 900);
ok(notes.join('|') === '40 of the 50 g protein you need|12 g over today’s fat|20 g over today’s carbs|Salty: brings today to 2,400 mg sodium', 'notes: ' + notes.join('|'));
ok(fitNotes({ total: { ...need, sodium: null } }, need, need, 900).join() === 'Covers the 50 g protein you need', 'unknown sodium says nothing');
ok(cleanHidden(['a', 'a', 3, '', null]).join() === 'a' && cleanHidden('x').length === 0, 'hidden list is cleaned');

console.log(`${pass}/${pass + fail}`);
