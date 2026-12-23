// Built-in offline food database. Values are per 100 g and are approximate
// averages in the style of USDA FoodData Central. `serving` is a typical
// portion in grams, used as the default amount when logging. Filipino dishes and
// fast food are in foodsPh.ts, and more Filipino dishes (worked out from recipes) in dishesPh.ts.
import { buildDishes, PLAIN_PH } from './dishesPh';
import { FOODS_PH } from './foodsPh';
import type { Micros } from '@/lib/micros';
import { INGREDIENTS } from './ingredients';
import { KEY } from './keyNutrients';
import { EXTRA } from './nutrients';

export type Food = {
  name: string;
  serving: number;
  servingLabel: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** Extra search words, e.g. Tagalog names or brand names. */
  aliases?: string;
  /** Per 100 g; filled from nutrients.ts. */
  fiber?: number;
  sugar?: number;
  sodium?: number; // mg
  /** Key nutrients per 100 g (saturated fat, cholesterol, potassium, calcium, iron, vitamin C); from keyNutrients.ts. */
  micros?: Micros;
};

const BASIC: Food[] = [
  // Protein
  { name: 'Chicken breast, cooked', serving: 150, servingLabel: '1 breast', kcal: 165, protein: 31, carbs: 0, fat: 3.6 },
  { name: 'Chicken thigh, cooked, skinless', serving: 120, servingLabel: '1 thigh', kcal: 209, protein: 26, carbs: 0, fat: 10.9 },
  { name: 'Egg, whole', serving: 50, servingLabel: '1 large egg', kcal: 143, protein: 12.6, carbs: 0.7, fat: 9.5 },
  { name: 'Egg white', serving: 33, servingLabel: '1 large white', kcal: 52, protein: 10.9, carbs: 0.7, fat: 0.2 },
  { name: 'Ground beef 90% lean, cooked', serving: 113, servingLabel: '4 oz', kcal: 217, protein: 26, carbs: 0, fat: 11.7 },
  { name: 'Salmon, cooked', serving: 150, servingLabel: '1 fillet', kcal: 206, protein: 22, carbs: 0, fat: 12.4 },
  { name: 'Tuna, canned in water', serving: 120, servingLabel: '1 can drained', kcal: 116, protein: 25.5, carbs: 0, fat: 0.8 },
  { name: 'Tilapia, cooked', serving: 130, servingLabel: '1 fillet', kcal: 128, protein: 26, carbs: 0, fat: 2.7 },
  { name: 'Pork tenderloin, cooked', serving: 120, servingLabel: '4 oz', kcal: 143, protein: 26, carbs: 0, fat: 3.5 },
  { name: 'Shrimp, cooked', serving: 100, servingLabel: '100 g', kcal: 99, protein: 24, carbs: 0.2, fat: 0.3 },
  { name: 'Tofu, firm', serving: 125, servingLabel: '1/2 block', kcal: 144, protein: 17.3, carbs: 2.8, fat: 8.7 },
  { name: 'Whey protein powder', serving: 30, servingLabel: '1 scoop', kcal: 400, protein: 80, carbs: 10, fat: 5 },

  // Dairy
  { name: 'Greek yogurt, nonfat plain', serving: 170, servingLabel: '1 cup', kcal: 59, protein: 10.2, carbs: 3.6, fat: 0.4 },
  { name: 'Cottage cheese 2%', serving: 113, servingLabel: '1/2 cup', kcal: 84, protein: 11, carbs: 4.3, fat: 2.3 },
  { name: 'Milk, whole', serving: 244, servingLabel: '1 cup', kcal: 61, protein: 3.2, carbs: 4.8, fat: 3.3 },
  { name: 'Milk, skim', serving: 245, servingLabel: '1 cup', kcal: 34, protein: 3.4, carbs: 5, fat: 0.1 },
  { name: 'Cheddar cheese', serving: 28, servingLabel: '1 slice', kcal: 404, protein: 22.9, carbs: 3.1, fat: 33.3 },

  // Carbs
  { name: 'White rice, cooked', serving: 158, servingLabel: '1 cup', kcal: 130, protein: 2.7, carbs: 28.2, fat: 0.3 },
  { name: 'Brown rice, cooked', serving: 195, servingLabel: '1 cup', kcal: 123, protein: 2.7, carbs: 25.6, fat: 1 },
  { name: 'Oats, dry', serving: 40, servingLabel: '1/2 cup', kcal: 389, protein: 16.9, carbs: 66.3, fat: 6.9 },
  { name: 'Whole wheat bread', serving: 32, servingLabel: '1 slice', kcal: 247, protein: 13, carbs: 41, fat: 3.4 },
  { name: 'White bread', serving: 25, servingLabel: '1 slice', kcal: 265, protein: 9, carbs: 49, fat: 3.2 },
  { name: 'Pasta, cooked', serving: 140, servingLabel: '1 cup', kcal: 158, protein: 5.8, carbs: 30.9, fat: 0.9 },
  { name: 'Potato, baked', serving: 173, servingLabel: '1 medium', kcal: 93, protein: 2.5, carbs: 21, fat: 0.1 },
  { name: 'Sweet potato, baked', serving: 114, servingLabel: '1 medium', kcal: 90, protein: 2, carbs: 20.7, fat: 0.2 },
  { name: 'Corn tortilla', serving: 26, servingLabel: '1 tortilla', kcal: 218, protein: 5.7, carbs: 44.6, fat: 2.9 },
  { name: 'Black beans, cooked', serving: 172, servingLabel: '1 cup', kcal: 132, protein: 8.9, carbs: 23.7, fat: 0.5 },
  { name: 'Lentils, cooked', serving: 198, servingLabel: '1 cup', kcal: 116, protein: 9, carbs: 20.1, fat: 0.4 },

  // Fruit and vegetables
  { name: 'Banana', serving: 118, servingLabel: '1 medium', kcal: 89, protein: 1.1, carbs: 22.8, fat: 0.3 },
  { name: 'Apple', serving: 182, servingLabel: '1 medium', kcal: 52, protein: 0.3, carbs: 13.8, fat: 0.2 },
  { name: 'Orange', serving: 131, servingLabel: '1 medium', kcal: 47, protein: 0.9, carbs: 11.8, fat: 0.1 },
  { name: 'Blueberries', serving: 148, servingLabel: '1 cup', kcal: 57, protein: 0.7, carbs: 14.5, fat: 0.3 },
  { name: 'Broccoli, cooked', serving: 156, servingLabel: '1 cup', kcal: 35, protein: 2.4, carbs: 7.2, fat: 0.4 },
  { name: 'Spinach, raw', serving: 30, servingLabel: '1 cup', kcal: 23, protein: 2.9, carbs: 3.6, fat: 0.4 },
  { name: 'Avocado', serving: 100, servingLabel: '1/2 avocado', kcal: 160, protein: 2, carbs: 8.5, fat: 14.7 },

  // Fats and extras
  { name: 'Peanut butter', serving: 16, servingLabel: '1 tbsp', kcal: 588, protein: 25, carbs: 20, fat: 50 },
  { name: 'Almonds', serving: 28, servingLabel: '1 oz (23 nuts)', kcal: 579, protein: 21.2, carbs: 21.6, fat: 49.9 },
  { name: 'Olive oil', serving: 13.5, servingLabel: '1 tbsp', kcal: 884, protein: 0, carbs: 0, fat: 100 },
  { name: 'Butter', serving: 14, servingLabel: '1 tbsp', kcal: 717, protein: 0.9, carbs: 0.1, fat: 81 },
  { name: 'Honey', serving: 21, servingLabel: '1 tbsp', kcal: 304, protein: 0.3, carbs: 82.4, fat: 0 },

  // Drinks and supplements
  { name: 'Black coffee', serving: 240, servingLabel: '1 cup', kcal: 1, protein: 0.1, carbs: 0, fat: 0 },
  { name: 'Orange juice', serving: 248, servingLabel: '1 cup', kcal: 45, protein: 0.7, carbs: 10.4, fat: 0.2 },
  { name: 'Cola', serving: 355, servingLabel: '1 can', kcal: 42, protein: 0, carbs: 10.6, fat: 0 },
  { name: 'Creatine monohydrate', serving: 5, servingLabel: '1 scoop (5 g)', kcal: 0, protein: 0, carbs: 0, fat: 0 },
];

