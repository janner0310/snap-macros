// More Filipino food, worked out from typical home recipes. Each dish lists the raw ingredients in
// grams and the weight of the finished dish; its nutrition is added up from ingredients.ts and the
// food list with the same math as the recipe builder. To correct a dish, change its amounts.
//
// How to read the recipes:
// - Meat is without bones, and oil is only what the food takes up, not what is in the pan.
// - A negative amount of lard is fat that melts off (grilling, roasting).
// - The finished weight includes the broth that is served.
// - USDA has no kangkong or bagoong: spinach stands in for kangkong, fish sauce and shrimp for bagoong.
// Recipes differ from kitchen to kitchen, so treat these as averages.
import { recipeTotals, type Ingredient } from '@/lib/recipes';
import type { Food } from './foods';
import { food } from './ingredients';

/** Short names for the ingredients used below. */
const NAMES = {
  belly: 'Pork belly (liempo), raw', kasim: 'Pork shoulder (kasim), raw', loin: 'Pork loin (lomo), raw', pata: 'Pork feet (pata), raw',
  groundPork: 'Ground pork, raw', porkLiver: 'Pork liver, raw', chicken: 'Whole chicken with skin, raw', thigh: 'Chicken thigh with skin, raw',
  breast: 'Chicken breast, skinless, raw', chickenLiver: 'Chicken liver, raw', beef: 'Beef brisket, raw', goat: 'Goat meat, raw',
  bangus: 'Milkfish (bangus), raw', tilapia: 'Tilapia, raw', mackerel: 'Mackerel, raw', tuna: 'Tuna, fresh, raw', shrimp: 'Shrimp, raw', squid: 'Squid, raw',
  oil: 'Cooking oil (vegetable)', lard: 'Lard', soy: 'Soy sauce', vinegar: 'Vinegar, white', patis: 'Fish sauce (patis)', oyster: 'Oyster sauce',
  tomatoSauce: 'Tomato sauce, plain', tomatoPaste: 'Tomato paste', ketchup: 'Tomato ketchup', mayo: 'Mayonnaise', margarine: 'Margarine', liverSpread: 'Liver spread',
  salt: 'Salt', sugar: 'White sugar', brown: 'Brown sugar', gata: 'Coconut milk, canned', coconut: 'Coconut meat, grated', cream: 'Whipping cream',
  milkPowder: 'Powdered milk, whole', evap: 'Evaporated milk', condensed: 'Condensed milk', flour: 'Flour, all-purpose', cornstarch: 'Cornstarch',
  malagkit: 'Sticky rice (malagkit), uncooked', riceFlour: 'Rice flour', bihon: 'Rice noodles (bihon), dry', misua: 'Misua, dry', pasta: 'Pasta, dry',
  eggNoodles: 'Egg noodles, dry', sotanghon: 'Glass noodles (sotanghon), dry', crumbs: 'Bread crumbs, dry', sago: 'Tapioca pearls (sago), dry',
  garbanzos: 'Chickpeas (garbanzos), cooked', monggo: 'Mung beans (monggo), dry', peanuts: 'Peanuts, raw', raisins: 'Raisins',
  garlic: 'Garlic, raw', onion: 'Onion, raw', springOnion: 'Spring onion, raw', ginger: 'Ginger, raw', tomato: 'Tomato, raw', potato: 'Potato, raw',
  kamote: 'Sweet potato, raw', gabi: 'Taro (gabi), raw', cassava: 'Cassava, raw', ube: 'Purple yam (ube), raw', saba: 'Saba banana, raw', corn: 'Sweet corn, raw',
  carrot: 'Carrot, raw', cabbage: 'Cabbage, raw', pechay: 'Pechay, raw', bell: 'Green bell pepper, raw', greenChili: 'Green chili, raw', redChili: 'Red chili, raw',
  eggplant: 'Eggplant, raw', sitaw: 'String beans (sitaw), raw', greenBeans: 'Green beans, raw', ampalaya: 'Bitter melon (ampalaya), raw', okra: 'Okra, raw',
  patola: 'Sponge gourd (patola), raw', kalabasa: 'Squash (kalabasa), raw', malunggay: 'Moringa leaves (malunggay), raw', camoteTops: 'Sweet potato leaves, raw',
  labanos: 'White radish (labanos), raw', togue: 'Bean sprouts (togue), raw', celery: 'Celery, raw', sayote: 'Chayote (sayote), raw', lime: 'Lime, raw',
  quailEgg: 'Quail egg', yolk: 'Egg yolk', kangkong: 'Spinach, raw',
  // From the food list
  egg: 'Egg, whole', milk: 'Milk, whole', butter: 'Butter', cheese: 'Cheddar cheese', tofu: 'Tofu, firm', rice: 'White rice, cooked', cannedTuna: 'Tuna, canned in water',
  peanutButter: 'Peanut butter', blackBeans: 'Black beans, cooked', banana: 'Banana', hotdog: 'Hotdog, Filipino red', luncheonMeat: 'Luncheon meat, fried',
  cornedBeef: 'Corned beef, sautéed', friedBangus: 'Bangus, fried (daing na bangus)', friedEgg: 'Fried egg', sinangag: 'Garlic fried rice (sinangag)',
  chicharon: 'Chicharon (pork rinds)', chickenFeet: 'Chicken feet, boiled', porkIntestine: 'Pork intestine, boiled',
  sardines: 'Sardines in tomato sauce, canned', mango: 'Mango, ripe', papaya: 'Papaya, ripe', pineapple: 'Pineapple', langka: 'Jackfruit (langka)',
} as const;
type Key = keyof typeof NAMES;
type Dish = [name: string, serving: number, servingLabel: string, aliases: string, finishedGrams: number, raw: Partial<Record<Key, number>>];

