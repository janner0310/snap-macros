import { FOODS, searchFoods, searchIngredients } from '@/data/foods';
import { INGREDIENTS } from '@/data/ingredients';
import { readMicros } from '@/lib/micros';
import { cleanRecipes, fromFood, fromHand, productFood, recipeEntry, recipeProblem, recipeTotals, servingGrams, tooBig, type Recipe } from '@/lib/recipes';
let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const near = (a: number | null | undefined, b: number, d = 0.06) => a != null && Math.abs(a - b) <= d;
const ing = (name: string, grams: number) => fromFood(INGREDIENTS.find((f) => f.name === name)!, grams);

// Ingredient data
// USDA's own numbers don't follow 4/4/9 here: vinegar's calories come from acid, and lime and
// moringa use lower factors. Eggplant's fiber and sugar were measured apart from its carbs.
const USDA_ODD = new Set(['Vinegar, white', 'Lime, raw', 'Moringa leaves (malunggay), raw', 'Cocoa powder, unsweetened']);
const names = new Set<string>(FOODS.map((f) => f.name));
for (const f of INGREDIENTS) {
  ok(!names.has(f.name), 'unique name ' + f.name); names.add(f.name);
  const calc = f.protein * 4 + f.carbs * 4 + f.fat * 9;
  // USDA uses food-specific factors (and counts fiber as carbs), so vegetables can sit well below 4/4/9.
  ok(USDA_ODD.has(f.name) || Math.abs(calc - f.kcal) <= Math.max(16, f.kcal * 0.15), `macros≈kcal ${f.name}: ${f.kcal} vs ${calc.toFixed(0)}`);
  ok(f.protein + f.carbs + f.fat <= 100.5, 'macros fit in 100 g: ' + f.name);
  ok((f.fiber ?? 0) + (f.sugar ?? 0) <= f.carbs + (f.name === 'Eggplant, raw' ? 0.7 : 0.6), 'fiber+sugar ≤ carbs: ' + f.name);
  ok(f.serving > 0 && !!f.servingLabel, 'serving ' + f.name);
}

// Search
const first = (q: string) => searchIngredients(q)[0]?.name;
for (const [q, n] of [['toyo', 'Soy sauce'], ['suka', 'Vinegar, white'], ['bawang', 'Garlic, raw'], ['asin', 'Salt'], ['gata', 'Coconut milk, canned'], ['sitaw', 'String beans (sitaw), raw'], ['liempo', 'Pork belly (liempo), raw'], ['cooking oil', 'Cooking oil (vegetable)']]) ok(first(q) === n, `"${q}" → ${first(q)}`);
ok(searchIngredients('olive oil')[0]?.name === 'Olive oil', 'food list is searched too');
ok(searchIngredients('') === INGREDIENTS && searchFoods('') === FOODS, 'empty search');
ok(!searchFoods('toyo').some((f) => f.name === 'Soy sauce') && searchFoods('manok').every((f) => !f.name.endsWith(', raw')), 'raw ingredients stay out of Add food');
const product = productFood({ barcode: '1', name: 'Sinigang mix', brand: 'Knorr', kcal: 250, protein: 5, carbs: 50, fat: 1, serving: null, servingLabel: '', source: 'manual', fetchedAt: 1, sodium: 20000, micros: '{"iron":2}' });
ok(product.serving === 100 && product.servingLabel === '100 g' && product.micros?.iron === 2 && product.fiber === undefined, 'product shape');
ok(searchIngredients('knorr', [product])[0] === product, 'scanned products are found by brand');

