// What each food contains, for the "Foods I avoid" filters. Every food in the food list and the
// ingredient list has an entry here (tests/contains.test.mts checks). When a dish is often made
// with something (pork in monggo, shrimp paste in pinakbet), it counts as containing it: hiding a
// food that was fine is better than suggesting one that wasn't. Dishes in dishesPh.ts get their
// labels from their ingredients, plus DISH_EXTRAS. These are typical recipes, not brand labels.
import { dishParts } from './dishesPh';

export type Flag = 'meat' | 'pork' | 'beef' | 'fish' | 'shellfish' | 'egg' | 'milk' | 'peanut' | 'treenut' | 'soy' | 'wheat' | 'sesame';

/** Foods by what they contain. "pork" and "beef" are meat too, so that isn't repeated. */
const LABELS: [flags: string, names: string[]][] = [
  // --- Single foods and ingredients ---
  ['', [
    'White rice, cooked', 'Brown rice, cooked', 'Corn tortilla', 'Potato, baked', 'Sweet potato, baked', 'Black beans, cooked', 'Lentils, cooked', 'Banana', 'Apple', 'Orange', 'Blueberries', 'Broccoli, cooked', 'Spinach, raw', 'Avocado', 'Olive oil', 'Honey', 'Black coffee', 'Orange juice', 'Cola', 'Creatine monohydrate',
    'Garlic fried rice (sinangag)', 'Lugaw, plain', 'Banana cue', 'Kamote, boiled', 'Saba banana, boiled', 'Buko juice (coconut water)', 'Calamansi juice, sweetened', "Sago't gulaman",
    'Mango, ripe', 'Papaya, ripe', 'Pineapple', 'Watermelon', 'Pomelo (suha)', 'Jackfruit (langka)', 'Durian', 'Guava (bayabas)', 'Guyabano', 'Chico', 'Atis', 'Melon (cantaloupe)', 'Balimbing (star fruit)', 'Sampalok (tamarind)', 'Grapes',
    'Cooking oil (vegetable)', 'Palm oil', 'Coconut oil', 'Vinegar, white', 'Tomato sauce, plain', 'Tomato paste', 'Tomato ketchup', 'Salt', 'White sugar', 'Brown sugar', 'Coconut milk, canned', 'Coconut meat, grated', 'Cornstarch', 'White rice, uncooked', 'Sticky rice (malagkit), uncooked', 'Rice flour', 'Rice noodles (bihon), dry', 'Tapioca pearls (sago), dry', 'Chickpeas (garbanzos), cooked', 'Raisins', 'Mung beans (monggo), dry', 'Glass noodles (sotanghon), dry',
    'Garlic, raw', 'Onion, raw', 'Spring onion, raw', 'Ginger, raw', 'Tomato, raw', 'Potato, raw', 'Sweet potato, raw', 'Taro (gabi), raw', 'Taro leaves, raw', 'Cassava, raw', 'Purple yam (ube), raw', 'Saba banana, raw', 'Sweet corn, raw', 'Carrot, raw', 'Cabbage, raw', 'Pechay, raw', 'Green bell pepper, raw', 'Green chili, raw', 'Red chili, raw', 'Eggplant, raw', 'String beans (sitaw), raw', 'Green beans, raw', 'Bitter melon (ampalaya), raw', 'Okra, raw', 'Chayote (sayote), raw', 'Bamboo shoots, raw', 'Oyster mushrooms, raw', 'Bottle gourd (upo), raw', 'Sponge gourd (patola), raw', 'Squash (kalabasa), raw', 'Moringa leaves (malunggay), raw', 'Sweet potato leaves, raw', 'White radish (labanos), raw', 'Bean sprouts (togue), raw', 'Celery, raw', 'Lime, raw', 'Cucumber, raw', 'Cocoa powder, unsweetened',
  ]],
  ['meat', ['Chicken breast, cooked', 'Chicken thigh, cooked, skinless', 'Chicken feet, boiled', 'Chicken thigh with skin, raw', 'Chicken breast, skinless, raw', 'Whole chicken with skin, raw', 'Ground chicken, raw', 'Chicken liver, raw', 'Goat meat, raw', 'Chicken gizzard, raw']],
  ['pork', ['Pork tenderloin, cooked', 'Chicharon (pork rinds)', 'Pork intestine, boiled', 'Pork belly (liempo), raw', 'Pork shoulder (kasim), raw', 'Pork loin (lomo), raw', 'Pork ribs, raw', 'Pork feet (pata), raw', 'Ground pork, raw', 'Pork liver, raw', 'Lard']],
  ['beef', ['Ground beef 90% lean, cooked', 'Beef brisket, raw', 'Ground beef 80% lean, raw', 'Beef liver, raw', 'Beef tripe, raw']],
  ['fish', ['Salmon, cooked', 'Tilapia, cooked', 'Tilapia, fried', 'Galunggong, fried', 'Tuyo, fried', 'Bangus, fried (daing na bangus)', 'Sardines in tomato sauce, canned', 'Tinapa (smoked fish)', 'Milkfish (bangus), raw', 'Tilapia, raw', 'Mackerel, raw', 'Tuna, fresh, raw', 'Fish sauce (patis)']],
  ['fish soy', ['Tuna, canned in water']], // the broth in many cans is soy-based
  ['shellfish', ['Shrimp, cooked', 'Shrimp, raw', 'Squid, raw', 'Mussels, raw', 'Crab, raw', 'Clams, raw']],
  ['egg', ['Egg, whole', 'Egg white', 'Fried egg', 'Salted egg', 'Quail egg', 'Duck egg', 'Egg yolk', 'Mayonnaise']],
  ['meat egg', ['Balut']],
  ['milk', ['Greek yogurt, nonfat plain', 'Cottage cheese 2%', 'Milk, whole', 'Milk, skim', 'Cheddar cheese', 'Butter', 'Whipping cream', 'Powdered milk, whole', 'Evaporated milk', 'Condensed milk']],
  ['milk soy', ['Whey protein powder', 'Margarine', '3-in-1 coffee, prepared']],
  ['milk egg', ['Ice cream, vanilla']],
  ['peanut', ['Peanut butter', 'Peanuts, raw']],
  ['treenut', ['Almonds', 'Pili nuts', 'Cashew nuts, roasted and salted']],
  ['soy', ['Tofu, firm', 'Taho']],
  ['soy wheat', ['Soy sauce', 'Soy sauce, less sodium']],
  ['shellfish soy wheat', ['Oyster sauce']],
  // Oats are often milled with wheat, and beer is made from barley: both matter to people who avoid gluten.
  ['wheat', ['Oats, dry', 'Beer, regular', 'Pasta, cooked', 'Pasta, dry', 'Flour, all-purpose', 'Misua, dry']],
  ['wheat egg', ['Egg noodles, dry']],
  ['wheat milk soy', ['White bread', 'Whole wheat bread', 'Bread crumbs, dry', 'Milo with milk']],
  ['pork wheat soy milk', ['Liver spread']],

  // --- Older Filipino foods (foodsPh.ts) ---
  ['beef egg soy wheat', ['Tapsilog']],
  ['pork egg soy wheat', ['Tocilog', 'Longsilog']],
  ['meat soy wheat', ['Chicken adobo', 'Chicken inasal (leg quarter)']],
  ['pork soy wheat', ['Pork adobo', 'Pork tocino', 'Longganisa', 'Lechon kawali (fried pork belly)', 'Crispy pata', 'Luncheon meat, fried']],
  ['pork fish', ['Pork sinigang (with vegetables)', 'Dinuguan']],
  ['meat fish', ['Chicken tinola']],
  ['meat egg fish', ['Arroz caldo']],
  ['beef pork milk soy wheat peanut', ['Beef kaldereta']], // liver spread, cheese, sometimes peanut butter
  ['pork beef milk soy wheat', ['Pork menudo', 'Hotdog, Filipino red']],
  ['beef peanut fish shellfish', ['Kare-kare']],
  ['pork egg soy wheat milk', ['Pork sisig']],
  ['beef soy wheat', ['Bistek tagalog', 'Beef tapa', 'Corned beef, sautéed']],
  ['pork shellfish fish soy wheat egg', ['Pancit canton', 'Pancit palabok', 'Pancit bihon']],
  ['pork wheat soy egg milk fish shellfish', ['Instant pancit canton, dry pack']], // flavorings vary by brand
  ['egg', ['Tortang talong']],
  ['pork fish shellfish', ['Ginisang monggo', 'Pinakbet', 'Laing']],
  ['beef fish', ['Nilagang baka', 'Bulalo']],
  ['wheat egg milk soy', ['Pandesal', 'Ensaymada', 'Fried fruit pie']],
  ['egg milk wheat', ['Puto', 'Bibingka']],
  ['wheat', ['Turon']],
  ['milk egg', ['Halo-halo']],
  ['milk soy', ['Champorado']],
  ['pork wheat soy milk egg shellfish sesame', ['Siopao asado']],
  ['pork shellfish wheat soy egg sesame', ['Siomai, pork, steamed']],
  ['fish shellfish wheat soy egg', ['Fishball, fried']],
  ['egg wheat soy', ['Kwek-kwek']],
  ['pork shellfish wheat egg soy', ['Lumpiang shanghai, fried']],
  ['pork shellfish wheat egg soy peanut milk', ['Lumpiang sariwa']],

  // --- Fast food: brands don't publish everything, so the usual allergens are all counted ---
  ['meat wheat egg milk soy', ['Fried chicken, breaded (fast-food style)', "McDonald's 1-pc Chicken McDo with Rice", "McDonald's 2-pc Chicken McDo with Rice", "McDonald's Crispy Chicken Fillet with Rice"]],
  ['meat wheat egg milk soy sesame', ["McDonald's McChicken Sandwich", "McDonald's Crispy Chicken Sandwich"]],
  ['pork beef wheat milk soy egg', ['Sweet spaghetti, Filipino style', "McDonald's 1-pc Chicken McDo with McSpaghetti", 'Pizza, regular crust']],
  ['beef wheat soy milk egg', ['Burger steak with gravy (patty)']],
  ['beef wheat soy milk egg sesame', ["McDonald's Burger McDo", "McDonald's Cheeseburger", "McDonald's Double Cheeseburger", "McDonald's Quarter Pounder with Cheese", "McDonald's Big Mac"]],
  ['wheat milk soy', ['French fries, fast-food']],
];

