// Loads what "What fits my macros?" needs: what's left today and the foods you already eat.
import type { SQLiteDatabase } from 'expo-sqlite';
import { FOODS } from '@/data/foods';
import { entriesForDate, getAvoid, getGoals, getGym, getHiddenFits, getMeals, getProfile, getRecipes, listDayTypes, recentFoods, type Goals } from '@/db';
import { defaultSlot, ymd } from '@/lib/dates';
import type { FitInput, MealSlot, Need } from '@/lib/fits';
import { dayGoals, dayTypeFor } from '@/lib/gym';
import { toItem } from '@/lib/meals';

const LISTED = new Set(FOODS.map((f) => f.name.toLowerCase()));

export type FitsData = Omit<FitInput, 'need' | 'slot'> & {
  date: string;
  goals: Goals;
  /** The meal for this time of day, and the meals that already have food. */
  now: MealSlot;
  logged: string[];
  left: Need;
};

export async function loadFits(db: SQLiteDatabase): Promise<FitsData> {
  const date = ymd(new Date());
  const [entries, base, profile, types, seen, meals, recipes, hidden, avoid] = await Promise.all([
    entriesForDate(db, date),
    getGoals(db),
    getProfile(db),
    listDayTypes(db),
    recentFoods(db, 40),
    getMeals(db),
    getRecipes(db),
    getHiddenFits(db),
    getAvoid(db),
  ]);
  const gym = await getGym(db, profile?.gymDays);
  // The same targets Today shows, training-day boost included.
  const goals = dayGoals(base, gym, dayTypeFor(date, gym, types[date]));
  const sum = (k: keyof Need) => entries.reduce((a, e) => a + e[k], 0);
  return {
    date,
    goals,
    now: defaultSlot(),
    logged: [...new Set(entries.map((e) => e.slot as string))],
    left: { kcal: goals.kcal - sum('kcal'), protein: goals.protein - sum('protein'), carbs: goals.carbs - sum('carbs'), fat: goals.fat - sum('fat') },
    sodiumToday: entries.reduce((a, e) => a + (e.sodium ?? 0), 0),
    eaten: new Set(seen.map((e) => e.name.toLowerCase())),
    recent: seen.filter((e) => !LISTED.has(e.name.toLowerCase())).map((e) => ({ ...toItem(e), slot: e.slot })),
    recipes,
    meals,
    hidden,
    avoid,
    care: profile?.care,
  };
}
