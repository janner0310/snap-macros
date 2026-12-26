// "What fits my macros?": finds foods and portions that match what's left of today's targets.
// Pure, no I/O.
//
// A meal gets its usual share of what's left, so lunch leaves room for dinner. Then every main is
// tried in several portions, with and without rice and vegetables, and the closest match is kept.
// Protein counts most, then calories, then not going over on fat and carbs. Once a macro is
// reached, foods that fill the missing ones move up.
import { checkAvoid, type Avoid } from '@/data/contains';
import { FOODS, type Food } from '@/data/foods';
import {
  BREAKFAST_MAINS,
  BREAKFAST_PLATES,
  CARBY,
  FATTY,
  FRUITS,
  HAS_VEGETABLES,
  LEAN,
  MAINS,
  NOT_WHEN_PREGNANT,
  PLATES,
  ROOTS,
  SANDWICH_MAINS,
  SNACK_MAINS,
  SNACKS,
  VEGETABLES,
  type Group,
} from '@/data/pairings';
import { SODIUM_LIMIT } from '@/lib/coach';
import { foodItem, mealTotals, type MealItem, type SavedMeal } from '@/lib/meals';
import type { Care } from '@/lib/plan';
import { recipeEntry, tooBig, type Recipe } from '@/lib/recipes';

export type Need = { kcal: number; protein: number; carbs: number; fat: number };
export type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';
export const MEAL_SLOTS: MealSlot[] = ['breakfast', 'lunch', 'snack', 'dinner'];

/** Fewer calories left than this means the day's food is done. */
export const DONE_KCAL = 60;
/** When there's a lot left, one meal is sized for this share of the day's calories. */
const BIGGEST_MEAL = 0.6;
const SHARE: Record<MealSlot, number> = { breakfast: 0.25, lunch: 0.35, snack: 0.1, dinner: 0.3 };

/** The meal to plan: the one for this time of day, or the next one that has nothing logged yet. */
export function nextMeal(now: MealSlot, logged: string[]): MealSlot {
  return MEAL_SLOTS.slice(MEAL_SLOTS.indexOf(now)).find((m) => !logged.includes(m)) ?? 'snack';
}

/** The meals after this one that still need food. */
export const mealsAfter = (slot: MealSlot, logged: string[]) => MEAL_SLOTS.slice(MEAL_SLOTS.indexOf(slot) + 1).filter((m) => !logged.includes(m));

/**
 * What this meal should provide: its share of what's left, or all of it with `everything`.
 * `capped` is true when what's left is more than one meal should hold.
 */
export function mealNeed(left: Need, goalKcal: number, slot: MealSlot, logged: string[], everything = false): Need & { capped: boolean } {
  const later = everything ? 0 : mealsAfter(slot, logged).reduce((a, m) => a + SHARE[m], 0);
  let f = SHARE[slot] / (SHARE[slot] + later);
  const most = goalKcal * BIGGEST_MEAL;
  // Only when a real amount would be left over, not the last few bites.
  const capped = left.kcal * f > most * 1.15;
  if (capped) f = most / left.kcal;
  // Never plan a crumb: a small snack is at least 100 kcal, if there's that much left.
  else if (left.kcal * f < 100) f = Math.min(1, 100 / Math.max(1, left.kcal));
  const part = (v: number) => Math.max(0, v) * f;
  return { kcal: part(left.kcal), protein: part(left.protein), carbs: part(left.carbs), fat: part(left.fat), capped };
}

// --- When a macro is reached ---

export type Macro = 'protein' | 'carbs' | 'fat';
const MACROS: Macro[] = ['protein', 'carbs', 'fat'];
const KCAL: Record<Macro, number> = { protein: 4, carbs: 4, fat: 9 };
/** Less than this many grams left isn't worth looking for food. */
const LITTLE: Record<Macro, number> = { protein: 8, carbs: 12, fat: 5 };

/** `done`: macros at 95% of their target or more. `missing`: the ones that still have room. */
export type Reached = { done: Macro[]; missing: Macro[] };

