import { AVOID, checkAvoid, cleanAvoid, EXTRA_NAMES, labelOf, type Avoid } from '@/data/contains';
import { FOODS } from '@/data/foods';
import { INGREDIENTS } from '@/data/ingredients';
import { describeData } from '@/lib/coachAi';
import { findFits, lightFits, mealNeed, type FitInput, type MealSlot } from '@/lib/fits';
import { foodItem } from '@/lib/meals';
import { fromFood, type Recipe } from '@/lib/recipes';
let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const KEYS = AVOID.map((a) => a.key);
const has = (n: string, k: Avoid) => !!labelOf(n)?.has(k);

// Every food is labeled, with known labels only
for (const f of [...FOODS, ...INGREDIENTS]) {
  const l = labelOf(f.name);
  ok(!!l && [...l].every((k) => KEYS.includes(k)), 'labeled: ' + f.name);
  if (!l) continue;
  ok(!(l.has('pork') || l.has('beef')) || l.has('meat'), 'pork and beef are meat: ' + f.name);
}
for (const n of EXTRA_NAMES) ok(FOODS.some((f) => f.name === n), 'extra label for a real dish: ' + n);
// A second opinion: when the name or its search words say what it is, the label must agree
const SAYS: [RegExp, Avoid][] = [
  [/\bpork\b|baboy|liempo|chicharon|tocino|longganisa|lechon(?! manok)|\blard\b/, 'pork'], [/\bbeef\b|\bbaka\b/, 'beef'], [/chicken|manok|kambing/, 'meat'],
  [/\bfish\b|\bisda\b|bangus|tilapia|\btuna\b|salmon|sardin/, 'fish'], [/shrimp|hipon|pusit|squid|\bcrab|mussel/, 'shellfish'], [/\begg\b|itlog/, 'egg'],
  [/\bmilk\b(?! chocolate)|cheese|yogurt|\bbutter\b|condensed|gatas/, 'milk'], [/peanut|\bmani\b/, 'peanut'], [/almond(?!iga)|cashew|\bpili\b/, 'treenut'], [/\bsoy\b|tofu|tokwa/, 'soy'],
  [/\bbread\b|tinapay|\bpasta\b|flour, all|burger|pizza|spaghetti/, 'wheat'],
];
const NOT_REALLY: Record<string, Avoid[]> = { 'Coconut milk, canned': ['milk'], 'Ginataang manok': ['milk'], 'Peanut butter': ['milk'] };
for (const f of [...FOODS, ...INGREDIENTS]) {
  const words = `${f.name} ${f.aliases ?? ''}`.toLowerCase();
  for (const [re, k] of SAYS) if (re.test(words) && !NOT_REALLY[f.name]?.includes(k)) ok(has(f.name, k), `"${f.name}" sounds like ${k}`);
}
// The easy-to-miss ones
for (const [n, k] of [['Beef kaldereta', 'pork'], ['Kalderetang kambing', 'pork'], ['Pinakbet', 'pork'], ['Ginisang monggo', 'pork'], ['Laing', 'shellfish'], ['Kare-kare', 'peanut'], ['Kare-kare', 'shellfish'], ['Balbacua', 'pork'], ['Chicken sopas', 'pork'], ['Carbonara, Filipino style', 'pork'], ['Hopia monggo', 'pork'], ['Chicken adobo', 'wheat'], ['Chicken adobo', 'soy'], ['Tuna, canned in water', 'soy'], ['Whey protein powder', 'milk'], ['Java rice', 'milk'], ['Chicken tinola', 'fish'], ['Leche flan', 'egg'], ['Siopao asado', 'pork']] as [string, Avoid][]) ok(has(n, k), `${n} has ${k}`);
for (const [n, k] of [['White rice, cooked', 'wheat'], ['Lechon manok (roast chicken)', 'pork'], ['Chicken adobo', 'pork'], ['Grilled bangus (inihaw)', 'soy'], ['Biko', 'milk'], ['Banana', 'wheat']] as [string, Avoid][]) ok(!has(n, k), `${n} has no ${k}`);

// Foods we don't know: go by the name, and say so
for (const [n, k] of [['Spicy PORK ramen', 'pork'], ['Bacon and egg', 'pork'], ['Bacon and egg', 'meat'], ['Lechon belly', 'pork'], ['Hotdog on stick', 'pork'], ['Cheeseburger deluxe', 'beef'], ['Cheeseburger deluxe', 'milk'], ['Kimchi jjigae with tuna', 'fish'], ['Garlic prawns', 'shellfish'], ['Cashew cookies', 'treenut'], ['Beef mami special', 'wheat'], ['Seafood pasta', 'shellfish'], ['Chocolate bar', 'milk'], ['Adobo flakes', 'soy']] as [string, Avoid][]) ok(checkAvoid([n], [k]).clash, `"${n}" → ${k}`);
ok(!checkAvoid(['Eggplant stew'], ['egg']).clash && !checkAvoid(['Butternut soup'], ['treenut']).clash && !checkAvoid(['Litson manok ni Aling'], ['pork']).clash, 'no silly matches');
ok(checkAvoid(['Mystery stew'], ['pork']).unsure && !checkAvoid(['Mystery stew'], ['pork']).clash && !checkAvoid(['Mystery stew'], []).unsure, 'unknown food is unsure only with filters on');
ok(!checkAvoid(['Banana'], ['pork']).unsure, 'listed food is sure');