// Tagalog and Bisaya words for the basic foods, so "kanin" or "manok" finds them.
const BASIC_ALIASES: Record<string, string> = {
  'Chicken breast, cooked': 'manok dibdib',
  'Chicken thigh, cooked, skinless': 'manok hita',
  'Egg, whole': 'itlog boiled egg nilagang itlog',
  'Egg white': 'itlog puti',
  'Ground beef 90% lean, cooked': 'giniling baka',
  'Tuna, canned in water': 'tuna isda',
  'Tilapia, cooked': 'isda tilapia',
  'Pork tenderloin, cooked': 'baboy lomo',
  'Shrimp, cooked': 'hipon',
  'Milk, whole': 'gatas',
  'Milk, skim': 'gatas',
  'White rice, cooked': 'kanin rice cup plain rice bugas puso hanging rice',
  'Brown rice, cooked': 'kanin',
  'Whole wheat bread': 'tinapay',
  'White bread': 'tinapay loaf',
  'Potato, baked': 'patatas',
  'Banana': 'saging lakatan latundan',
  'Orange': 'dalandan',
  'Black coffee': 'kape barako',
  'Cola': 'coke softdrinks soda',
  'Peanut butter': 'mani',
  'Avocado': 'abokado',
};

const withExtras = (f: Food): Food => {
  const x = EXTRA[f.name];
  const k = KEY[f.name];
  return {
    ...f,
    ...(x ? { fiber: x[0], sugar: x[1], sodium: x[2] } : {}),
    ...(k ? { micros: { satFat: k[0], cholesterol: k[1], potassium: k[2], calcium: k[3], iron: k[4], vitC: k[5] } } : {}),
  };
};

