// Friendly one-line messages and daily nutrient guides for the Today screen. Pure, no I/O.
import type { Goals } from '@/db';

export type DayTotals = { kcal: number; protein: number; carbs: number; fat: number; fiber: number; sugar: number; sodium: number };

/** Fiber guide: 14 g per 1,000 kcal (Dietary Guidelines), at least 20 g. */
export const fiberGoal = (kcal: number) => Math.max(20, Math.round((kcal / 1000) * 14));
/** Sodium: WHO advises under 2,000 mg a day. */
export const SODIUM_LIMIT = 2000;

/** One short, encouraging line about the day so far. */
export function coachLine(t: DayTotals, g: Goals, count: number, isToday: boolean, hour: number): string {
  const r = (x: number) => Math.round(x).toLocaleString();
  if (!isToday) return count ? `You logged ${r(t.kcal)} kcal and ${r(t.protein)} g protein this day.` : 'Nothing was logged this day.';
  if (!count) {
    if (hour < 11) return 'Good morning! What’s for breakfast? 🍳';
    if (hour < 17) return 'Your plate is empty so far. Snap your first meal 📸';
    return 'No meals yet today. Log what you ate and keep your streak going.';
  }
  const kcalLeft = g.kcal - t.kcal;
  const proteinLeft = g.protein - t.protein;
  if (kcalLeft < -g.kcal * 0.05) return 'A bit over today. No stress, tomorrow is a fresh start.';
  if (proteinLeft <= 0 && kcalLeft <= 150) return 'Calories and protein on target. Great day! 🎉';
  if (proteinLeft <= 0) return 'Protein goal hit 💪 Nice work!';
  if (kcalLeft <= 300) return `Almost there: ${r(kcalLeft)} kcal left, ${r(proteinLeft)} g protein to go.`;
  if (t.protein >= g.protein * 0.5) return `Halfway on protein. ${r(proteinLeft)} g to go, you’ve got this!`;
  return `${r(proteinLeft)} g protein and ${r(kcalLeft)} kcal left for today.`;
}