/** Null until a macro is reached, and when there's nothing useful left to fill or no calories for it. */
export function reached(left: Need, goals: Need): Reached | null {
  if (left.kcal < DONE_KCAL) return null;
  const done = MACROS.filter((k) => goals[k] > 0 && left[k] <= goals[k] * 0.05);
  const missing = MACROS.filter((k) => !done.includes(k) && left[k] >= LITTLE[k]);
  return done.length && missing.length ? { done, missing } : null;
}

/** "protein, carbs and fat" */
const listed = (x: string[]) => (x.length > 1 ? `${x.slice(0, -1).join(', ')} and ${x[x.length - 1]}` : x[0]);
export const macroList = (m: Macro[]) => listed(m);

/** What Today says once a macro is reached. `gentle` leaves out the cheering. */
export function reachedText({ done, missing }: Reached, left: Need, gentle = false): { title: string; text: string } {
  if (gentle) return { title: 'What fits my macros?', text: `Ideas with ${macroList(missing)} for the rest of today` };
  const names = macroList(done);
  const title = `${names[0].toUpperCase()}${names.slice(1)} reached${done.includes('protein') ? ' 💪' : ''}`;
  // Calories come first: don't promise grams that don't fit in what's left.
  const fits = missing.reduce((a, k) => a + left[k] * KCAL[k], 0) <= left.kcal * 1.15;
  const text = fits
    ? `You still have ${listed(missing.map((k) => `${Math.round(left[k])} g ${k}`))}. See what fits.`
    : `You have ${Math.round(left.kcal).toLocaleString('en-US')} kcal left, best spent on ${macroList(missing)}. See what fits.`;
  return { title, text };
}

// --- Portions ---

const FRACTION: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' };
/** 1.5 → "1½" */
const count = (n: number) => {
  const whole = Math.floor(n);
  const rest = FRACTION[String(n - whole)] ?? '';
  return `${whole || !rest ? whole : ''}${rest}`;
};
const NOUN = /\b(serving|cup|piece|slice|egg|white|breast|thigh|fillet|stick|plate|bowl|scoop|can|pack|block|burger|sandwich|meal|roll|wedge|fruit|glass|chicken|avocado)(e?s)?\b/;
/** Things you don't eat half of. */
const WHOLE = /\b(piece|slice|egg|white|stick|burger|sandwich|meal|roll|can|pack|fruit|fish|thigh|paa)(e?s)?\b/;

/** "1 cup" × 1.5 → "1½ cups"; "2 pieces" × 0.5 → "1 piece". Null when the amount would be odd, like ⅜. */
export function portionText(label: string, mult: number): string | null {
  const m = label.match(/^(\d+)(?:\/(\d+))?\s+(.+)$/);
  if (!m) return mult === 1 ? label : null;
  const start = Number(m[1]) / Number(m[2] ?? 1);
  const n = Math.round(start * mult * 1000) / 1000;
  if (/^(g|oz)\b/.test(m[3])) return mult === 1 ? label : `${Math.round(n * 10) / 10} ${m[3].split(' ')[0]}`;
  if (n * 4 !== Math.floor(n * 4) || (!m[2] && WHOLE.test(m[3]) && n !== Math.floor(n))) return null;
  if (mult === 1) return `${count(n)} ${m[3]}`;
  // A note such as "(2 pcs)" is only true for the usual portion.
  const rest = m[3].replace(/\s*\(.*?\)/, '');
  return `${count(n)} ${rest.replace(NOUN, (_, noun: string) => (n > 1 ? noun + (/(s|ch)$/.test(noun) ? 'es' : 's') : noun))}`;
}

export type Part = { name: string; amount: string; item: MealItem };
type Size = Part & {
  mult: number;
  /** A small cost for unusual portions. */
  effort: number;
  v: Need & { fiber: number };
};

const sized = (name: string, amount: string, item: MealItem, mult: number): Size => ({
  name,
  amount,
  item,
  mult,
  effort: 0.05 * Math.abs(Math.log2(mult)),
  v: { kcal: item.kcal, protein: item.protein, carbs: item.carbs, fat: item.fat, fiber: item.fiber ?? 0 },
});