const DISHES: Dish[] = [
  // Silog plates (1 cup sinangag, 1 fried egg and the ulam, like the ones in foodsPh.ts)
  ['Hotsilog', 306, '1 plate', 'hotdog sinangag itlog silog', 306, { sinangag: 170, friedEgg: 46, hotdog: 90 }],
  ['Bangsilog', 336, '1 plate', 'bangus sinangag itlog silog', 336, { sinangag: 170, friedEgg: 46, friedBangus: 120 }],
  ['Cornsilog', 316, '1 plate', 'corned beef sinangag itlog silog', 316, { sinangag: 170, friedEgg: 46, cornedBeef: 100 }],
  ['Spamsilog', 276, '1 plate', 'luncheon meat spam sinangag itlog silog', 276, { sinangag: 170, friedEgg: 46, luncheonMeat: 60 }],

  // Pork
  ['Bicol express', 150, '1 serving', 'bicol express baboy gata sili', 850, { kasim: 300, belly: 200, gata: 400, greenChili: 100, redChili: 10, onion: 80, garlic: 15, shrimp: 30, patis: 25, oil: 14, salt: 3 }],
  ['Pork igado', 150, '1 serving', 'igado baboy atay ilocano', 750, { loin: 400, porkLiver: 150, soy: 45, vinegar: 60, garlic: 15, onion: 80, bell: 100, carrot: 60, oil: 28 }],
  ['Pork humba', 120, '1 serving', 'humba baboy bisaya sweet braised pork', 720, { belly: 250, kasim: 450, soy: 60, vinegar: 60, brown: 50, garlic: 20, blackBeans: 40 }],
  ['Pork binagoongan', 150, '1 serving', 'binagoongan baboy bagoong', 900, { kasim: 450, belly: 150, shrimp: 60, patis: 30, tomato: 120, onion: 80, garlic: 15, vinegar: 30, brown: 15, oil: 14, eggplant: 150 }],
  ['Pork pochero', 250, '1 serving', 'pochero putsero baboy saba', 1800, { kasim: 500, saba: 250, potato: 200, cabbage: 200, pechay: 150, garbanzos: 100, tomatoSauce: 250, onion: 80, garlic: 10, patis: 18, oil: 14, salt: 11 }],
  ['Lechon paksiw', 150, '1 serving', 'lechon paksiw baboy', 900, { belly: 300, kasim: 400, liverSpread: 100, vinegar: 80, soy: 45, brown: 50, garlic: 15, onion: 80 }],
  ['Lechon (roast pig)', 120, '1 serving with skin', 'lechon baboy cebu litson', 620, { belly: 500, kasim: 500, salt: 10, lard: -120 }],
  ['Pork barbecue (stick)', 60, '1 stick', 'barbecue bbq baboy inihaw street food', 430, { kasim: 500, soy: 45, ketchup: 60, sugar: 40, garlic: 10, lime: 10, oil: 10, lard: -20 }],
  ['Grilled liempo', 120, '1 serving', 'inihaw liempo baboy sinugba pork belly', 330, { belly: 250, kasim: 250, soy: 30, lime: 15, garlic: 10, lard: -70 }],
  ['Fried pork chop', 120, '1 piece', 'porkchop pritong baboy', 390, { loin: 500, flour: 30, oil: 35, salt: 5, lime: 10 }],
  ['Nilagang baboy', 400, '1 bowl', 'nilaga baboy soup', 2500, { kasim: 500, potato: 250, cabbage: 250, pechay: 100, saba: 150, onion: 80, salt: 13, patis: 10 }],
  ['Pork giniling (picadillo)', 180, '1 serving', 'giniling baboy picadillo ground pork', 1050, { groundPork: 500, potato: 250, carrot: 100, raisins: 30, tomatoSauce: 200, onion: 80, garlic: 10, soy: 20, bell: 50, oil: 14, salt: 6 }],
  ['Tortang giniling', 120, '1 piece', 'torta giniling omelette itlog', 580, { groundPork: 200, egg: 200, potato: 150, carrot: 50, onion: 50, oil: 40, salt: 4 }],
  ['Pork embutido', 100, '3 slices', 'embutido baboy meatloaf', 900, { groundPork: 500, egg: 100, hotdog: 90, carrot: 80, raisins: 40, cheese: 50, crumbs: 60, onion: 60, ketchup: 30, salt: 8 }],
  ["Tokwa't baboy", 150, '1 serving', 'tokwa baboy tofu pork', 600, { tofu: 300, kasim: 100, belly: 100, soy: 45, vinegar: 60, onion: 60, oil: 35, sugar: 5 }],

  // Chicken
  ['Chicken afritada', 200, '1 serving', 'afritada apritada manok', 1650, { chicken: 800, potato: 300, carrot: 150, bell: 100, tomatoSauce: 250, onion: 100, garlic: 15, oil: 28, patis: 18, salt: 9 }],
  ['Chicken curry, Filipino style', 200, '1 serving', 'curry manok gata', 1850, { chicken: 800, gata: 400, potato: 300, carrot: 150, bell: 100, onion: 80, ginger: 15, garlic: 10, patis: 25, oil: 28, salt: 9 }],
  ['Ginataang manok', 200, '1 serving', 'ginataan manok gata chicken coconut milk', 1800, { chicken: 800, gata: 400, sayote: 300, malunggay: 40, ginger: 30, onion: 80, garlic: 10, patis: 25, oil: 14, salt: 9 }],
  ['Lechon manok (roast chicken)', 170, '1/4 chicken, no bones', 'lechon manok litson andoks baliwag roast chicken', 700, { chicken: 1000, soy: 30, sugar: 10, lime: 15, garlic: 15, lard: -45, salt: 3 }],
  ['Chicken sisig', 130, '1 serving', 'sisig manok', 560, { thigh: 500, onion: 100, greenChili: 20, mayo: 40, soy: 20, lime: 20, butter: 20, salt: 3 }],
  ['Chicken sopas', 350, '1 bowl', 'sopas manok macaroni soup', 2700, { pasta: 250, breast: 250, evap: 250, hotdog: 90, carrot: 100, cabbage: 150, celery: 40, onion: 80, butter: 30, garlic: 10, salt: 15 }],
  ['Chicken sotanghon soup', 350, '1 bowl', 'sotanghon manok glass noodle soup', 2000, { breast: 200, sotanghon: 120, carrot: 60, cabbage: 100, egg: 100, onion: 60, garlic: 15, oil: 20, patis: 25, salt: 8 }],

  // Beef and goat
  ['Beef mechado', 200, '1 serving', 'mechado mitsado baka', 1500, { beef: 700, potato: 300, carrot: 150, tomatoSauce: 250, soy: 45, lime: 15, onion: 100, garlic: 15, bell: 60, oil: 28, salt: 7 }],
  ['Beef pares (ulam only)', 150, '1 serving', 'pares baka', 950, { beef: 600, soy: 60, brown: 50, garlic: 20, ginger: 15, onion: 80, cornstarch: 15, oil: 14, springOnion: 15 }],
  ['Balbacua', 300, '1 bowl', 'balbacua balbakwa baka bisaya stew', 1900, { beef: 500, pata: 200, peanutButter: 40, blackBeans: 50, tomatoSauce: 100, onion: 80, garlic: 15, ginger: 15, oil: 14, patis: 25, salt: 7 }],
  ['Kalderetang kambing', 200, '1 serving', 'caldereta kambing kaldereta goat kanding', 1500, { goat: 700, potato: 300, carrot: 150, liverSpread: 80, tomatoSauce: 250, tomatoPaste: 40, bell: 100, onion: 100, garlic: 15, oil: 42, cheese: 40, salt: 10 }],

  // Fish and seafood
  ['Sinigang na hipon', 350, '1 bowl', 'sinigang hipon shrimp soup', 2400, { shrimp: 500, kangkong: 150, labanos: 150, sitaw: 100, okra: 60, gabi: 150, tomato: 120, onion: 80, patis: 30, lime: 60, salt: 12 }],
  ['Sinigang na bangus', 350, '1 bowl', 'sinigang bangus isda milkfish soup', 2400, { bangus: 500, kangkong: 150, labanos: 150, sitaw: 100, okra: 60, gabi: 150, tomato: 120, onion: 80, patis: 30, lime: 60, salt: 12 }],
  ['Tinolang isda (tinowa)', 350, '1 bowl', 'tinola isda tinowa tula bisaya fish soup', 2000, { mackerel: 500, malunggay: 40, tomato: 120, springOnion: 30, onion: 60, ginger: 20, salt: 14 }],
  ['Paksiw na bangus', 200, '1 serving', 'paksiw bangus isda inun-unan milkfish vinegar', 950, { bangus: 500, vinegar: 120, ginger: 20, garlic: 15, eggplant: 150, ampalaya: 100, greenChili: 20, salt: 8, patis: 10 }],
  ['Ginataang tilapia', 220, '1 serving', 'ginataan tilapia gata isda', 1100, { tilapia: 500, gata: 400, pechay: 150, ginger: 20, onion: 60, garlic: 10, greenChili: 20, patis: 20, salt: 4 }],
  ['Fish escabeche (sweet and sour)', 180, '1 serving', 'escabeche isda sweet and sour fish', 900, { tilapia: 500, flour: 30, oil: 60, vinegar: 80, sugar: 60, ketchup: 40, carrot: 60, bell: 80, onion: 60, ginger: 20, cornstarch: 10, salt: 5 }],
  ['Grilled bangus (inihaw)', 180, '1/2 fish', 'inihaw bangus sinugba isda stuffed milkfish', 600, { bangus: 500, tomato: 150, onion: 100, ginger: 10, salt: 5 }],
  ['Grilled tuna (inihaw)', 150, '1 serving', 'inihaw tuna sinugba isda panga', 420, { tuna: 500, soy: 20, lime: 10, oil: 10 }],
  ['Kinilaw na isda', 120, '1 serving', 'kinilaw kilawin tanigue isda ceviche', 850, { mackerel: 500, vinegar: 120, onion: 80, ginger: 30, greenChili: 15, lime: 40, gata: 60, salt: 6 }],
  ['Tuna sisig', 130, '1 serving', 'sisig tuna isda', 380, { cannedTuna: 240, onion: 80, greenChili: 15, mayo: 30, lime: 15, oil: 10, soy: 10 }],
  ['Garlic butter shrimp', 120, '1 serving', 'buttered shrimp hipon pasayan', 470, { shrimp: 500, butter: 50, garlic: 30, oil: 14, sugar: 5, salt: 3 }],
  ['Calamares', 100, '1 serving', 'calamares pusit fried squid', 480, { squid: 400, flour: 80, cornstarch: 30, egg: 50, oil: 60, salt: 5 }],
  ['Adobong pusit', 150, '1 serving', 'pusit squid nukos adobo', 650, { squid: 600, soy: 40, vinegar: 60, garlic: 20, onion: 80, tomato: 100, oil: 28, sugar: 5 }],

  // Vegetables, tofu and eggs
  ['Chopsuey', 200, '1 serving', 'chopsuey chop suey gulay vegetables', 1000, { cabbage: 250, carrot: 100, sayote: 150, greenBeans: 100, bell: 60, loin: 100, shrimp: 80, chickenLiver: 50, quailEgg: 80, oyster: 36, soy: 10, cornstarch: 12, onion: 60, garlic: 10, oil: 28, salt: 4 }],
  ['Ginisang ampalaya with egg', 150, '1 serving', 'ginisa ampalaya itlog gulay paliya bitter melon', 480, { ampalaya: 300, egg: 100, tomato: 100, onion: 60, garlic: 10, oil: 28, patis: 10, salt: 1 }],
  ['Ginisang repolyo', 150, '1 serving', 'ginisa repolyo gulay cabbage', 620, { cabbage: 500, groundPork: 100, carrot: 60, onion: 60, garlic: 10, oil: 20, patis: 15 }],
  ['Ginataang kalabasa at sitaw', 200, '1 serving', 'ginataan kalabasa sitaw gata gulay squash', 1300, { kalabasa: 500, sitaw: 200, shrimp: 200, gata: 400, onion: 80, garlic: 10, ginger: 10, patis: 25, oil: 14, salt: 5 }],
  ['Adobong kangkong', 120, '1 serving', 'kangkong gulay tangkong adobo', 380, { kangkong: 400, soy: 40, vinegar: 30, garlic: 20, onion: 50, oil: 28 }],
  ['Adobong sitaw', 150, '1 serving', 'adobong sitaw gulay batong string beans adobo', 620, { sitaw: 400, kasim: 150, soy: 45, vinegar: 40, garlic: 15, onion: 60, oil: 28 }],
  ['Utan Bisaya (law-uy)', 350, '1 bowl', 'utan law uy laswa gulay bisaya vegetable soup', 1800, { kalabasa: 250, eggplant: 150, okra: 100, sitaw: 100, malunggay: 60, camoteTops: 80, tomato: 60, springOnion: 20, ginger: 10, salt: 10 }],
  ['Ensaladang talong', 120, '1 serving', 'ensalada talong eggplant salad', 400, { eggplant: 300, tomato: 100, onion: 50, vinegar: 30, patis: 10 }],
  ['Fried tokwa', 100, '1 serving', 'tokwa pritong tofu', 260, { tofu: 300, oil: 30 }],

  // Rice, noodles and soups
  ['Yang chow fried rice (chao fan)', 200, '1 plate', 'yang chow yangchow chao fan chaofan fried rice', 900, { rice: 600, egg: 100, loin: 100, shrimp: 60, carrot: 50, springOnion: 20, oil: 42, soy: 15, garlic: 10, salt: 7 }],
  ['Java rice', 170, '1 cup', 'java rice kanin yellow rice', 650, { rice: 600, margarine: 45, ketchup: 15, garlic: 10, salt: 4 }],
  ['Beef mami', 500, '1 bowl', 'mami baka noodle soup', 2200, { eggNoodles: 200, beef: 250, cabbage: 100, pechay: 80, egg: 100, springOnion: 20, soy: 30, garlic: 10, oil: 14, salt: 11 }],
  ['Pancit lomi', 450, '1 bowl', 'lomi batangas noodle soup', 2300, { eggNoodles: 250, loin: 150, porkLiver: 80, egg: 100, cabbage: 100, carrot: 60, cornstarch: 40, soy: 30, garlic: 15, onion: 60, oil: 28, salt: 11 }],
  ['La Paz batchoy', 500, '1 bowl', 'batchoy la paz iloilo noodle soup', 2300, { eggNoodles: 200, loin: 150, porkLiver: 80, porkIntestine: 50, shrimp: 30, chicharon: 40, garlic: 20, springOnion: 20, soy: 20, patis: 20, oil: 14, salt: 7 }],
  ['Misua with patola', 350, '1 bowl', 'miswa misua patola soup', 2000, { misua: 150, patola: 300, groundPork: 150, onion: 60, garlic: 10, oil: 14, patis: 10, salt: 4 }],
  ['Carbonara, Filipino style', 250, '1 plate', 'carbonara pasta creamy spaghetti', 1800, { pasta: 400, evap: 370, cream: 180, luncheonMeat: 120, cheese: 60, butter: 30, garlic: 10, onion: 60, salt: 5 }],
  ['Ginisang sardinas', 130, '1 serving', 'sardinas sardines ginisa isda', 260, { sardines: 155, onion: 40, garlic: 5, tomato: 60, oil: 14 }],

  // Street food
  ['Isaw (grilled pork intestine)', 60, '2 sticks', 'isaw baboy bituka street food', 380, { porkIntestine: 400, soy: 20, ketchup: 20, sugar: 10, vinegar: 10 }],
  ['Adidas (grilled chicken feet)', 70, '2 pieces, no bones', 'adidas paa manok chicken feet street food', 470, { chickenFeet: 500, soy: 30, ketchup: 20, sugar: 15 }],
  ['Kikiam, fried', 75, '5 pieces', 'kikiam street food', 540, { tilapia: 150, groundPork: 80, flour: 120, cornstarch: 40, egg: 50, onion: 30, sugar: 10, salt: 6, oil: 45 }],
  ['Tokneneng', 80, '1 piece', 'tokneneng itlog egg street food', 320, { egg: 200, flour: 60, cornstarch: 15, oil: 35, salt: 2 }],
  ['Okoy (shrimp fritter)', 80, '1 piece', 'okoy ukoy hipon shrimp fritter', 430, { shrimp: 100, cornstarch: 60, flour: 40, kalabasa: 150, carrot: 50, egg: 50, oil: 70, salt: 4 }],
  ['Dynamite lumpia', 90, '3 pieces', 'dynamite lumpia sili cheese', 600, { greenChili: 300, cheese: 120, groundPork: 100, flour: 90, oil: 70, salt: 2 }],
  ['Lumpiang gulay (togue)', 70, '1 piece', 'lumpia gulay togue toge vegetable spring roll', 620, { togue: 250, tofu: 100, carrot: 80, kamote: 100, greenBeans: 60, groundPork: 80, flour: 80, oil: 80, garlic: 10, onion: 40, salt: 5 }],
  ['Empanada (chicken)', 90, '1 piece', 'empanada manok', 880, { flour: 300, butter: 100, sugar: 30, egg: 50, breast: 200, potato: 120, carrot: 60, raisins: 20, onion: 60, oil: 14, salt: 5 }],
  ['Adobong mani', 30, '1 small pack', 'mani peanuts adobo garlic', 300, { peanuts: 300, garlic: 20, oil: 10, salt: 3 }],
  ['Camote cue', 120, '1 stick', 'camote cue kamote sweet potato street food', 430, { kamote: 400, brown: 100, oil: 40 }],
  ['Maruya', 80, '1 piece', 'maruya saging banana fritter', 560, { saba: 300, flour: 100, sugar: 50, egg: 50, milk: 80, oil: 60 }],

  // Kakanin
  ['Biko', 100, '1 slice', 'biko kakanin malagkit rice cake', 1350, { malagkit: 400, gata: 600, brown: 250, salt: 2 }],
  ['Suman', 100, '1 piece', 'suman budbud ibos kakanin malagkit', 1200, { malagkit: 500, gata: 300, sugar: 30, salt: 8 }],
  ['Puto maya', 100, '1 serving', 'puto maya malagkit bisaya kakanin', 780, { malagkit: 300, gata: 250, sugar: 40, ginger: 10, salt: 3 }],
  ['Kutsinta', 60, '2 pieces', 'kutsinta cuchinta kakanin', 790, { riceFlour: 100, flour: 100, brown: 200, coconut: 40 }],
  ['Sapin-sapin', 100, '1 slice', 'sapin sapin kakanin', 1250, { riceFlour: 250, gata: 400, condensed: 150, sugar: 100, coconut: 40 }],
  ['Palitaw', 70, '2 pieces', 'palitaw kakanin', 630, { riceFlour: 250, coconut: 100, sugar: 80 }],
  ['Pichi-pichi', 90, '3 pieces', 'pichi pichi cassava kakanin', 1050, { cassava: 500, sugar: 200, coconut: 120 }],
  ['Maja blanca', 100, '1 slice', 'maja blanca kakanin mais coconut pudding', 1450, { gata: 600, cornstarch: 120, condensed: 200, evap: 200, corn: 200, sugar: 50, coconut: 30 }],
  ['Cassava cake', 110, '1 slice', 'cassava cake kamoteng kahoy balanghoy kakanin', 1800, { cassava: 900, gata: 400, condensed: 300, evap: 150, egg: 100, sugar: 60, butter: 40, cheese: 50 }],
  ['Puto bumbong', 120, '1 serving', 'puto bumbong pasko kakanin', 720, { riceFlour: 300, margarine: 40, coconut: 80, brown: 60 }],
  ['Espasol', 40, '1 piece', 'espasol kakanin', 800, { riceFlour: 300, gata: 300, sugar: 150 }],
  ['Ginataang bilo-bilo (binignit)', 250, '1 bowl', 'binignit bilo bilo ginataan tabirak merienda', 2100, { gata: 500, riceFlour: 150, kamote: 200, saba: 200, gabi: 100, langka: 60, sago: 50, sugar: 120 }],
  ['Ginataang mais', 250, '1 bowl', 'ginataang mais corn porridge', 1500, { gata: 400, malagkit: 150, corn: 250, sugar: 100 }],

  // Breads and sweets
  ['Pan de coco', 50, '1 piece', 'pan de coco tinapay bread coconut', 740, { flour: 300, sugar: 60, milk: 120, margarine: 40, egg: 50, coconut: 120, brown: 60, salt: 4 }],
  ['Spanish bread', 50, '1 piece', 'spanish bread tinapay', 660, { flour: 300, sugar: 90, margarine: 90, egg: 50, milk: 130, crumbs: 60, salt: 2 }],
  ['Monay', 70, '1 piece', 'monay tinapay bread', 700, { flour: 400, sugar: 80, milk: 180, egg: 50, margarine: 30, salt: 6 }],
  ['Mamon', 50, '1 piece', 'mamon sponge cake', 590, { flour: 120, egg: 300, sugar: 150, oil: 60, butter: 20 }],
  ['Hopia monggo', 45, '1 piece', 'hopia monggo munggo', 780, { flour: 300, oil: 110, monggo: 150, sugar: 130, salt: 2 }],
  ['Polvoron', 25, '1 piece', 'polvoron pulburon', 510, { flour: 200, milkPowder: 100, sugar: 100, butter: 120 }],
  ['Leche flan', 90, '1 slice', 'leche flan custard', 980, { yolk: 180, condensed: 390, evap: 370, sugar: 100 }],
  ['Ube halaya', 60, '1/4 cup', 'ube halaya jam purple yam', 980, { ube: 500, condensed: 300, evap: 200, butter: 50, sugar: 50 }],
  ['Egg pie', 110, '1 slice', 'egg pie itlog', 1050, { flour: 200, butter: 100, egg: 250, evap: 370, sugar: 150 }],
  ['Yema', 15, '1 piece', 'yema candy itlog', 420, { yolk: 100, condensed: 390, butter: 20 }],
  ['Pastillas de leche', 24, '2 pieces', 'pastillas gatas milk candy', 450, { milkPowder: 120, condensed: 300, sugar: 40 }],
  ['Fruit salad with cream', 150, '1 cup', 'fruit salad cream condensed handaan', 980, { pineapple: 300, papaya: 200, banana: 100, langka: 80, raisins: 20, cream: 130, condensed: 150 }],
  ['Mais con yelo', 350, '1 glass', 'mais con yelo corn ice', 350, { corn: 100, evap: 80, sugar: 25 }],
  ['Mango shake', 350, '1 glass', 'mango shake mangga', 435, { mango: 200, evap: 60, sugar: 25 }],
];

