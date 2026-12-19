// Turn the on-device model's raw output into ranked guesses. Pure functions, easy to test.
import { matchDish, type Dish } from '@/data/dishes';

/** The model outputs one uint8 per class; probability = value / 256. */
export const OUTPUT_SCALE = 1 / 256;

export type Guess = { label: string; score: number; dish: Dish | null };

/**
 * Top-k named classes by score. Skips the background class and the few classes
 * without a readable name, and anything below `minScore`.
 */
export function topGuesses(scores: ArrayLike<number>, labels: string[], k = 3, minScore = 0.04): Guess[] {
  const ranked: { i: number; score: number }[] = [];
  for (let i = 0; i < scores.length; i++) {
    if (!labels[i]) continue;
    const score = scores[i] * OUTPUT_SCALE;
    if (score >= minScore) ranked.push({ i, score });
  }
  ranked.sort((a, b) => b.score - a.score);
  return ranked.slice(0, k).map(({ i, score }) => ({ label: labels[i], score, dish: matchDish(labels[i]) }));
}

/** Nutrition for one serving of the guessed dish, or null if there's no match. */
export function guessToItem(g: Guess) {
  if (!g.dish) return null;
  const d = g.dish;
  const f = d.serving / 100;
  return {
    name: g.label,
    portion: `${d.servingLabel} (typical ${d.name.toLowerCase()})`,
    grams: d.serving,
    kcal: d.kcal * f,
    protein: d.protein * f,
    carbs: d.carbs * f,
    fat: d.fat * f,
    confidence: (g.score >= 0.6 ? 'medium' : 'low') as 'medium' | 'low',
  };
}

/** Center square crop of a width x height image. */
export function centerSquare(width: number, height: number) {
  const side = Math.min(width, height);
  return { originX: Math.floor((width - side) / 2), originY: Math.floor((height - side) / 2), width: side, height: side };
}
