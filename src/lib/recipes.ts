// Recipes: add the ingredients of a whole pot, say how many servings it makes, log a serving.
// Pure, no I/O. Each ingredient keeps its nutrition per 100 g plus the grams used, so changing
// an amount never loses precision.
import type { Product } from '@/db';
import type { Food } from '@/data/foods';
import { LIMITS } from '@/lib/entryCheck';
import type { MealItem } from '@/lib/meals';
import { cleanMicros, microsJson, readMicros, type MicroKey, type Micros } from '@/lib/micros';

type Extra = 'fiber' | 'sugar' | 'sodium';
const EXTRAS: Extra[] = ['fiber', 'sugar', 'sodium'];

/** Nutrition per 100 g. null = not known. */
export type Per100 = { kcal: number; protein: number; carbs: number; fat: number; fiber: number | null; sugar: number | null; sodium: number | null; micros: Micros };
export type Ingredient = Per100 & { name: string; grams: number };
export type Recipe = {
  id: string;
  name: string;
  servings: number;
  /** Weight of the finished dish. Water and steam make it differ from the raw ingredients. */
  cookedGrams: number | null;
  items: Ingredient[];
};

export const MAX_INGREDIENTS = 40;
export const MAX_SERVINGS = 100;
export const MAX_COOKED = 50000;

/** An ingredient from the food list. */
export const fromFood = (f: Food, grams = f.serving): Ingredient => ({
  name: f.name,
  grams,
  kcal: f.kcal,
  protein: f.protein,
  carbs: f.carbs,
  fat: f.fat,
  fiber: f.fiber ?? null,
  sugar: f.sugar ?? null,
  sodium: f.sodium ?? null,
  micros: f.micros ?? {},
});

/** A scanned product in the shape of the food list, so both can be searched together. */
export const productFood = (p: Product): Food => ({
  name: p.name,
  serving: p.serving || 100,
  servingLabel: p.serving ? p.servingLabel || '1 serving' : '100 g',
  kcal: p.kcal,
  protein: p.protein,
  carbs: p.carbs,
  fat: p.fat,
  aliases: p.brand,
  fiber: p.fiber ?? undefined,
  sugar: p.sugar ?? undefined,
  sodium: p.sodium ?? undefined,
  micros: readMicros(p.micros),
});

export type HandIngredient = { name: string; grams: number; kcal: number; protein: number; carbs: number; fat: number; sodium: number | null };

/** An ingredient typed in by hand: the numbers are for the grams used, not per 100 g. */
export function fromHand(h: HandIngredient): Ingredient {
  const k = 100 / h.grams;
  return {
    name: h.name.trim(),
    grams: h.grams,
    kcal: h.kcal * k,
    protein: h.protein * k,
    carbs: h.carbs * k,
    fat: h.fat * k,
    fiber: null,
    sugar: null,
    sodium: h.sodium == null ? null : h.sodium * k,
    micros: {},
  };
}

export type Totals = Per100 & {
  grams: number;
  /** Nutrients some ingredients don't list, so the total shown is lower than the real one. */
  partial: Extra[];
};

/** Everything in the pot added up. A nutrient is null only when no ingredient lists it. */
export function recipeTotals(items: Ingredient[]): Totals {
  const t: Totals = { grams: 0, kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: null, sugar: null, sodium: null, micros: {}, partial: [] };
  for (const i of items) {
    const f = i.grams / 100;
    t.grams += i.grams;
    t.kcal += i.kcal * f;
    t.protein += i.protein * f;
    t.carbs += i.carbs * f;
    t.fat += i.fat * f;
    for (const k of EXTRAS) if (i[k] != null) t[k] = (t[k] ?? 0) + i[k] * f;
    for (const [k, v] of Object.entries(i.micros) as [MicroKey, number][]) t.micros[k] = (t.micros[k] ?? 0) + v * f;
  }
  t.partial = EXTRAS.filter((k) => t[k] != null && items.some((i) => i[k] == null));
  return t;
}