// Suggestions never contain what's avoided, at every meal, and there's still something to eat
const base: Omit<FitInput, 'left' | 'need' | 'slot'> = { eaten: new Set(), recent: [], recipes: [], meals: [], hidden: [], avoid: [], sodiumToday: 500 };
const left = { kcal: 1600, protein: 120, carbs: 170, fat: 50 };
const run = (slot: MealSlot, avoid: Avoid[], extra: Partial<FitInput> = {}) => findFits({ ...base, left, need: mealNeed(left, 2000, slot, []), slot, avoid, ...extra });
const SETS: Avoid[][] = [...KEYS.map((k) => [k]), ['pork', 'shellfish'], ['meat', 'fish', 'shellfish'], ['fish', 'shellfish'], ['milk', 'egg'], ['soy', 'wheat'], ['meat', 'fish', 'shellfish', 'egg', 'milk'], KEYS];
for (const avoid of SETS) {
  for (const slot of ['breakfast', 'lunch', 'snack', 'dinner'] as MealSlot[]) {
    const r = run(slot, avoid);
    ok(r.every((i) => i.parts.every((p) => avoid.every((k) => !has(p.name, k)))), `${avoid} ${slot}: nothing avoided`);
    if (avoid !== KEYS) ok(r.length >= (avoid.length > 2 || (slot === 'breakfast' && avoid.length > 1) ? 1 : 3), `${avoid} ${slot}: ${r.length} ideas left`);
  }
  ok(lightFits({ ...base, avoid }).every((i) => i.parts.every((p) => avoid.every((k) => !has(p.name, k)))), `${avoid}: light ideas too`);
}
ok(run('lunch', []).some((i) => i.parts.some((p) => has(p.name, 'pork'))), 'without the filter pork is suggested');

// Your own food follows the filters too
const ing = (n: string, g: number) => fromFood(INGREDIENTS.find((f) => f.name === n)!, g);
const rec = (name: string, items: Recipe['items']): Recipe => ({ id: 'r', name, servings: 2, cookedGrams: null, items });
const chicken = ing('Chicken breast, skinless, raw', 400);
const mine = (r: Recipe, avoid: Avoid[]) => run('lunch', avoid, { recipes: [r] }).find((i) => i.id === 'recipe:r');
ok(!!mine(rec('Ulam ni Mama', [chicken, ing('Ground pork, raw', 50)]), []) && !mine(rec('Ulam ni Mama', [chicken, ing('Ground pork, raw', 50)]), ['pork']), 'pork inside a recipe');
ok(!mine(rec('Pork stew', [chicken]), ['pork']), 'recipe name counts');
ok(mine(rec('Ulam ni Mama', [chicken]), ['pork'])?.unsure === false, 'all ingredients known: sure');
ok(mine(rec('Ulam ni Mama', [chicken, { ...chicken, name: 'Secret sauce', grams: 20 }]), ['pork'])?.unsure === true, 'unknown ingredient: check it');
const item = (n: string, g: number) => foodItem(FOODS.find((f) => f.name === n)!, g);
const meals = [{ id: 'm', name: 'Usual lunch', items: [item('Pork tenderloin, cooked', 220), item('White rice, cooked', 280)] }];
ok(run('lunch', [], { meals }).some((i) => i.id === 'meal:m') && !run('lunch', ['pork'], { meals }).some((i) => i.id === 'meal:m'), 'saved meal');
const bowl = { ...item('Chicken breast, cooked', 200), kcal: 740, protein: 56, carbs: 80, fat: 22, slot: 'lunch' };
const recent = [{ ...bowl, name: 'Pork rice bowl' }, { ...bowl, name: 'Canteen lunch' }];
ok(['Pork rice bowl', 'Canteen lunch'].every((n) => run('lunch', [], { recent }).some((i) => i.main === n && !i.unsure)), 'past foods without filters');
const rr = run('lunch', ['pork'], { recent });
ok(!rr.some((i) => i.main === 'Pork rice bowl') && rr.find((i) => i.main === 'Canteen lunch')?.unsure === true, 'past foods');

ok(cleanAvoid(['milk', 'pork', 'x', 'pork']).join() === 'pork,milk' && cleanAvoid({}).length === 0, 'stored filters are cleaned');
const told = (avoid?: Avoid[]) => describeData({ now: new Date(), goals: { kcal: 2000, protein: 150, carbs: 200, fat: 60 }, today: [], week: [], profile: null, weights: [], supplements: [], avoid });
ok(told(['pork', 'treenut']).includes('They avoid (diet, faith or allergy): pork, tree nuts.') && !told([]).includes('They avoid') && !told().includes('They avoid'), 'the coach is told');

console.log(`${pass}/${pass + fail}`);