// Adobo: 1 kg pork, 80 g soy sauce, 60 g vinegar, 14 g oil, 4 servings
const adobo: Recipe = { id: 'a', name: 'Adobo', servings: 4, cookedGrams: null, items: [ing('Pork shoulder (kasim), raw', 1000), ing('Soy sauce', 80), ing('Vinegar, white', 60), ing('Cooking oil (vegetable)', 14)] };
const t = recipeTotals(adobo.items);
ok(t.grams === 1154 && near(t.kcal, 2360 + 42.4 + 10.8 + 123.76), 'totals kcal ' + t.kcal);
ok(near(t.sodium, 650 + 4392 + 1.2) && t.partial.length === 0, 'sodium ' + t.sodium);
const one = recipeEntry(adobo, 1);
ok(near(one.kcal, 634.2) && near(one.protein, (172 + 6.512) / 4) && near(one.grams, 288.5) && one.source === 'recipe' && one.name === 'Adobo', 'one serving ' + JSON.stringify(one));
ok(one.sodium === 1261 && near(readMicros(one.micros).cholesterol, 178, 1), 'one serving extras ' + one.sodium + one.micros);
const two = recipeEntry(adobo, 2), half = recipeEntry(adobo, 0.5);
ok(near(two.kcal, 1268.5, 0.11) && near(half.kcal, 317.1), 'two and half');
ok(near(recipeEntry(adobo, 4).kcal, t.kcal), 'all servings = the pot');

// Cooked weight changes the grams of a serving, never its calories
const cooked = { ...adobo, cookedGrams: 800 };
ok(servingGrams(cooked) === 200 && recipeEntry(cooked, 1).kcal === one.kcal && recipeEntry(cooked, 1).grams === 200, 'cooked weight');
ok(near(recipeEntry(cooked, 150 / servingGrams(cooked)).kcal, (t.kcal * 150) / 800), 'log 150 g of the cooked dish');

// By hand: numbers are for the amount used; unknown stays unknown but doesn't hide what is known
const hand = fromHand({ name: ' Mix ', grams: 40, kcal: 100, protein: 2, carbs: 20, fat: 1, sodium: null });
ok(hand.name === 'Mix' && near(hand.kcal, 250) && near(recipeTotals([hand]).kcal, 100) && recipeTotals([hand]).sodium === null, 'by hand');
const mixed = recipeTotals([...adobo.items, hand]);
ok(near(mixed.sodium, t.sodium!) && mixed.partial.join() === 'fiber,sugar,sodium', 'partial ' + mixed.partial);
ok(recipeEntry({ ...adobo, items: [hand] }, 1).micros === null && recipeEntry({ ...adobo, items: [hand] }, 1).sodium === null, 'nothing known');
ok(near(recipeTotals([{ ...ing('Salt', 1), grams: 10 }]).sodium, 3875), 'changing an amount keeps precision');

// Checks
const bad = (p: Partial<Recipe>) => recipeProblem({ ...adobo, ...p });
ok(bad({}) === null, 'valid ' + bad({}));
ok(!!bad({ name: ' ' }) && !!bad({ items: [] }) && !!bad({ servings: 0 }) && !!bad({ servings: 101 }) && !!bad({ cookedGrams: 60000 }), 'errors');
ok(bad({ items: [{ ...adobo.items[0], grams: 0 }] })!.includes('Pork shoulder') && bad({ items: [{ ...adobo.items[0], grams: 9000 }] })!.includes('too heavy'), 'ingredient grams');
ok(bad({ items: [ing('Pork belly (liempo), raw', 1500)], servings: 1 })!.startsWith('One serving is too big'), 'serving too big');
ok(tooBig(recipeEntry(adobo, 10)) && !tooBig(one), 'tooBig');

// Stored JSON
const back = cleanRecipes(JSON.parse(JSON.stringify([adobo, cooked])));
ok(back.length === 2 && recipeEntry(back[0], 1).kcal === one.kcal && back[1].cookedGrams === 800, 'round trip');
const dirty = cleanRecipes([null, { id: 1, items: [hand] }, { id: 'x', items: [] }, { id: 'y', servings: -2, cookedGrams: 'z', items: [{ name: 'A', grams: 10, kcal: 'x', sodium: -1, micros: { iron: 1, nope: 2 } }, { name: 'B', grams: 0 }, { grams: 5 }] }]);
ok(dirty.length === 1 && dirty[0].servings === 1 && dirty[0].cookedGrams === null && dirty[0].name === 'Recipe' && dirty[0].items.length === 1, 'clean ' + JSON.stringify(dirty));
ok(dirty[0].items[0].kcal === 0 && dirty[0].items[0].sodium === null && Object.keys(dirty[0].items[0].micros).join() === 'iron', 'clean item');
ok(cleanRecipes('x').length === 0, 'not a list');
console.log(`${pass}/${pass + fail}`);