/**
 * Foods taken straight from USDA data (sources as in ingredients.ts). Durian and pomelo have no
 * sugar or saturated fat value there, so those stay unknown.
 */
export const PLAIN_PH: Food[] = [
  food('Mango, ripe', 200, '1 medium, flesh', 'mangga mango carabao', [60, 0.82, 15, 0.38, 1.6, 13.7, 1, 0.092, 0, 168, 11, 0.16, 36.4]),
  food('Papaya, ripe', 150, '1 cup', 'papaya kapayas', [43, 0.47, 10.8, 0.26, 1.7, 7.82, 8, 0.081, 0, 182, 20, 0.25, 60.9]),
  food('Pineapple', 165, '1 cup', 'pinya pineapple', [49.7, 0.539, 13.1, 0.12, 1.4, 9.85, 1.21, 0.009, 0, 109, 12.7, 0.291, 47.8]),
  food('Watermelon', 280, '1 wedge', 'pakwan watermelon', [30, 0.61, 7.55, 0.15, 0.4, 6.2, 1, 0.016, 0, 112, 7, 0.24, 8.1]),
  food('Pomelo (suha)', 190, '1 cup', 'suha buongon pomelo', [38, 0.76, 9.62, 0.04, 1, null, 1, null, 0, 216, 4, 0.11, 61]),
  food('Jackfruit (langka)', 100, '5 pieces', 'langka nangka jackfruit', [95, 1.72, 23.2, 0.64, 1.5, 19.1, 2, 0.195, 0, 448, 24, 0.23, 13.7]),
  food('Durian', 100, '2 seeds, flesh', 'durian davao', [147, 1.47, 27.1, 5.33, 3.8, null, 2, null, 0, 436, 6, 0.43, 19.7]),
  food('Guava (bayabas)', 55, '1 fruit', 'bayabas guava', [67.9, 2.55, 14.3, 0.95, 5.4, 8.92, 1.82, 0.272, 0, 417, 18.2, 0.261, 228]),
  food('Sardines in tomato sauce, canned', 90, '1 small can, drained', 'sardinas sardines ligo mega isda', [185, 20.9, 0.54, 10.4, 0.1, 0.43, 414, 2.68, 61, 341, 240, 2.3, 1]),
  food('Tinapa (smoked fish)', 60, '1 fish, no bones', 'tinapa isda smoked fish', [217, 24.6, 0, 12.4, 0, 0, 918, 2.79, 82, 447, 84, 1.51, 1]),
  food('Chicken feet, boiled', 70, '2 pieces, no bones', 'paa manok adidas', [215, 19.4, 0.2, 14.6, 0, 0, 67.1, 3.92, 83.5, 30.6, 88.2, 0.906, 0]),
  food('Pork intestine, boiled', 85, '1 serving', 'bituka baboy isaw chitterlings', [233, 12.5, 0, 20.3, 0, 0, 18, 9.52, 277, 14, 25, 1.47, 0]),
  food('Ice cream, vanilla', 66, '1/2 cup', 'ice cream sorbetes', [208, 3.5, 23.6, 11, 0.697, 21.2, 80.3, 6.79, 43.9, 198, 127, 0.0909, 0.606]),
  food('Beer, regular', 330, '1 bottle', 'beer san miguel pilsen serbesa', [43.8, 0.471, 3.54, 0, 0, 0, 3.37, 0, 0, 26.9, 3.37, 0.0337, 0]),
];

