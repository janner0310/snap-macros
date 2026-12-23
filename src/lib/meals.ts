// Saved meals ("My meals"): a named group of foods you can log again in one tap. Pure, no I/O.
import type { Entry } from '@/db';
import type { Food } from '@/data/foods';
import { r0, r1 } from '@/lib/dates';
import { microsJson, readMicros, scaleMicros } from '@/lib/micros';

export type MealItem = Omit<Entry, 'id' | 'date' | 'ts' | 'slot'>;
export type SavedMeal = { id: string; name: string; items: MealItem[] };

/** The parts of a logged entry worth keeping in a saved meal. */
export const toItem = (e: Entry): MealItem => ({
  name: e.name,
  grams: e.grams,
  kcal: e.kcal,
  protein: e.protein,
  carbs: e.carbs,
  fat: e.fat,
  fiber: e.fiber ?? null,
  sugar: e.sugar ?? null,
  sodium: e.sodium ?? null,
  micros: e.micros ?? null,
  source: e.source,
});

/** A food from the list, for the grams eaten. */
export const foodItem = (f: Food, grams: number): MealItem => {
  const of = (per100: number) => (per100 * grams) / 100;
  return {
    name: f.name,
    grams,
    kcal: r1(of(f.kcal)),
    protein: r1(of(f.protein)),
    carbs: r1(of(f.carbs)),
    fat: r1(of(f.fat)),
    fiber: f.fiber == null ? null : r1(of(f.fiber)),
    sugar: f.sugar == null ? null : r1(of(f.sugar)),
    sodium: f.sodium == null ? null : r0(of(f.sodium)),
    micros: microsJson(scaleMicros(f.micros ?? {}, grams / 100)),
    source: 'database',
  };
};

const short = (name: string) => name.replace(/\s*\(.*?\)\s*/g, ' ').split(',')[0].trim();

/** "Chicken adobo + White rice", or "Chicken adobo + 2 more". */
export function mealName(items: Pick<MealItem, 'name'>[]) {
  const names = items.map((i) => short(i.name)).filter(Boolean);
  if (names.length <= 2) return names.join(' + ') || 'Meal';
  return `${names[0]} + ${names.length - 1} more`;
}

export const mealTotals = (items: MealItem[]) =>
  items.reduce((a, i) => ({ kcal: a.kcal + i.kcal, protein: a.protein + i.protein }), { kcal: 0, protein: 0 });

/** Same foods in the same amounts, in any order. */
export const sameFoods = (a: MealItem[], b: MealItem[]) => {
  const key = (l: MealItem[]) =>
    l
      .map((i) => `${i.name.toLowerCase()}|${Math.round(i.grams)}`)
      .sort()
      .join(';');
  return key(a) === key(b);
};

/** Keep only well-formed saved meals from stored JSON. */
export function cleanMeals(raw: unknown): SavedMeal[] {
  if (!Array.isArray(raw)) return [];
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
  const o = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
  return raw
    .filter((m) => m && typeof m.id === 'string' && Array.isArray(m.items) && m.items.length)
    .map((m) => ({
      id: m.id,
      name: String(m.name || 'Meal').slice(0, 60),
      items: m.items
        .filter((i: any) => i && typeof i.name === 'string')
        .slice(0, 30)
        .map((i: any) => ({
          name: String(i.name).slice(0, 100),
          grams: n(i.grams),
          kcal: n(i.kcal),
          protein: n(i.protein),
          carbs: n(i.carbs),
          fat: n(i.fat),
          fiber: o(i.fiber),
          sugar: o(i.sugar),
          sodium: o(i.sodium),
          micros: typeof i.micros === 'string' ? microsJson(readMicros(i.micros)) : null,
          source: typeof i.source === 'string' ? i.source : 'manual',
        })),
    }))
    .filter((m) => m.items.length);
}