/** Every sensible portion of a food, from about half to twice the usual one. */
export function portions(f: Food, max = 2): Size[] {
  const n = Number(f.servingLabel.match(/^(\d+) /)?.[1] ?? 1);
  const small = f.serving / n <= 60; // eggs, bread and small pieces: up to 4
  const mults =
    WHOLE.test(f.servingLabel) && !/^\d+\/\d/.test(f.servingLabel)
      ? Array.from({ length: Math.floor(Math.max(n * Math.min(max, 2), max > 1 && small ? 4 : 0)) }, (_, i) => (i + 1) / n).filter((x) => x >= 0.5)
      : [0.5, 1, 1.5, 2, 2.5, 3].filter((x) => x <= max);
  return mults.flatMap((x) => {
    const amount = portionText(f.servingLabel, x);
    return amount ? [sized(f.name, amount, foodItem(f, Math.round(f.serving * x * 10) / 10), x)] : [];
  });
}

// --- Scoring ---

const over = (v: number, need: number, floor: number) => Math.max(0, v - need) / Math.max(need, floor);

/** How far a meal is from what's needed: 0 is perfect. */
export function misfit(x: Need, need: Need) {
  const gap = Math.abs(need.kcal - x.kcal) / need.kcal;
  const short = Math.max(0, need.protein - x.protein) / Math.max(need.protein, 15);
  return gap + 1.6 * short + 0.8 * Math.min(1.5, over(x.fat, need.fat, 12)) + 0.5 * Math.min(1.5, over(x.carbs, need.carbs, 30)) + 0.1 * over(x.protein, need.protein, 30);
}

/** How much of each missing macro this meal can hold: never more than its calories allow. */
function room(need: Need, r: Reached): Need {
  const kcal = r.missing.reduce((a, k) => a + need[k] * KCAL[k], 0);
  const f = kcal > need.kcal ? need.kcal / kcal : 1;
  return { kcal: need.kcal, protein: need.protein * f, carbs: need.carbs * f, fat: need.fat * f };
}

/** Extra cost once a macro is reached: too little of what's missing, or lots more protein. */
function offTrack(x: Need, need: Need, r: Reached) {
  const want = room(need, r);
  let c = 0;
  for (const k of r.missing) if (k !== 'protein') c += 0.7 * (Math.max(0, want[k] - x[k]) / Math.max(want[k], k === 'fat' ? 5 : 12));
  // More protein is fine, it just isn't what's missing.
  if (r.done.includes('protein')) c += 0.7 * Math.min(1.5, Math.max(0, x.protein - need.protein) / Math.max(15, need.kcal * 0.05));
  return c;
}

/** With a macro reached, a great fit also fills most of what's missing and isn't mainly protein again. */
function fills(x: Need, need: Need, r: Reached) {
  const want = room(need, r);
  return r.missing.every((k) => x[k] >= want[k] * 0.6) && (!r.done.includes('protein') || (x.protein - need.protein) * 4 <= x.kcal * 0.2);
}

export type Fit = 'great' | 'good' | 'close';
export function fitOf(x: Need, need: Need, r: Reached | null = null): Fit {
  const great =
    (!r || fills(x, need, r)) &&
    Math.abs(need.kcal - x.kcal) <= Math.max(50, need.kcal * 0.15) &&
    x.protein >= need.protein * 0.88 - 1 &&
    x.fat <= need.fat + Math.max(4, need.fat * 0.15) &&
    x.carbs <= need.carbs + Math.max(10, need.carbs * 0.15);
  return great ? 'great' : misfit(x, need) + (r ? offTrack(x, need, r) : 0) < 0.6 ? 'good' : 'close';
}

export type Idea = {
  id: string;
  /** Set for your own recipes and saved meals. */
  title: string | null;
  /** The food "Not for me" hides. */
  main: string;
  group: string;
  /** Your recipe, saved meal, or something you've logged before. */
  mine: boolean;
  /** Filters are on, and part of this isn't in our lists, so we can't promise it's free of them. */
  unsure: boolean;
  parts: Part[];
  total: Need & { sodium: number | null };
  fit: Fit;
  score: number;
};