/** Served raw. Everything else loses about a third of its vitamin C in the pan. */
const UNCOOKED = new Set(['Kinilaw na isda', 'Fruit salad with cream', 'Mango shake']);

const r1 = (x: number) => Math.round(x * 10) / 10;

/** Each dish and the names of its ingredients. Melted-off fat (a negative amount) isn't one. */
export const dishParts = (): [dish: string, parts: string[]][] =>
  DISHES.map((d) => [d[0], (Object.entries(d[5]) as [Key, number][]).filter(([, g]) => g > 0).map(([k]) => NAMES[k])]);

/** The dishes above, per 100 g. `known` is every food a recipe can use. */
export function buildDishes(known: Food[]): Food[] {
  const byName = new Map(known.map((f) => [f.name, f]));
  return DISHES.map(([name, serving, servingLabel, aliases, finished, raw]) => {
    const items = (Object.entries(raw) as [Key, number][]).map(([k, grams]): Ingredient => {
      const f = byName.get(NAMES[k]);
      if (!f) throw new Error(`${name}: unknown ingredient ${k}`);
      return { ...f, grams, fiber: f.fiber ?? null, sugar: f.sugar ?? null, sodium: f.sodium ?? null, micros: f.micros ?? {} };
    });
    const t = recipeTotals(items);
    const per = (v: number) => (v * 100) / finished;
    if (t.micros.vitC != null && !UNCOOKED.has(name)) t.micros.vitC *= 0.7;
    return {
      name,
      serving,
      servingLabel,
      aliases,
      kcal: Math.round(per(t.kcal)),
      protein: r1(per(t.protein)),
      carbs: r1(per(t.carbs)),
      fat: r1(per(t.fat)),
      fiber: r1(per(t.fiber ?? 0)),
      sugar: r1(per(t.sugar ?? 0)),
      sodium: Math.round(per(t.sodium ?? 0)),
      micros: Object.fromEntries(Object.entries(t.micros).map(([k, v]) => [k, Math.round(per(v) * 100) / 100])),
    };
  });
}