/** Things these dishes usually have that their short recipe in dishesPh.ts leaves out. */
const DISH_EXTRAS: Record<string, string> = {
  'Kikiam, fried': 'shellfish soy',
  'Hopia monggo': 'pork', // the flaky crust is often made with lard
  Palitaw: 'sesame',
  'Utan Bisaya (law-uy)': 'fish',
  'Yang chow fried rice (chao fan)': 'sesame',
  'Carbonara, Filipino style': 'egg',
  'Pancit lomi': 'fish shellfish',
  'Beef mami': 'pork',
  'Dynamite lumpia': 'egg',
  'Lumpiang gulay (togue)': 'egg shellfish',
  'Chicken macaroni salad': 'pork', // often with ham
  Papaitan: 'pork',
  Goto: 'egg',
  'Arroz valenciana': 'shellfish',
  'Pancit bam-i': 'pork',
  'Pancit habhab': 'fish',
  'Pancit molo': 'sesame',
  'Sotanghon guisado': 'pork shellfish',
  'Chicken mami': 'pork',
  'Pares mami': 'pork',
  'Ginisang togue': 'pork',
  'Ginisang upo': 'pork',
  'Ginisang sayote': 'shellfish',
  'Cheese sticks (lumpia wrapper)': 'egg',
  'Street tempura': 'egg shellfish soy',
  Ngohiong: 'egg soy sesame',
  'Beef shawarma': 'milk soy sesame',
  'Beef with broccoli': 'sesame',
  Buchi: 'sesame wheat',
  Piaya: 'pork sesame', // the crust is often made with lard
  Otap: 'pork milk egg',
  'Hopia baboy': 'milk egg',
  'Chocolate crinkles': 'milk',
  'Siopao bola-bola': 'shellfish sesame',
  Tikoy: 'egg', // usually fried in egg
  'Buko pandan': 'soy',
  'Tsokolate (tablea)': 'peanut', // some tablea is made with peanuts
};