export type FitInput = {
  left: Need;
  need: Need;
  /** Today's targets, to notice when a macro is reached. */
  goals?: Need;
  slot: MealSlot;
  /** Names (lower case) of foods logged before. */
  eaten: Set<string>;
  /** Foods logged before that aren't in the food list (photos, barcodes, typed in). */
  recent: (MealItem & { slot: string })[];
  recipes: Recipe[];
  meals: SavedMeal[];
  hidden: string[];
  /** Foods and allergens to leave out. */
  avoid: Avoid[];
  /** Sodium logged so far today, in mg. */
  sodiumToday: number;
  care?: Care[];
};

const byName = new Map(FOODS.map((f) => [f.name, f]));
const MINE = 0.15;
const isLight = (n: Need) => n.kcal < 300;
const isMealSize = (n: Need) => n.kcal >= 500;

const cached = new Map<string, Size[]>();
/** Portions of a listed food (built once; the food list doesn't change). */
function sizesOf(name: string, max: number) {
  const key = `${name}|${max}`;
  let s = cached.get(key);
  if (!s) cached.set(key, (s = portions(byName.get(name)!, max)));
  return s;
}

export function findFits(input: FitInput): Idea[] {
  const { left, need, slot, eaten, recipes, meals } = input;
  const skip = new Set([...input.hidden, ...(input.care?.includes('pregnant') ? NOT_WHEN_PREGNANT : [])]);
  // Never over what's left today, and not much over this meal's share.
  const most = Math.min(left.kcal + 10, need.kcal * 1.1);
  const r = input.goals ? reached(left, input.goals) : null;
  const saltLeft = Math.max(0, SODIUM_LIMIT - input.sodiumToday);
  // The best version of each main with each side, so the final list can vary the sides.
  const found = new Map<string, Map<string, Idea>>();
  const bestOf = new Map<string, number>();

  /** Raised while trying snack-like picks at a full meal, so rice and ulam come first when they fit. */
  let snackCost = 0;

  // Runs for thousands of combinations: add up and compare first, build the suggestion only if it wins.
  const keep = (main: Size, base: Size | null, side: Size | null, group: string, own?: { id: string; title: string | null; unsure: boolean; rest?: Size[] }) => {
    const v = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
    let salt: number | null = 0;
    let nudge = snackCost;
    let n = 0;
    const add = (p: Size) => {
      v.kcal += p.v.kcal;
      v.protein += p.v.protein;
      v.carbs += p.v.carbs;
      v.fat += p.v.fat;
      v.fiber += p.v.fiber;
      salt = salt == null || p.item.sodium == null ? null : salt + p.item.sodium;
      nudge += p.effort;
      n++;
    };
    add(main);
    if (base) add(base);
    if (side) add(side);
    own?.rest?.forEach(add);
    if (v.kcal > most) return;
    // Small nudges: usual portions, fewer things to prepare, some fiber, not too salty, food you already eat.
    const mine = !!own || eaten.has(main.name.toLowerCase());
    nudge += 0.03 * (n - 1) - 0.01 * Math.min(8, v.fiber) + 0.25 * Math.min(1, Math.max(0, (salt ?? 0) - saltLeft) / 1500) - (mine ? MINE : 0);
    const score = misfit(v, need) + (r ? offTrack(v, need, r) : 0) + nudge;
    const id = own?.id ?? main.name;
    const key = `${id}|${side?.name ?? ''}`;
    if ((bestOf.get(key) ?? Infinity) <= score) return;
    bestOf.set(key, score);
    const parts = [main, base, side, ...(own?.rest ?? [])].filter((x) => x != null).map(({ name, amount, item }) => ({ name, amount, item }));
    const total = { kcal: v.kcal, protein: v.protein, carbs: v.carbs, fat: v.fat, sodium: salt };
    if (!found.has(id)) found.set(id, new Map());
    found.get(id)!.set(side?.name ?? '', { id, title: own?.title ?? null, main: own?.title ?? main.name, group, mine, unsure: own?.unsure ?? false, parts, total, fit: fitOf(total, need, r), score });
  };

  const sizes = (names: string[], max = 2) => names.filter((n) => !skip.has(n) && !checkAvoid([n], input.avoid).clash).flatMap((n) => sizesOf(n, max));
  /** Each main alone and with every base (rice, bread, fruit) and side that fits. */
  const combine = (mains: Partial<Record<Group, string[]>>, bases: Size[] = [], sides: Size[] = [], max?: number) => {
    for (const [group, names] of Object.entries(mains))
      for (const main of sizes(names, max)) {
        if (main.v.kcal > most) continue;
        const beside = group === 'vegetable' || HAS_VEGETABLES.includes(main.name) ? [] : sides;
        for (const base of [null, ...bases]) {
          if (base && (base.name === main.name || main.v.kcal + base.v.kcal > most)) continue;
          keep(main, base, null, group);
          for (const side of beside) if (side.name !== main.name) keep(main, base, side, group);
        }
      }
  };

  const rice = sizes(['White rice, cooked'], 3);
  const bigMeal = slot === 'lunch' || slot === 'dinner' || (slot === 'snack' && isMealSize(need));
  if (bigMeal) {
    combine(MAINS, rice, sizes(VEGETABLES, 1).filter((x) => x.mult === 1));
    combine({ noodles: PLATES.noodles });
    combine({ 'fast food': PLATES['fast food'] }, [], [], 1);
  }
  if (slot === 'breakfast') {
    combine(BREAKFAST_PLATES, [], [], 1);
    combine(BREAKFAST_MAINS, [...rice, ...sizes(['Garlic fried rice (sinangag)'])], sizes(['Fried egg'], 1));
    combine(SANDWICH_MAINS, sizes(['Pandesal', 'Whole wheat bread']), sizes(['Banana', 'Milk, whole', 'Papaya, ripe'], 1));
    combine({ oats: ['Oats, dry'] }, sizes(['Whey protein powder', 'Greek yogurt, nonfat plain', 'Milk, whole', 'Milk, skim']), sizes(['Banana', 'Mango, ripe', 'Apple', 'Blueberries'], 1));
  }
  if (slot === 'snack' || isLight(need)) {
    combine(SNACK_MAINS, [], sizes([...FRUITS, ...ROOTS]));
    combine(SNACKS);
  }

  // A macro is reached: also try foods that are mostly what's missing, at any meal.
  if (r) {
    if (bigMeal && need.kcal >= 350) snackCost = 0.35;
    const carbs = r.missing.includes('carbs') ? Object.values(CARBY).flat() : [];
    if (r.missing.includes('protein')) combine(LEAN, carbs.length ? sizes(FRUITS, 1) : []);
    if (r.missing.includes('fat')) combine(FATTY, sizes(carbs));
    if (carbs.length) {
      combine(CARBY, [], sizes(FRUITS, 1));
      snackCost = 0;
      if (bigMeal) combine({ vegetable: VEGETABLES }, rice);
    }
    snackCost = 0;
  }

  // Your own recipes. One with protein and few carbs is probably an ulam, so rice is tried too.
  for (const r of recipes) {
    const safe = checkAvoid(r.items.map((i) => i.name), input.avoid, r.name);
    if (skip.has(r.name) || safe.clash) continue;
    const one = recipeEntry(r, 1);
    const ulam = bigMeal && one.protein >= 10 && one.carbs < 25 && !/shake|smoothie|oats/i.test(r.name);
    for (const n of [0.5, 1, 1.5, 2]) {
      const item = recipeEntry(r, n);
      if (tooBig(item) || item.kcal <= 0) continue;
      const main = sized(r.name, `${count(n)} ${n > 1 ? 'servings' : 'serving'}`, item, n);
      for (const base of [null, ...(ulam ? rice : [])]) keep(main, base, null, 'recipe', { id: `recipe:${r.id}`, title: null, unsure: safe.unsure });
    }
  }
  // Saved meals, as they are.
  for (const m of meals) {
    const safe = checkAvoid(m.items.map((i) => i.name), input.avoid, m.name);
    if (skip.has(m.name) || safe.clash || mealTotals(m.items).kcal <= 0) continue;
    const [first, ...rest] = m.items.map((i) => sized(i.name, i.grams > 0 ? `${Math.round(i.grams)} g` : '1 portion', i, 1));
    keep(first, null, null, 'saved meal', { id: `meal:${m.id}`, title: m.name, unsure: safe.unsure, rest });
  }
  // Things you've logged that aren't in the food list, at the kind of meal you ate them.
  const names = new Set(recipes.map((r) => r.name.toLowerCase()));
  for (const e of input.recent) {
    const sameMeal = e.slot === slot || (bigMeal && (e.slot === 'lunch' || e.slot === 'dinner'));
    if (!sameMeal || e.kcal < 50 || skip.has(e.name) || names.has(e.name.toLowerCase())) continue;
    const safe = checkAvoid([e.name], input.avoid);
    if (safe.clash) continue;
    const { slot: _slot, ...item } = e;
    keep(sized(e.name, e.grams > 0 ? `${Math.round(e.grams)} g, like last time` : 'Same as last time', item, 1), null, null, 'recent', { id: `recent:${e.name.toLowerCase()}`, title: null, unsure: safe.unsure });
  }

  // Weak matches are only worth showing when there's little else.
  return spread([...found.values()].map((sides) => [...sides].map(([side, idea]) => ({ side, idea })))).filter((x, i) => i < 4 || x.fit !== 'close');
}

