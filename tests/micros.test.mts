// Fat types, cholesterol, minerals and vitamins: helpers, data, and every source that fills them.
import { FOODS } from '@/data/foods';
import { KEY } from '@/data/keyNutrients';
import { parseAiJson } from '@/lib/ai';
import { cleanMeals, toItem } from '@/lib/meals';
import { cleanMicros, MICROS, microsJson, pctDv, readMicros, roundMicro, scaleMicros, scaleMicrosJson, showMicro } from '@/lib/micros';
import { offMicros, parseOffProduct } from '@/lib/products';
import { entryFromRemote, entryToRemote, isMissingExtrasError, productFromRemote, withoutExtras } from '@/lib/syncMap';

let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

// Helpers
ok(new Set(MICROS.map((m) => m.key)).size === MICROS.length && MICROS.length === 22, '22 unique nutrients');
ok(cleanMicros({ iron: 2.345, vitC: '9', bogus: 5, calcium: -1, zinc: NaN }).iron === 2.35 && cleanMicros({ vitC: '9' }).vitC === 9, 'clean keeps good values');
ok(!('bogus' in cleanMicros({ bogus: 5 })) && !('calcium' in cleanMicros({ calcium: -1 })), 'clean drops junk');
ok(JSON.stringify(readMicros('not json')) === '{}' && JSON.stringify(readMicros(null)) === '{}', 'read is safe');
ok(microsJson({}) === null && microsJson({ iron: 1 }) === '{"iron":1}', 'empty stores null');
ok(scaleMicros({ iron: 2, calcium: 100 }, 1.5).calcium === 150 && scaleMicros({ iron: 2 }, 1.5).iron === 3, 'scale');
ok(scaleMicrosJson(null, 2) === null && scaleMicrosJson('{"vitC":10}', 0.5) === '{"vitC":5}', 'scale json');
ok(roundMicro(1234.6) === 1235 && roundMicro(12.34) === 12.3 && roundMicro(0.123) === 0.12, 'rounding');
ok(pctDv(9, 18) === 50 && pctDv(5, undefined) === null, '% DV');
ok(showMicro(1300, 'mg') === '1,300 mg' && showMicro(2.4, 'µg') === '2.4 µg', 'show');

// Built-in foods: every food has key nutrients that make sense
ok(FOODS.every((f) => f.micros), 'key nutrients for all foods');
for (const f of FOODS) {
  const m = f.micros;
  if (!m) {
    ok(false, 'missing key nutrients: ' + f.name);
    continue;
  }
  // USDA lists no saturated fat for these two fruits.
  ok(['Pomelo (suha)', 'Durian'].includes(f.name) || m.satFat! <= f.fat + 0.05, `sat fat <= fat: ${f.name}`);
  ok(m.cholesterol! <= 1000 && m.potassium! <= 1000 && m.calcium! <= 1000 && m.iron! <= 15 && m.vitC! <= (f.name === 'Guava (bayabas)' ? 230 : 100), `sane ranges: ${f.name}`);
}
for (const plant of ['Banana', 'Tofu, firm', 'Olive oil', 'Kamote, boiled', 'Brown rice, cooked']) {
  ok(FOODS.find((f) => f.name === plant)?.micros?.cholesterol === 0, 'plants have no cholesterol: ' + plant);
}
for (const k of Object.keys(KEY)) ok(FOODS.some((f) => f.name === k), 'key matches a food: ' + k);

// Open Food Facts: grams per 100 g become our units
const nu = {
  'energy-kcal_100g': 480, proteins_100g: 6, carbohydrates_100g: 60, fat_100g: 24,
  'saturated-fat_100g': 11, 'trans-fat_100g': 0.1, 'cholesterol_100g': 0.012, 'calcium_100g': 0.12,
  'iron_100g': '0.0036', 'vitamin-d_100g': 0.0000025, 'vitamin-c_100g': 0, 'vitamin-pp_100g': 0.004, 'zinc_100g': -1,
};
const om = offMicros(nu);
ok(om.satFat === 11 && om.transFat === 0.1, 'OFF fats in g');
ok(Math.abs(om.cholesterol! - 12) < 1e-9 && Math.abs(om.calcium! - 120) < 1e-9 && Math.abs(om.iron! - 3.6) < 1e-9, 'OFF mg conversions');
ok(Math.abs(om.vitD! - 2.5) < 1e-9 && om.vitC === 0 && Math.abs(om.niacin! - 4) < 1e-9, 'OFF µg and niacin');
ok(om.zinc === undefined && om.vitA === undefined, 'missing or negative stays unknown');
const prod = parseOffProduct('123', { product_name: 'Crackers', nutriments: nu })!;
ok(readMicros(prod.micros).calcium === 120, 'product stores micros JSON');
ok(parseOffProduct('1', { product_name: 'Water', nutriments: { 'energy-kcal_100g': 1 } })!.micros === null, 'no extras -> null');

// Photo AI: nutrients object is read and cleaned
const ai = parseAiJson('{"title":"x","items":[{"name":"Adobo","grams":150,"kcal":285,"protein":27,"carbs":3,"fat":18,"nutrients":{"satFat":5.1,"iron":"1.8","made_up":3,"vitC":-2}}],"ask":""}')!;
ok(ai.items[0].micros.satFat === 5.1 && ai.items[0].micros.iron === 1.8, 'AI micros read');
ok(!('vitC' in ai.items[0].micros) && !('made_up' in ai.items[0].micros), 'AI junk dropped');
ok(JSON.stringify(parseAiJson('{"items":[{"name":"x","grams":10}]}')!.items[0].micros) === '{}', 'AI without nutrients');

// Saved meals and sync carry the JSON
const entry = { id: 'e', date: '2026-12-20', ts: 1, slot: 'lunch' as const, name: 'Adobo', grams: 150, kcal: 285, protein: 27, carbs: 3, fat: 18, source: 'database', micros: '{"iron":1.8}' };
ok(toItem(entry).micros === '{"iron":1.8}', 'saved meal keeps micros');
ok(cleanMeals([{ id: 'm', name: 'L', items: [{ ...toItem(entry), micros: '{"iron":"x","zinc":2}' }] }])[0].items[0].micros === '{"zinc":2}', 'saved meal micros cleaned');
const local = { ...entry, updated_at: 1, deleted: 0, fiber: null, sugar: null, sodium: null };
ok(entryToRemote(local, 'u').micros === '{"iron":1.8}', 'entry up');
ok(entryFromRemote({ ...entryToRemote(local, 'u'), micros: '{"iron":1.8,"evil":1}' })!.micros === '{"iron":1.8}', 'entry down cleaned');
ok(entryFromRemote({ ...entryToRemote(local, 'u'), micros: null })!.micros === null, 'entry down null');
ok(productFromRemote({ barcode: '1', micros: '{"calcium":5}' })!.micros === '{"calcium":5}', 'product down');
ok(isMissingExtrasError('Could not find the \'micros\' column of \'entries\' in the schema cache'), 'missing micros column detected');
ok(!('micros' in withoutExtras([entryToRemote(local, 'u')])[0]), 'fallback drops micros');

console.log(`${pass}/${pass + fail}`);