const read = (s: string): Flag[] => {
  const f = s.split(' ').filter(Boolean) as Flag[];
  return f.includes('pork') || f.includes('beef') ? [...new Set<Flag>(['meat', ...f])] : f;
};

const CONTAINS = new Map<string, Set<Flag>>();
for (const [flags, names] of LABELS) for (const n of names) CONTAINS.set(n.toLowerCase(), new Set(read(flags)));
for (const [dish, parts] of dishParts()) {
  const all = new Set(read(DISH_EXTRAS[dish] ?? ''));
  for (const p of parts) {
    const has = CONTAINS.get(p.toLowerCase());
    if (!has) throw new Error(`${dish}: no label for ${p}`);
    has.forEach((x) => all.add(x));
  }
  CONTAINS.set(dish.toLowerCase(), all);
}

/** What a listed food contains, or null when it isn't one of ours. */
export const labelOf = (name: string) => CONTAINS.get(name.toLowerCase()) ?? null;
/** For the tests: foods that DISH_EXTRAS names. */
export const EXTRA_NAMES = Object.keys(DISH_EXTRAS);

/** Clues in the name of a food we don't know (typed in, scanned or from a photo). */
const CLUES: Record<Flag, RegExp> = {
  pork: /pork|baboy|liempo|kasim|lechon(?!g? manok)|litson(?! manok)|bacon|\bham\b|hot ?dog|sausage|longgani[sz]a|tocino|sisig|siomai|chi(charon|charron)|\bspam\b|luncheon|humba|\bpata\b|tonkatsu|pepperoni|salami|barbecue|\bbbq\b|dinuguan|asado|\blard\b|menudo|embutido|bagnet|shanghai|liver spread/,
  beef: /beef|\bbaka\b|burger|steak|bistek|\btapa\b|tapsi|corned|bulalo|[ck]aldereta|kare.?kare|wagyu|\bpares\b|mechado|bolognese|shawarma|hot ?dog/,
  meat: /chicken|manok|turkey|\bduck|\bitik\b|goat|kambing|\blamb\b|\bmeat|\bkarne|nugget|inasal|\bwings?\b|adobo|tinola|balut|\bliver\b|\batay\b/,
  fish: /fish|\bisda|bangus|tilapia|\btuna|salmon|sardin|tuyo\b|tinapa|galunggong|anchov|dilis|patis|mackerel|sushi|sashimi|bagoong|seafood|kare.?kare/,
  shellfish: /shrimp|prawn|hipon|pasayan|\bcrab|alimango|alimasag|pusit|squid|calamar|mussel|tahong|\bclam|halaan|oyster|talaba|scallop|lobster|seafood|bagoong|alamang|\bkani\b|takoyaki|tempura|palabok|malabon|siomai/,
  egg: /\beggs?\b|itlog|omelet|\bmayo|leche flan|silog|mamon|cake|custard|\btorta|balut|carbonara|cookie|brownie/,
  milk: /milk|gatas|chee[sz]e|cheesy|keso|yogh?urt|cream|butter|whey|latte|cappuccino|leche|pizza|choco|milo\b|casein|pudding|protein (shake|bar|powder)|polvoron|pastillas|carbonara|cake|cookie|brownie|donut|doughnut/,
  peanut: /peanut|\bmani\b|kare.?kare|satay|snickers|reese|trail mix|granola/,
  treenut: /almond(?!iga)|cashew|kasoy|walnut|pecan|pistachio|hazelnut|macadamia|\bpili\b|nutella|\bnuts?\b|praline|trail mix|granola|sans rival|silvana/,
  soy: /\bsoy|tofu|tokwa|\btoyo\b|taho\b|edamame|\bmiso\b|tempeh|teriyaki|adobo|protein (shake|bar|powder)|\bvegan\b/,
  wheat: /bread|tinapay|pandesal|pan de|pasta|spaghetti|noodle|pancit|pansit|ramen|\bmami\b|\blomi\b|burger|pizza|sandwich|cake|cookie|brownie|biscuit|cracker|flour|wheat|gluten|lumpia|donut|doughnut|\bpie\b|waffle|\bwrap\b|siopao|siomai|toast|\bbuns?\b|\bbeer\b|barley|\boat|granola|cereal|teriyaki|\bsoy sauce|\btoyo\b|adobo|fried chicken|tempura|macaroni|carbonara|muffin|empanada|shawarma|nugget/,
  sesame: /sesame|\blinga\b|tahini|hummus|siomai|\bbuns?\b|burger/,
};