/** Best first, but not the same kind of food, or the same vegetable or fruit, over and over. */
function spread(mains: { side: string; idea: Idea }[][]): Idea[] {
  const seen: Record<string, number> = {};
  const out: Idea[] = [];
  const pool = [...mains];
  while (pool.length) {
    let at = 0;
    let pick = pool[0][0];
    let low = Infinity;
    pool.forEach((versions, i) => {
      for (const x of versions) {
        const rank = x.idea.score + 0.1 * (seen[x.idea.group] ?? 0) + (x.side ? 0.05 * (seen[x.side] ?? 0) : 0);
        if (rank < low) [low, at, pick] = [rank, i, x];
      }
    });
    pool.splice(at, 1);
    seen[pick.idea.group] = (seen[pick.idea.group] ?? 0) + 1;
    if (pick.side) seen[pick.side] = (seen[pick.side] ?? 0) + 1;
    out.push(pick.idea);
  }
  return out;
}

/** Something small for when today's calories are used up but you're still hungry. */
export const LIGHT: Need = { kcal: 120, protein: 12, carbs: 15, fat: 4 };
export const lightFits = (input: Pick<FitInput, 'eaten' | 'hidden' | 'avoid' | 'sodiumToday' | 'care'>) =>
  findFits({ ...input, left: LIGHT, need: LIGHT, goals: undefined, slot: 'snack', recent: [], recipes: [], meals: [] });

