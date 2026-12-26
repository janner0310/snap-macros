import type { SQLiteDatabase } from 'expo-sqlite';
import { getCachedProduct, saveProduct, type Product } from '@/db';
import { MICROS, microsJson, type MicroKey, type Micros } from '@/lib/micros';

// Open Food Facts asks apps to identify themselves with a custom User-Agent
// ("AppName/Version (contact)"). Add a contact address here before publishing.
const USER_AGENT = 'SnapMacros/1.0';
const FIELDS = 'product_name,brands,serving_size,serving_quantity,nutriments';

export type LookupResult =
  | { status: 'found'; product: Product; cached: boolean }
  | { status: 'not_found' }
  | { status: 'offline' }
  | { status: 'error'; message: string };

const n = (v: unknown) => {
  const x = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(x) && x >= 0 ? x : 0;
};

// Open Food Facts nutriment names for our nutrients. Its _100g values are in grams.
const OFF_MICROS: Record<MicroKey, string> = {
  satFat: 'saturated-fat',
  transFat: 'trans-fat',
  polyFat: 'polyunsaturated-fat',
  monoFat: 'monounsaturated-fat',
  cholesterol: 'cholesterol',
  potassium: 'potassium',
  calcium: 'calcium',
  iron: 'iron',
  magnesium: 'magnesium',
  zinc: 'zinc',
  phosphorus: 'phosphorus',
  vitA: 'vitamin-a',
  vitC: 'vitamin-c',
  vitD: 'vitamin-d',
  vitE: 'vitamin-e',
  vitK: 'vitamin-k',
  thiamin: 'vitamin-b1',
  riboflavin: 'vitamin-b2',
  niacin: 'vitamin-pp',
  vitB6: 'vitamin-b6',
  folate: 'vitamin-b9',
  vitB12: 'vitamin-b12',
};
const FROM_GRAMS = { g: 1, mg: 1000, 'µg': 1e6 } as const;

/** Fat types, cholesterol, minerals and vitamins per 100 g, in our units. */
export function offMicros(nu: Record<string, unknown>): Micros {
  const out: Micros = {};
  for (const m of MICROS) {
    const v = nu[`${OFF_MICROS[m.key]}_100g`];
    const x = typeof v === 'string' ? parseFloat(v) : v;
    if (typeof x === 'number' && Number.isFinite(x) && x >= 0) out[m.key] = x * FROM_GRAMS[m.unit];
  }
  return out;
}

/** Turn an Open Food Facts product into our Product shape (per 100 g). */
export function parseOffProduct(barcode: string, p: any): Product | null {
  const nu = p?.nutriments ?? {};
  let kcal = n(nu['energy-kcal_100g']);
  if (!kcal && nu['energy_100g'] != null) kcal = n(nu['energy_100g']) / 4.184; // kJ → kcal
  const protein = n(nu['proteins_100g']);
  const carbs = n(nu['carbohydrates_100g']);
  const fat = n(nu['fat_100g']);
  if (!kcal && !protein && !carbs && !fat) return null; // no usable nutrition data
  const opt = (v: unknown) => (v == null || v === '' ? null : n(v));
  const sodiumG = opt(nu['sodium_100g']) ?? (nu['salt_100g'] != null ? n(nu['salt_100g']) / 2.5 : null);
  const serving = n(p?.serving_quantity) || null;
  return {
    barcode,
    name: String(p?.product_name || 'Unnamed product').trim().slice(0, 100),
    brand: String(p?.brands || '').split(',')[0].trim().slice(0, 60),
    kcal: Math.round(kcal * 10) / 10,
    protein,
    carbs,
    fat,
    serving,
    servingLabel: String(p?.serving_size || '').slice(0, 40),
    source: 'openfoodfacts',
    fetchedAt: Date.now(),
    fiber: opt(nu['fiber_100g']),
    sugar: opt(nu['sugars_100g']),
    sodium: sodiumG == null ? null : Math.round(sodiumG * 1000),
    micros: microsJson(offMicros(nu)),
  };
}

/** Look up a barcode: local cache first (works offline), then Open Food Facts. */
export async function lookupBarcode(db: SQLiteDatabase, barcode: string): Promise<LookupResult> {
  const cached = await getCachedProduct(db, barcode);
  if (cached) return { status: 'found', product: cached, cached: true };

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}?fields=${FIELDS}`, {
      // Browsers name themselves, and Safari would ask the server's permission to send another name.
      headers: { ...(typeof document !== 'undefined' ? null : { 'User-Agent': USER_AGENT }), Accept: 'application/json' },
      signal: ctrl.signal,
    });
    if (res.status === 404) return { status: 'not_found' };
    if (res.status === 429 || res.status === 503) return { status: 'error', message: 'Too many lookups right now. Wait a minute and try again.' };
    if (!res.ok) return { status: 'error', message: `Lookup failed (${res.status}).` };
    const json = await res.json();
    if (json?.status !== 1 || !json.product) return { status: 'not_found' };
    const product = parseOffProduct(barcode, json.product);
    if (!product) return { status: 'not_found' };
    await saveProduct(db, product);
    return { status: 'found', product, cached: false };
  } catch {
    return { status: 'offline' };
  } finally {
    clearTimeout(timer);
  }
}