const LISTED: Food[] = [...BASIC.map((f) => ({ ...f, aliases: f.aliases ?? BASIC_ALIASES[f.name] })), ...FOODS_PH].map(withExtras);

export const FOODS: Food[] = [...LISTED, ...buildDishes([...LISTED, ...PLAIN_PH, ...INGREDIENTS]), ...PLAIN_PH];

const norm = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

// The first search word is the food's main local name ("itlog" for eggs), so it ranks above
// dishes that merely contain it.
const indexed = (foods: Food[], boost = (_: Food) => 0) =>
  foods.map((f) => {
    const aliases = norm(f.aliases ?? '');
    return { f, name: norm(f.name), main: aliases.split(' ')[0] ?? '', all: `${norm(f.name)} ${aliases}`, boost: boost(f) };
  });
type Index = ReturnType<typeof indexed>;
// Between equally good matches, plain foods come before dishes ("rice" → white rice, not java rice),
// and raw ingredients come first in recipes.
const PLAIN = new Set(BASIC.map((f) => f.name));
const INDEX = indexed(FOODS, (f) => (PLAIN.has(f.name) ? 0.1 : 0));
const COOKING = [...indexed(INGREDIENTS, () => 0.25), ...INDEX];

/** Foods matching every word of the query (in the name or its search words), best matches first. */
export const searchFoods = (q: string): Food[] => (norm(q) ? search(INDEX, q) : FOODS);

/** The same search for recipes: raw ingredients, the food list and the person's scanned products. */
export const searchIngredients = (q: string, scanned: Food[] = []): Food[] =>
  norm(q) ? search(scanned.length ? [...indexed(scanned), ...COOKING] : COOKING, q) : INGREDIENTS;

function search(index: Index, q: string): Food[] {
  const words = norm(q).split(' ').filter(Boolean);
  const hits = index.filter((x) => words.every((w) => x.all.split(' ').some((t) => t.startsWith(w)) || x.all.includes(w)));
  const phrase = words.join(' ');
  // Whole words beat parts of words, so "adobo" finds chicken adobo before adobong mani.
  const score = (x: Index[number]) => {
    const own = x.name.split(' ');
    const match = `${x.name} `.startsWith(`${phrase} `)
      ? 0
      : words.length === 1 && x.main === phrase
        ? 0.4
        : words.every((w) => own.includes(w))
          ? 0.5
          : x.name.startsWith(phrase)
            ? 1
            : words.every((w) => x.name.includes(w))
              ? 1.2
              : 2;
    return match - x.boost + x.name.length / 1000;
  };
  return hits.sort((a, b) => score(a) - score(b)).map((x) => x.f);
}