/** Short, plain reasons under a suggestion. */
export function fitNotes(i: Pick<Idea, 'total'>, need: Need, left: Need, sodiumToday: number, reach: Reached | null = null): string[] {
  const r = Math.round;
  const out: string[] = [];
  if (reach) {
    const has = reach.missing.filter((k) => i.total[k] >= 3);
    const full = has.filter((k) => i.total[k] >= left[k] * 0.95);
    if (full.length) out.push(`Covers the ${listed(full.map((k) => `${r(left[k])} g ${k}`))} you have left`);
    const part = has.filter((k) => !full.includes(k));
    if (part.length) out.push(`Adds ${listed(part.map((k) => `${r(i.total[k])} of the ${r(left[k])} g ${k}`))} you have left`);
  } else if (need.protein >= 5) out.push(i.total.protein >= need.protein * 0.95 ? `Covers the ${r(need.protein)} g protein you need` : `${r(i.total.protein)} of the ${r(need.protein)} g protein you need`);
  for (const k of ['fat', 'carbs'] as const) {
    const extra = i.total[k] - Math.max(0, left[k]);
    if (extra >= (k === 'fat' ? 5 : 10)) out.push(`${r(extra)} g over today’s ${k}`);
  }
  if (i.total.sodium != null && i.total.sodium >= 400 && sodiumToday + i.total.sodium > SODIUM_LIMIT) out.push(`Salty: brings today to ${r(sodiumToday + i.total.sodium).toLocaleString('en-US')} mg sodium`);
  return out;
}

/** Keep only well-formed names from stored JSON. */
export const cleanHidden = (raw: unknown): string[] => (Array.isArray(raw) ? [...new Set(raw.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 100))].slice(0, 300) : []);
