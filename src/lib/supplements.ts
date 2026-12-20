// The user's own supplement list and the presets offered when adding one. Pure, no I/O.
//
// Taking a supplement logs a normal entry in the "supplement" meal, named with its
// label (e.g. "Creatine (5 g)"), so it syncs, shows in history and counts any calories.

export type Unit = 'g' | 'mg' | 'mcg' | 'IU' | 'capsule' | 'softgel' | 'tablet' | 'scoop' | 'ml';
export const UNITS: Unit[] = ['g', 'mg', 'mcg', 'IU', 'capsule', 'softgel', 'tablet', 'scoop', 'ml'];

export type Supplement = {
  id: string;
  name: string;
  dose: number;
  unit: Unit;
  /** Nutrition per dose; most supplements have none. */
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type Preset = Omit<Supplement, 'id'>;

const p = (name: string, dose: number, unit: Unit, kcal = 0, protein = 0, carbs = 0, fat = 0): Preset => ({
  name,
  dose,
  unit,
  kcal,
  protein,
  carbs,
  fat,
});

/** Common supplements with typical label doses. Users can change any value. */
export const PRESETS: Preset[] = [
  p('Creatine', 5, 'g'),
  p('Fish oil', 1, 'softgel', 10, 0, 0, 1),
  p('Multivitamin', 1, 'tablet'),
  p('Vitamin D3', 1000, 'IU'),
  p('Vitamin C', 500, 'mg'),
  p('Magnesium', 200, 'mg'),
  p('Zinc', 15, 'mg'),
  p('Whey protein', 1, 'scoop', 120, 24, 3, 1.5),
  p('Pre-workout', 1, 'scoop', 5, 0, 1, 0),
  p('Electrolytes', 1, 'tablet', 10, 0, 2, 0),
  p('Collagen', 10, 'g', 36, 9, 0, 0),
  p('Caffeine', 200, 'mg'),
];

const fmt = (n: number) => String(Math.round(n * 100) / 100);

/** "5 g", "1 softgel", "2 capsules", "1,000 IU". */
export function doseText(s: Pick<Supplement, 'dose' | 'unit'>) {
  const plural = ['capsule', 'softgel', 'tablet', 'scoop'].includes(s.unit) && s.dose !== 1 ? 's' : '';
  const n = s.dose >= 1000 ? Math.round(s.dose).toLocaleString() : fmt(s.dose);
  return `${n} ${s.unit}${plural}`;
}

/** The entry name used when it's taken; also how a taken dose is recognized. */
export const supplementLabel = (s: Pick<Supplement, 'name' | 'dose' | 'unit'>) => `${s.name.trim()} (${doseText(s)})`;

/** Grams to store on the entry: only meaningful when the dose is in grams. */
export const doseGrams = (s: Pick<Supplement, 'dose' | 'unit'>) => (s.unit === 'g' ? s.dose : s.unit === 'mg' ? s.dose / 1000 : 0);

/** Keep only well-formed supplements from stored JSON. */
export function cleanList(raw: unknown): Supplement[] {
  if (!Array.isArray(raw)) return [];
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
  return raw
    .filter((x) => x && typeof x.id === 'string' && typeof x.name === 'string' && x.name.trim())
    .map((x) => ({
      id: x.id,
      name: String(x.name).slice(0, 40),
      dose: n(x.dose),
      unit: (UNITS.includes(x.unit) ? x.unit : 'g') as Unit,
      kcal: n(x.kcal),
      protein: n(x.protein),
      carbs: n(x.carbs),
      fat: n(x.fat),
    }));
}
