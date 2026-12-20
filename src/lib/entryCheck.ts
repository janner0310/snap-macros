// Sanity checks for food typed in by hand, so one typo (99999 kcal) can't wreck charts,
// averages and Wins. Pure.

/** The most one logged food can hold. Bigger numbers are almost always typos. */
export const LIMITS = { grams: 5000, kcal: 5000, protein: 500, carbs: 1000, fat: 500, fiber: 200, sugar: 1000, sodium: 20000 } as const;
export const MAX_GRAMS = LIMITS.grams;

type Field = keyof typeof LIMITS;
const LABEL: Record<Field, string> = {
  grams: 'Grams',
  kcal: 'Calories',
  protein: 'Protein',
  carbs: 'Carbs',
  fat: 'Fat',
  fiber: 'Fiber',
  sugar: 'Sugar',
  sodium: 'Sodium',
};
const UNIT: Record<Field, string> = { grams: ' g', kcal: ' kcal', protein: ' g', carbs: ' g', fat: ' g', fiber: ' g', sugar: ' g', sodium: ' mg' };

export type ManualFood = Partial<Record<Field, number | null>>;

/**
 * Problems that block saving (errors) and things worth a second look (warnings).
 * Calories should be close to 4 kcal per g of protein and carbs and 9 per g of fat;
 * drinks with alcohol (7 kcal/g) are the usual reason for a big gap, so that's only a warning.
 */
export function checkManual(f: ManualFood): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  for (const k of Object.keys(LIMITS) as Field[]) {
    const v = f[k];
    if (v != null && v > LIMITS[k]) errors.push(`${LABEL[k]} looks too high (max ${LIMITS[k].toLocaleString('en-US')}${UNIT[k]} for one food).`);
  }
  const p = f.protein ?? 0;
  const c = f.carbs ?? 0;
  const fat = f.fat ?? 0;
  const kcal = f.kcal ?? 0;
  const grams = f.grams ?? 0;
  if (grams > 0 && p + c + fat > grams * 1.02) errors.push(`Protein, carbs and fat add up to more than ${grams} g, the weight of the food.`);
  if ((f.sugar ?? 0) > c + 0.5 && c > 0) errors.push('Sugar can’t be more than the carbs.');
  if ((f.fiber ?? 0) > c + 0.5 && c > 0) errors.push('Fiber can’t be more than the carbs.');
  if (!kcal && !p && !c && !fat) errors.push('Add the calories or at least one macro.');

  const fromMacros = 4 * p + 4 * c + 9 * fat;
  if (kcal > 0 && fromMacros > 0) {
    const gap = Math.abs(fromMacros - kcal);
    if (gap > Math.max(60, kcal * 0.3)) {
      warnings.push(`The macros add up to about ${Math.round(fromMacros)} kcal, not ${Math.round(kcal)}. Double-check the numbers (alcohol can explain a gap).`);
    }
  }
  return { errors, warnings };
}

/** Calories worked out from the macros, for when only macros were typed. */
export const kcalFromMacros = (p: number, c: number, f: number) => Math.round(4 * p + 4 * c + 9 * f);
