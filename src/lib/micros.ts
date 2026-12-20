// The nutrients beyond calories, protein, carbs, fat, fiber, sugar and sodium: fat types,
// cholesterol, minerals and vitamins. Pure, no I/O.
//
// Stored as a small JSON object per entry (amounts for the logged grams) or per product
// (per 100 g). A missing key means unknown, not zero. Daily Values are the US FDA label
// values for adults (2,000 kcal reference), the ones most nutrition labels use.

export type MicroKey =
  | 'satFat'
  | 'transFat'
  | 'polyFat'
  | 'monoFat'
  | 'cholesterol'
  | 'potassium'
  | 'calcium'
  | 'iron'
  | 'magnesium'
  | 'zinc'
  | 'phosphorus'
  | 'vitA'
  | 'vitC'
  | 'vitD'
  | 'vitE'
  | 'vitK'
  | 'thiamin'
  | 'riboflavin'
  | 'niacin'
  | 'vitB6'
  | 'folate'
  | 'vitB12';

export type Micros = Partial<Record<MicroKey, number>>;
export type MicroUnit = 'g' | 'mg' | 'µg';
export type MicroGroup = 'fat' | 'cholesterol' | 'mineral' | 'vitamin';

export const MICROS: { key: MicroKey; label: string; unit: MicroUnit; dv?: number; group: MicroGroup }[] = [
  { key: 'satFat', label: 'Saturated fat', unit: 'g', dv: 20, group: 'fat' },
  { key: 'transFat', label: 'Trans fat', unit: 'g', group: 'fat' },
  { key: 'polyFat', label: 'Polyunsaturated fat', unit: 'g', group: 'fat' },
  { key: 'monoFat', label: 'Monounsaturated fat', unit: 'g', group: 'fat' },
  { key: 'cholesterol', label: 'Cholesterol', unit: 'mg', dv: 300, group: 'cholesterol' },
  { key: 'potassium', label: 'Potassium', unit: 'mg', dv: 4700, group: 'mineral' },
  { key: 'calcium', label: 'Calcium', unit: 'mg', dv: 1300, group: 'mineral' },
  { key: 'iron', label: 'Iron', unit: 'mg', dv: 18, group: 'mineral' },
  { key: 'magnesium', label: 'Magnesium', unit: 'mg', dv: 420, group: 'mineral' },
  { key: 'zinc', label: 'Zinc', unit: 'mg', dv: 11, group: 'mineral' },
  { key: 'phosphorus', label: 'Phosphorus', unit: 'mg', dv: 1250, group: 'mineral' },
  { key: 'vitA', label: 'Vitamin A', unit: 'µg', dv: 900, group: 'vitamin' },
  { key: 'vitC', label: 'Vitamin C', unit: 'mg', dv: 90, group: 'vitamin' },
  { key: 'vitD', label: 'Vitamin D', unit: 'µg', dv: 20, group: 'vitamin' },
  { key: 'vitE', label: 'Vitamin E', unit: 'mg', dv: 15, group: 'vitamin' },
  { key: 'vitK', label: 'Vitamin K', unit: 'µg', dv: 120, group: 'vitamin' },
  { key: 'thiamin', label: 'Thiamin (B1)', unit: 'mg', dv: 1.2, group: 'vitamin' },
  { key: 'riboflavin', label: 'Riboflavin (B2)', unit: 'mg', dv: 1.3, group: 'vitamin' },
  { key: 'niacin', label: 'Niacin (B3)', unit: 'mg', dv: 16, group: 'vitamin' },
  { key: 'vitB6', label: 'Vitamin B6', unit: 'mg', dv: 1.7, group: 'vitamin' },
  { key: 'folate', label: 'Folate', unit: 'µg', dv: 400, group: 'vitamin' },
  { key: 'vitB12', label: 'Vitamin B12', unit: 'µg', dv: 2.4, group: 'vitamin' },
];

const KEYS = new Set<string>(MICROS.map((m) => m.key));

/** Daily Values for the nutrients that have their own columns and for the main macros. */
export const DV = { fat: 78, carbs: 275, protein: 50, fiber: 28, sodium: 2300 } as const;

/** Percent of the Daily Value, rounded; null when there's no Daily Value. */
export const pctDv = (amount: number, dv: number | undefined) => (dv ? Math.round((amount / dv) * 100) : null);

/** Round for display and storage: more decimals for tiny amounts. */
export function roundMicro(v: number) {
  if (v >= 100) return Math.round(v);
  if (v >= 10) return Math.round(v * 10) / 10;
  return Math.round(v * 100) / 100;
}

/** Keep only known keys with sensible non-negative numbers. */
export function cleanMicros(raw: unknown): Micros {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Micros = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const x = typeof v === 'string' ? parseFloat(v) : v;
    if (KEYS.has(k) && typeof x === 'number' && Number.isFinite(x) && x >= 0 && x < 1e6) out[k as MicroKey] = roundMicro(x);
  }
  return out;
}

/** Read the stored JSON (or an object) safely. */
export function readMicros(stored: string | Micros | null | undefined): Micros {
  if (!stored) return {};
  if (typeof stored !== 'string') return cleanMicros(stored);
  try {
    return cleanMicros(JSON.parse(stored));
  } catch {
    return {};
  }
}

/** JSON for storage, or null when nothing is known. */
export function microsJson(m: Micros | null | undefined): string | null {
  const c = cleanMicros(m);
  return Object.keys(c).length ? JSON.stringify(c) : null;
}

/** Every known amount multiplied by f (e.g. grams eaten / 100, or a new amount / the old one). */
export function scaleMicros(m: Micros, f: number): Micros {
  const out: Micros = {};
  for (const [k, v] of Object.entries(m)) if (v != null) out[k as MicroKey] = roundMicro(v * f);
  return out;
}

/** Stored JSON scaled by f, still as JSON (null stays null). */
export const scaleMicrosJson = (stored: string | null | undefined, f: number) => (stored ? microsJson(scaleMicros(readMicros(stored), f)) : null);

/** "4.2 g", "85 mg", "120 µg". */
export const showMicro = (v: number, unit: MicroUnit) => `${roundMicro(v).toLocaleString('en-US')} ${unit}`;