type Pot = Pick<Recipe, 'servings' | 'cookedGrams' | 'items'>;

/** Grams in one serving: of the cooked dish when its weight is known, otherwise of the raw ingredients. */
export const servingGrams = (r: Pot) => (r.cookedGrams || recipeTotals(r.items).grams) / r.servings;

const r1 = (x: number) => Math.round(x * 10) / 10;

/** What gets logged when you eat this many servings. */
export function recipeEntry(r: Pot & { name: string }, servings: number): MealItem {
  const t = recipeTotals(r.items);
  const f = servings / r.servings;
  const micros: Micros = {};
  for (const [k, v] of Object.entries(t.micros) as [MicroKey, number][]) micros[k] = v * f;
  const opt = (v: number | null) => (v == null ? null : v * f);
  const sodium = opt(t.sodium);
  const fiber = opt(t.fiber);
  const sugar = opt(t.sugar);
  return {
    name: r.name,
    grams: r1(servingGrams(r) * servings),
    kcal: r1(t.kcal * f),
    protein: r1(t.protein * f),
    carbs: r1(t.carbs * f),
    fat: r1(t.fat * f),
    fiber: fiber == null ? null : r1(fiber),
    sugar: sugar == null ? null : r1(sugar),
    sodium: sodium == null ? null : Math.round(sodium),
    micros: microsJson(micros),
    source: 'recipe',
  };
}

/** Too much for one logged food (almost always a typo). */
export const tooBig = (e: Pick<MealItem, 'grams' | 'kcal'>) => e.grams > LIMITS.grams || e.kcal > LIMITS.kcal;

/** The first thing to fix before a recipe can be saved, or null. */
export function recipeProblem(r: Pot & { name: string }): string | null {
  if (!r.name.trim()) return 'Give your recipe a name, e.g. Mama’s adobo.';
  if (!r.items.length) return 'Add at least one ingredient.';
  const empty = r.items.find((i) => !(i.grams > 0));
  if (empty) return `Enter the grams of ${empty.name}, or remove it.`;
  const heavy = r.items.find((i) => i.grams > LIMITS.grams);
  if (heavy) return `${heavy.name} looks too heavy (max ${LIMITS.grams.toLocaleString('en-US')} g for one ingredient).`;
  if (!(r.servings > 0)) return 'Enter how many servings it makes.';
  if (r.servings > MAX_SERVINGS) return `Servings can’t be more than ${MAX_SERVINGS}.`;
  if (r.cookedGrams != null && r.cookedGrams > MAX_COOKED) return 'The cooked weight looks too high. Enter it in grams.';
  if (tooBig(recipeEntry(r, 1))) return 'One serving is too big to log. Check the amounts and the number of servings.';
  return null;
}

/** Keep only well-formed recipes from stored JSON. */
export function cleanRecipes(raw: unknown): Recipe[] {
  if (!Array.isArray(raw)) return [];
  const pos = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0;
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
  const o = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
  return raw
    .filter((r) => r && typeof r.id === 'string' && Array.isArray(r.items))
    .map((r) => ({
      id: r.id,
      name: String(r.name || 'Recipe').slice(0, 60),
      servings: pos(r.servings) ? Math.min(r.servings, MAX_SERVINGS) : 1,
      cookedGrams: pos(r.cookedGrams) ? Math.min(r.cookedGrams, MAX_COOKED) : null,
      items: r.items
        .filter((i: any) => i && typeof i.name === 'string' && pos(i.grams))
        .slice(0, MAX_INGREDIENTS)
        .map((i: any) => ({
          name: String(i.name).slice(0, 100),
          grams: Math.min(i.grams, LIMITS.grams),
          kcal: n(i.kcal),
          protein: n(i.protein),
          carbs: n(i.carbs),
          fat: n(i.fat),
          fiber: o(i.fiber),
          sugar: o(i.sugar),
          sodium: o(i.sodium),
          micros: cleanMicros(i.micros),
        })),
    }))
    .filter((r) => r.items.length);
}