// --- The filters people pick ---

export type Avoid = Flag;
export const AVOID: { key: Avoid; label: string; detail?: string; kind: 'diet' | 'allergy' }[] = [
  { key: 'pork', label: 'Pork', detail: 'Also ham, hotdog, liver spread and lard', kind: 'diet' },
  { key: 'beef', label: 'Beef', kind: 'diet' },
  { key: 'meat', label: 'All meat', detail: 'Pork, beef, chicken and goat', kind: 'diet' },
  { key: 'fish', label: 'Fish', detail: 'Also patis', kind: 'allergy' },
  { key: 'shellfish', label: 'Shellfish', detail: 'Shrimp, crab, squid, clams, bagoong', kind: 'allergy' },
  { key: 'egg', label: 'Egg', kind: 'allergy' },
  { key: 'milk', label: 'Milk', detail: 'Also cheese, butter and whey', kind: 'allergy' },
  { key: 'peanut', label: 'Peanut', kind: 'allergy' },
  { key: 'treenut', label: 'Tree nuts', detail: 'Almond, cashew, pili and others', kind: 'allergy' },
  { key: 'soy', label: 'Soy', detail: 'Also toyo and tokwa', kind: 'allergy' },
  { key: 'wheat', label: 'Wheat and gluten', detail: 'Bread, noodles, toyo, oats', kind: 'allergy' },
  { key: 'sesame', label: 'Sesame', kind: 'allergy' },
];

export const avoidLabel = (k: Avoid) => AVOID.find((a) => a.key === k)!.label.toLowerCase();

/** Keep only filters we know from stored JSON. */
export const cleanAvoid = (raw: unknown): Avoid[] => (Array.isArray(raw) ? AVOID.map((a) => a.key).filter((k) => raw.includes(k)) : []);

/**
 * Checks foods against the filters. `clash` means at least one has (or, going by its name,
 * probably has) something avoided. `unsure` means one isn't in our lists, so nobody can promise.
 */
export function checkAvoid(names: string[], avoid: Avoid[], title?: string): { clash: boolean; unsure: boolean } {
  if (!avoid.length) return { clash: false, unsure: false };
  // Pork or beef in a name means meat too.
  const hint = (name: string, k: Avoid) => CLUES[k].test(name) || (k === 'meat' && (CLUES.pork.test(name) || CLUES.beef.test(name)));
  let unsure = false;
  let clash = !!title && avoid.some((k) => hint(title.toLowerCase(), k));
  for (const name of names) {
    const has = labelOf(name);
    if (!has) unsure = true;
    if (avoid.some((k) => (has ? has.has(k) : hint(name.toLowerCase(), k)))) clash = true;
  }
  return { clash, unsure };
}
