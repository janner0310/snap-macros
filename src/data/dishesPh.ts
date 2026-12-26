// More Filipino food, worked out from typical home recipes. Each dish lists the raw ingredients in
// grams and the weight of the finished dish; its nutrition is added up from ingredients.ts and the
// food list with the same math as the recipe builder. To correct a dish, change its amounts.
//
// How to read the recipes:
// - Meat is without bones, and oil is only what the food takes up, not what is in the pan.
// - A negative amount of lard is fat that melts off (grilling, roasting).
// - The finished weight includes the broth that is served.
// - USDA has no kangkong or bagoong: spinach stands in for kangkong, fish sauce and shrimp for bagoong.
// - USDA has no young coconut (buko) either: a third of its weight in mature coconut stands in for it.
// - Unripe jackfruit, banana blossom and dried danggit have no good stand-in, so dishes made of them are left out.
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
  tripe: 'Beef tripe, raw', gizzard: 'Chicken gizzard, raw', groundBeef: 'Ground beef 80% lean, raw', crab: 'Crab, raw', mussels: 'Mussels, raw', clams: 'Clams, raw',
  bigas: 'White rice, uncooked', cocoa: 'Cocoa powder, unsweetened', cucumber: 'Cucumber, raw', upo: 'Bottle gourd (upo), raw', bamboo: 'Bamboo shoots, raw',
  // From the food list
  egg: 'Egg, whole', milk: 'Milk, whole', butter: 'Butter', cheese: 'Cheddar cheese', tofu: 'Tofu, firm', rice: 'White rice, cooked', cannedTuna: 'Tuna, canned in water',
  peanutButter: 'Peanut butter', blackBeans: 'Black beans, cooked', banana: 'Banana', hotdog: 'Hotdog, Filipino red', luncheonMeat: 'Luncheon meat, fried',
  cornedBeef: 'Corned beef, sautéed', friedBangus: 'Bangus, fried (daing na bangus)', friedEgg: 'Fried egg', sinangag: 'Garlic fried rice (sinangag)',
  chicharon: 'Chicharon (pork rinds)', chickenFeet: 'Chicken feet, boiled', porkIntestine: 'Pork intestine, boiled',
  sardines: 'Sardines in tomato sauce, canned', mango: 'Mango, ripe', papaya: 'Papaya, ripe', pineapple: 'Pineapple', langka: 'Jackfruit (langka)',
  bread: 'White bread', eggWhite: 'Egg white', avocado: 'Avocado', broccoli: 'Broccoli, cooked', bukoJuice: 'Buko juice (coconut water)', melon: 'Melon (cantaloupe)',
  porkAdobo: 'Pork adobo', porkSisig: 'Pork sisig', siomai: 'Siomai, pork, steamed', friedChicken: 'Fried chicken, breaded (fast-food style)',
} as const;
type Key = keyof typeof NAMES;
type Dish = [name: string, serving: number, servingLabel: string, aliases: string, finishedGrams: number, raw: Partial<Record<Key, number>>];

const DISHES: Dish[] = [
  // Silog plates (1 cup sinangag, 1 fried egg and the ulam, like the ones in foodsPh.ts)
  ['Hotsilog', 306, '1 plate', 'hotdog sinangag itlog silog', 306, { sinangag: 170, friedEgg: 46, hotdog: 90 }],
  ['Bangsilog', 336, '1 plate', 'bangus sinangag itlog silog', 336, { sinangag: 170, friedEgg: 46, friedBangus: 120 }],
  ['Cornsilog', 316, '1 plate', 'corned beef sinangag itlog silog', 316, { sinangag: 170, friedEgg: 46, cornedBeef: 100 }],
  ['Spamsilog', 276, '1 plate', 'luncheon meat spam sinangag itlog silog', 276, { sinangag: 170, friedEgg: 46, luncheonMeat: 60 }],
  ['Chicksilog', 336, '1 plate', 'chicken manok sinangag itlog silog', 336, { sinangag: 170, friedEgg: 46, friedChicken: 120 }],
  ['Porksilog', 316, '1 plate', 'porkchop baboy sinangag itlog silog', 316, { sinangag: 170, friedEgg: 46, loin: 130, flour: 8, oil: 9, salt: 1 }],
  ['Adobosilog', 336, '1 plate', 'pork adobo baboy sinangag itlog silog', 336, { sinangag: 170, friedEgg: 46, porkAdobo: 120 }],
  ['Sisilog', 336, '1 plate', 'pork sisig baboy sinangag itlog silog', 336, { sinangag: 170, friedEgg: 46, porkSisig: 120 }],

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
  ['Pork steak (bistek na baboy)', 150, '1 serving', 'pork steak bistek baboy', 640, { loin: 500, soy: 50, lime: 40, onion: 150, garlic: 10, oil: 28 }],
  ['Bagnet', 100, '1 serving', 'bagnet baboy ilocos crispy pork belly', 520, { belly: 500, kasim: 500, salt: 12, lard: -150 }],
  ['Pork hamonado', 150, '1 serving', 'hamonado hamonada baboy pineapple', 800, { kasim: 600, pineapple: 200, soy: 45, brown: 50, garlic: 10, onion: 60, oil: 14 }],
  ['Bola-bola (fried meatballs)', 100, '4 pieces', 'bola bola almondigas baboy meatballs', 590, { groundPork: 500, egg: 50, crumbs: 40, carrot: 60, onion: 60, oil: 30, salt: 6 }],
  ['Pork kilawin', 150, '1 serving', 'kilawin kilawing baboy atay', 700, { kasim: 400, porkLiver: 150, vinegar: 120, onion: 80, garlic: 15, oil: 14, patis: 10, salt: 5 }],
  ['Dinakdakan', 130, '1 serving', 'dinakdakan baboy ilocano', 560, { kasim: 300, belly: 200, porkLiver: 80, mayo: 40, onion: 80, lime: 30, greenChili: 20, ginger: 15, salt: 5 }],
  ['Sinuglaw', 130, '1 serving', 'sinuglaw sinugba kinilaw tuna isda baboy davao', 750, { tuna: 300, belly: 250, vinegar: 100, cucumber: 100, onion: 80, lime: 40, ginger: 30, greenChili: 20, salt: 6, lard: -40 }],

  // Chicken
  ['Chicken afritada', 200, '1 serving', 'afritada apritada manok', 1650, { chicken: 800, potato: 300, carrot: 150, bell: 100, tomatoSauce: 250, onion: 100, garlic: 15, oil: 28, patis: 18, salt: 9 }],
  ['Chicken curry, Filipino style', 200, '1 serving', 'curry manok gata', 1850, { chicken: 800, gata: 400, potato: 300, carrot: 150, bell: 100, onion: 80, ginger: 15, garlic: 10, patis: 25, oil: 28, salt: 9 }],
  ['Ginataang manok', 200, '1 serving', 'ginataan manok gata chicken coconut milk', 1800, { chicken: 800, gata: 400, sayote: 300, malunggay: 40, ginger: 30, onion: 80, garlic: 10, patis: 25, oil: 14, salt: 9 }],
  ['Lechon manok (roast chicken)', 170, '1/4 chicken, no bones', 'lechon manok litson andoks baliwag roast chicken', 700, { chicken: 1000, soy: 30, sugar: 10, lime: 15, garlic: 15, lard: -45, salt: 3 }],
  ['Chicken sisig', 130, '1 serving', 'sisig manok', 560, { thigh: 500, onion: 100, greenChili: 20, mayo: 40, soy: 20, lime: 20, butter: 20, salt: 3 }],
  ['Chicken sopas', 350, '1 bowl', 'sopas manok macaroni soup', 2700, { pasta: 250, breast: 250, evap: 250, hotdog: 90, carrot: 100, cabbage: 150, celery: 40, onion: 80, butter: 30, garlic: 10, salt: 15 }],
  ['Chicken sotanghon soup', 350, '1 bowl', 'sotanghon manok glass noodle soup', 2000, { breast: 200, sotanghon: 120, carrot: 60, cabbage: 100, egg: 100, onion: 60, garlic: 15, oil: 20, patis: 25, salt: 8 }],
  ['Chicken adobo sa gata', 180, '1 serving', 'gata manok adobo coconut', 1150, { chicken: 800, gata: 300, soy: 60, vinegar: 80, garlic: 20, onion: 60 }],
  ['Chicken pastel', 200, '1 serving', 'pastel manok creamy chicken', 1150, { breast: 500, potato: 200, carrot: 150, hotdog: 90, cream: 120, butter: 40, onion: 80, flour: 15, cheese: 30, salt: 8 }],
  ['Pininyahang manok', 200, '1 serving', 'pininyahan pinya manok pineapple chicken', 1500, { chicken: 800, pineapple: 250, evap: 200, carrot: 150, bell: 80, onion: 80, garlic: 10, patis: 25, oil: 14, salt: 6 }],
  ['Sinampalukang manok', 350, '1 bowl', 'sinampalukan sinigang manok chicken tamarind soup', 2300, { chicken: 800, kangkong: 150, sitaw: 100, eggplant: 100, tomato: 100, onion: 60, ginger: 20, patis: 30, salt: 10 }],
  ['Chicken binakol', 350, '1 bowl', 'binakol manok buko soup', 2400, { chicken: 800, bukoJuice: 1000, coconut: 60, malunggay: 40, ginger: 30, onion: 60, patis: 25, salt: 8 }],
  ['Chicken piaparan', 200, '1 serving', 'piaparan piaran manok maranao coconut', 1400, { chicken: 800, gata: 300, coconut: 150, bell: 80, onion: 80, ginger: 20, greenChili: 20, oil: 14, salt: 10 }],
  ['Chicken barbecue, Filipino style', 170, '1 leg quarter, no bones', 'barbecue bbq manok inihaw', 650, { thigh: 800, soy: 60, ketchup: 60, brown: 40, lime: 15, garlic: 10, lard: -40 }],
  ['Buttered chicken', 150, '1 serving', 'buttered chicken manok garlic', 950, { chicken: 1000, flour: 80, cornstarch: 40, oil: 80, butter: 60, garlic: 20, salt: 8, lard: -50 }],
  ['Pritong manok (home fried chicken)', 150, '1 serving, no bones', 'pritong prito manok fried chicken', 680, { chicken: 1000, oil: 20, lime: 10, salt: 10, lard: -50 }],
  ['Adobong atay at balunbalunan', 130, '1 serving', 'atay balunbalunan batikolon manok chicken liver gizzard adobo', 520, { chickenLiver: 300, gizzard: 300, soy: 50, vinegar: 60, garlic: 15, onion: 60, oil: 28 }],
  ['Adobong paa ng manok', 120, '1 serving, no bones', 'chicken feet paa manok adobo', 560, { chickenFeet: 500, soy: 40, vinegar: 20, brown: 20, garlic: 10, oil: 14 }],
  ['Chicken macaroni salad', 150, '1 cup', 'macaroni salad manok handaan', 1080, { pasta: 200, breast: 200, mayo: 200, pineapple: 150, carrot: 80, cheese: 60, raisins: 40, onion: 30, salt: 3 }],

  // Beef and goat
  ['Beef mechado', 200, '1 serving', 'mechado mitsado baka', 1500, { beef: 700, potato: 300, carrot: 150, tomatoSauce: 250, soy: 45, lime: 15, onion: 100, garlic: 15, bell: 60, oil: 28, salt: 7 }],
  ['Beef pares (ulam only)', 150, '1 serving', 'pares baka', 950, { beef: 600, soy: 60, brown: 50, garlic: 20, ginger: 15, onion: 80, cornstarch: 15, oil: 14, springOnion: 15 }],
  ['Balbacua', 300, '1 bowl', 'balbacua balbakwa baka bisaya stew', 1900, { beef: 500, pata: 200, peanutButter: 40, blackBeans: 50, tomatoSauce: 100, onion: 80, garlic: 15, ginger: 15, oil: 14, patis: 25, salt: 7 }],
  ['Kalderetang kambing', 200, '1 serving', 'caldereta kambing kaldereta goat kanding', 1500, { goat: 700, potato: 300, carrot: 150, liverSpread: 80, tomatoSauce: 250, tomatoPaste: 40, bell: 100, onion: 100, garlic: 15, oil: 42, cheese: 40, salt: 10 }],
  ['Papaitan', 300, '1 bowl', 'papaitan pinapaitan baka ilocano innards soup', 1800, { tripe: 300, beef: 200, onion: 80, lime: 40, ginger: 20, garlic: 15, greenChili: 10, oil: 14, patis: 20, salt: 8 }],
  ['Callos', 200, '1 serving', 'callos tripe baka tuwalya', 1150, { tripe: 400, hotdog: 100, garbanzos: 150, tomatoSauce: 250, bell: 100, carrot: 100, onion: 80, garlic: 10, oil: 28, salt: 7 }],
  ['Beef morcon', 150, '2 slices', 'morcon baka beef roll handaan', 1000, { beef: 600, hotdog: 90, egg: 100, cheese: 60, carrot: 60, tomatoSauce: 200, onion: 80, soy: 30, oil: 28, salt: 4 }],
  ['Beef salpicao', 120, '1 serving', 'salpicao baka garlic beef', 430, { beef: 500, butter: 30, garlic: 30, oyster: 30, soy: 15, oil: 14 }],
  ['Beef sinigang', 350, '1 bowl', 'baka sinigang na baka soup', 2400, { beef: 500, kangkong: 150, labanos: 150, sitaw: 100, okra: 60, gabi: 150, tomato: 120, onion: 80, patis: 30, lime: 60, salt: 12 }],
  ['Beef rendang', 150, '1 serving', 'rendang baka maranao', 950, { beef: 600, gata: 400, coconut: 50, onion: 100, ginger: 20, garlic: 15, redChili: 15, brown: 10, oil: 14, salt: 9 }],
  ['Beef with broccoli', 150, '1 serving', 'beef broccoli baka', 680, { beef: 350, broccoli: 250, oyster: 40, soy: 20, cornstarch: 12, garlic: 10, sugar: 5, oil: 28 }],
  ['Ampalaya con carne', 150, '1 serving', 'ampalaya baka beef gulay bitter melon', 620, { beef: 300, ampalaya: 300, oyster: 30, soy: 20, cornstarch: 10, onion: 60, garlic: 10, oil: 28 }],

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
  ['Sarciadong isda', 180, '1 serving', 'sarciado isda fish tomato egg', 900, { tilapia: 500, egg: 100, tomato: 250, onion: 80, garlic: 10, oil: 50, patis: 15, salt: 3 }],
  ['Rellenong bangus', 150, '1 serving', 'relyeno relyenong rellenong bangus isda stuffed milkfish', 800, { bangus: 500, egg: 100, potato: 80, carrot: 60, raisins: 30, onion: 60, flour: 15, oil: 50, soy: 15, salt: 4 }],
  ['Sinaing na tulingan', 120, '1 serving', 'sinaing tulingan isda batangas', 520, { mackerel: 600, belly: 40, lime: 10, salt: 10 }],
  ['Breaded fish fillet, fried', 120, '1 serving', 'fish fillet isda cream dory', 500, { tilapia: 400, flour: 60, cornstarch: 30, egg: 50, oil: 50, salt: 5 }],
  ['Halabos na hipon', 120, '1 serving', 'halabos hipon steamed shrimp', 420, { shrimp: 500, salt: 5 }],
  ['Ginataang hipon', 180, '1 serving', 'ginataan hipon gata shrimp coconut', 900, { shrimp: 500, gata: 400, onion: 60, ginger: 20, greenChili: 20, garlic: 10, patis: 15, salt: 4 }],
  ['Camaron rebosado', 120, '1 serving', 'camaron rebosado hipon fried shrimp', 520, { shrimp: 400, flour: 90, cornstarch: 30, egg: 50, oil: 60, salt: 5 }],
  ['Steamed crab (alimango)', 120, '1 medium, meat', 'alimango alimasag kasag crab', 430, { crab: 500, salt: 3 }],
  ['Ginataang alimasag', 220, '1 serving', 'ginataan alimasag gata crab kalabasa sitaw', 1250, { crab: 400, gata: 400, kalabasa: 250, sitaw: 150, onion: 60, ginger: 20, garlic: 10, patis: 20, salt: 4 }],
  ['Tinolang tahong', 300, '1 bowl', 'tahong tinola mussels soup', 1500, { mussels: 500, malunggay: 40, onion: 60, ginger: 30, oil: 14, salt: 4 }],
  ['Baked tahong', 100, '1 serving, no shells', 'tahong baked mussels cheese', 450, { mussels: 400, cheese: 100, butter: 60, garlic: 20 }],
  ['Halaan soup', 300, '1 bowl', 'halaan clam soup tulya', 1400, { clams: 300, malunggay: 40, onion: 60, ginger: 30, oil: 14, salt: 3 }],
  ['Grilled squid (inihaw na pusit)', 150, '1 serving', 'inihaw pusit sinugba nukos', 560, { squid: 600, tomato: 100, onion: 80, soy: 20, lime: 10, oil: 10 }],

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
  ['Tokwa sisig', 130, '1 serving', 'sizzling tofu sisig tokwa', 520, { tofu: 400, onion: 80, mayo: 40, soy: 20, lime: 15, greenChili: 15, oil: 40 }],
  ['Gising-gising', 180, '1 serving', 'gising gising gulay gata baboy spicy beans', 850, { greenBeans: 400, groundPork: 200, gata: 300, greenChili: 30, onion: 60, garlic: 10, patis: 20, oil: 14 }],
  ['Dinengdeng (inabraw)', 350, '1 bowl', 'dinengdeng inabraw gulay isda ilocano', 1700, { bangus: 150, kalabasa: 150, eggplant: 150, ampalaya: 100, sitaw: 100, okra: 80, malunggay: 30, shrimp: 10, patis: 40 }],
  ['Poqui-poqui', 150, '1 serving', 'poqui poqui pukpuki talong itlog ilocano', 620, { eggplant: 400, egg: 150, tomato: 120, onion: 60, garlic: 10, oil: 28, salt: 4 }],
  ['Ginisang sayote', 150, '1 serving', 'ginisa sayote gulay', 600, { sayote: 500, groundPork: 80, onion: 60, garlic: 10, oil: 20, patis: 12 }],
  ['Ginisang upo', 180, '1 serving', 'ginisa upo gulay', 750, { upo: 600, shrimp: 80, tomato: 60, onion: 60, garlic: 10, oil: 20, patis: 15 }],
  ['Ginisang togue', 150, '1 serving', 'ginisa togue toge gulay bean sprouts', 660, { togue: 400, tofu: 150, shrimp: 60, carrot: 60, onion: 50, garlic: 10, oyster: 20, soy: 10, oil: 28 }],
  ['Ginisang pechay', 150, '1 serving', 'ginisa pechay petsay gulay', 460, { pechay: 500, groundPork: 80, onion: 50, garlic: 10, oil: 20, patis: 12 }],
  ['Ginisang Baguio beans', 150, '1 serving', 'ginisa baguio beans gulay green beans', 540, { greenBeans: 400, groundPork: 100, carrot: 50, onion: 50, garlic: 10, soy: 20, oil: 20 }],
  ['Ensaladang pipino', 120, '1 serving', 'ensalada pipino cucumber salad', 500, { cucumber: 400, vinegar: 60, onion: 40, sugar: 15, salt: 4 }],
  ['Ensaladang ampalaya', 100, '1 serving', 'ensalada ampalaya paliya salad', 480, { ampalaya: 300, tomato: 120, onion: 60, vinegar: 40, sugar: 10, salt: 3 }],
  ['Ensaladang talbos ng kamote', 120, '1 serving', 'ensalada talbos kamote salad', 400, { camoteTops: 300, tomato: 100, onion: 50, lime: 20, patis: 15 }],
  ['Okra, boiled', 100, '10 pieces', 'okra nilagang steamed', 290, { okra: 300 }],

  // Rice, noodles and soups
  ['Yang chow fried rice (chao fan)', 200, '1 plate', 'yang chow yangchow chao fan chaofan fried rice', 900, { rice: 600, egg: 100, loin: 100, shrimp: 60, carrot: 50, springOnion: 20, oil: 42, soy: 15, garlic: 10, salt: 7 }],
  ['Java rice', 170, '1 cup', 'java rice kanin yellow rice', 650, { rice: 600, margarine: 45, ketchup: 15, garlic: 10, salt: 4 }],
  ['Beef mami', 500, '1 bowl', 'mami baka noodle soup', 2200, { eggNoodles: 200, beef: 250, cabbage: 100, pechay: 80, egg: 100, springOnion: 20, soy: 30, garlic: 10, oil: 14, salt: 11 }],
  ['Pancit lomi', 450, '1 bowl', 'lomi batangas noodle soup', 2300, { eggNoodles: 250, loin: 150, porkLiver: 80, egg: 100, cabbage: 100, carrot: 60, cornstarch: 40, soy: 30, garlic: 15, onion: 60, oil: 28, salt: 11 }],
  ['La Paz batchoy', 500, '1 bowl', 'batchoy la paz iloilo noodle soup', 2300, { eggNoodles: 200, loin: 150, porkLiver: 80, porkIntestine: 50, shrimp: 30, chicharon: 40, garlic: 20, springOnion: 20, soy: 20, patis: 20, oil: 14, salt: 7 }],
  ['Misua with patola', 350, '1 bowl', 'miswa misua patola soup', 2000, { misua: 150, patola: 300, groundPork: 150, onion: 60, garlic: 10, oil: 14, patis: 10, salt: 4 }],
  ['Carbonara, Filipino style', 250, '1 plate', 'carbonara pasta creamy spaghetti', 1800, { pasta: 400, evap: 370, cream: 180, luncheonMeat: 120, cheese: 60, butter: 30, garlic: 10, onion: 60, salt: 5 }],
  ['Ginisang sardinas', 130, '1 serving', 'sardinas sardines ginisa isda', 260, { sardines: 155, onion: 40, garlic: 5, tomato: 60, oil: 14 }],
  ['Pork adobo fried rice', 200, '1 plate', 'baboy adobo rice kanin', 800, { rice: 600, porkAdobo: 200, garlic: 15, oil: 14 }],
  ['Arroz valenciana', 220, '1 plate', 'valenciana bringhe paella malagkit handaan', 1900, { malagkit: 300, bigas: 200, chicken: 400, gata: 300, hotdog: 90, egg: 100, bell: 80, onion: 80, raisins: 20, oil: 28, patis: 25, salt: 6 }],
  ['Chicken pastil', 190, '1 pack', 'pastil manok rice maguindanao', 830, { rice: 600, breast: 250, soy: 25, onion: 40, garlic: 10, oil: 20, salt: 2 }],
  ['Siomai rice', 275, '1 plate', 'siomai rice toyomansi', 275, { rice: 160, siomai: 100, soy: 10, oil: 5 }],
  ['Goto', 350, '1 bowl', 'goto lugaw tuwalya baka tripe porridge', 2400, { bigas: 200, tripe: 300, ginger: 20, garlic: 20, springOnion: 20, oil: 20, patis: 25, salt: 6 }],
  ['Pares mami', 500, '1 bowl', 'pares mami baka beef noodle soup', 2200, { eggNoodles: 200, beef: 300, soy: 40, brown: 30, ginger: 10, garlic: 10, springOnion: 15, oil: 14, salt: 8 }],
  ['Chicken mami', 500, '1 bowl', 'mami manok noodle soup', 2200, { eggNoodles: 200, breast: 250, cabbage: 100, egg: 100, springOnion: 20, garlic: 10, oil: 10, salt: 14 }],
  ['Pancit molo', 400, '1 bowl', 'molo iloilo dumpling soup', 2200, { flour: 150, groundPork: 250, shrimp: 100, breast: 100, egg: 50, onion: 60, garlic: 15, springOnion: 20, oil: 14, patis: 20, salt: 8 }],
  ['Almondigas (bola-bola with misua)', 350, '1 bowl', 'almondigas bola bola misua soup baboy', 1900, { groundPork: 300, misua: 100, patola: 150, egg: 50, onion: 60, garlic: 10, springOnion: 15, oil: 14, salt: 5 }],
  ['Pancit malabon', 250, '1 plate', 'malabon pancit seafood noodles', 1700, { bihon: 400, shrimp: 200, squid: 100, egg: 150, chicharon: 40, cornstarch: 20, garlic: 20, oil: 56, patis: 40, salt: 4 }],
  ['Pancit habhab', 200, '1 serving', 'habhab lucban quezon noodles', 1500, { eggNoodles: 400, loin: 150, shrimp: 80, sayote: 150, carrot: 80, onion: 60, garlic: 15, soy: 40, oil: 56 }],
  ['Pancit bam-i', 250, '1 plate', 'bam i bami bisaya cebu canton sotanghon', 1750, { eggNoodles: 250, sotanghon: 150, breast: 150, shrimp: 100, cabbage: 200, carrot: 100, onion: 60, garlic: 15, oyster: 20, soy: 50, oil: 56 }],
  ['Sotanghon guisado', 200, '1 plate', 'pancit sotanghon guisado glass noodles', 1350, { sotanghon: 250, breast: 200, cabbage: 150, carrot: 100, greenBeans: 80, onion: 60, garlic: 15, soy: 50, oil: 42 }],
  ['Pancit batil patung', 300, '1 plate', 'batil patung patong tuguegarao noodles', 1250, { eggNoodles: 250, beef: 150, porkLiver: 50, egg: 200, togue: 150, onion: 60, garlic: 10, soy: 40, oil: 42 }],
  ['Baked macaroni', 250, '1 serving', 'baked mac macaroni pasta handaan', 2050, { pasta: 400, groundBeef: 300, tomatoSauce: 500, hotdog: 90, cheese: 150, evap: 200, butter: 30, flour: 30, sugar: 30, onion: 80, oil: 14, salt: 8 }],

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
  ['Ginanggang', 100, '1 stick', 'ginanggang saging saba grilled banana', 400, { saba: 400, margarine: 30, sugar: 40 }],
  ['Kamote fries', 100, '1 serving', 'camote fries kamote sweet potato', 300, { kamote: 400, oil: 40, sugar: 15, salt: 2 }],
  ['Boiled corn (nilagang mais)', 110, '1 ear, kernels', 'nilagang mais corn', 300, { corn: 300 }],
  ['Boiled peanuts (nilagang mani)', 60, '1/2 cup, no shells', 'nilagang mani', 535, { peanuts: 300, salt: 6 }],
  ['Binatog', 150, '1 cup', 'binatog mais corn niyog', 480, { corn: 400, coconut: 60, sugar: 20, salt: 3 }],
  ['Cheese sticks (lumpia wrapper)', 60, '4 pieces', 'cheese sticks lumpia keso', 340, { cheese: 200, flour: 90, oil: 60 }],
  ['Street tempura', 75, '3 sticks', 'tempura fish street food isda', 470, { tilapia: 150, flour: 150, cornstarch: 40, sugar: 10, oil: 50, salt: 6 }],
  ['Ngohiong', 80, '1 piece', 'ngohiong ngo hiong cebu lumpia baboy', 560, { groundPork: 200, bamboo: 150, shrimp: 50, flour: 100, cornstarch: 40, oil: 70, salt: 5 }],
  ['Beef shawarma', 230, '1 wrap', 'shawarma baka pita', 230, { flour: 60, beef: 80, cucumber: 20, tomato: 20, onion: 10, mayo: 15, garlic: 3, salt: 1 }],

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
  ['Kalamay', 80, '1 slice', 'kalamay calamay kakanin bohol', 1000, { riceFlour: 300, gata: 400, brown: 250 }],
  ['Bibingkang malagkit', 100, '1 slice', 'bibingka malagkit kakanin', 1350, { malagkit: 400, gata: 700, brown: 250 }],
  ['Tupig', 60, '1 piece', 'tupig kakanin pangasinan ilocos', 650, { riceFlour: 300, coconut: 150, gata: 100, brown: 120 }],
  ['Tikoy', 70, '2 slices', 'tikoy nian gao chinese new year', 1050, { riceFlour: 400, sugar: 300 }],
  ['Cassava suman', 100, '1 piece', 'suman cassava balanghoy kamoteng kahoy kakanin', 1150, { cassava: 800, gata: 200, brown: 200 }],
  ['Buchi', 80, '2 pieces', 'buchi butsi monggo sesame ball', 620, { riceFlour: 250, monggo: 80, sugar: 100, oil: 50 }],
  ['Carioca', 90, '3 pieces', 'carioca karyoka cascaron bitsu bitsu kakanin', 620, { riceFlour: 250, gata: 200, coconut: 50, brown: 100, oil: 50 }],
  ['Ginataang monggo', 250, '1 bowl', 'ginataan munggo totong monggo merienda', 1500, { malagkit: 150, monggo: 80, gata: 500, sugar: 100 }],
  ['Minatamis na saging', 150, '1 cup', 'minatamis saging saba sweet banana', 900, { saba: 500, brown: 150, sago: 20 }],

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
  ['Buko salad', 150, '1 cup', 'buko salad coconut fruit handaan', 1500, { coconut: 200, pineapple: 300, langka: 80, cream: 250, condensed: 300 }],
  ['Buko pandan', 150, '1 cup', 'buko pandan salad gulaman handaan', 1250, { coconut: 130, sago: 40, cream: 250, condensed: 300 }],
  ['Buko pie', 120, '1 slice', 'buko pie laguna coconut', 1350, { flour: 300, butter: 150, coconut: 170, evap: 250, sugar: 100, cornstarch: 50, egg: 50 }],
  ['Kababayan', 45, '1 piece', 'kababayan tinapay muffin bread', 500, { flour: 200, sugar: 130, egg: 50, milk: 120, oil: 40 }],
  ['Pan de regla (kalihim)', 60, '1 piece', 'pan de regla kalihim ligaya tinapay bread', 760, { flour: 300, crumbs: 80, sugar: 130, margarine: 50, egg: 50, milk: 180 }],
  ['Cheese bread', 50, '1 piece', 'cheese bread tinapay keso', 590, { flour: 300, sugar: 60, egg: 50, milk: 130, margarine: 40, cheese: 60 }],
  ['Ube cheese pandesal', 60, '1 piece', 'ube cheese pandesal tinapay bread', 700, { flour: 300, ube: 100, sugar: 70, milk: 120, egg: 50, butter: 40, cheese: 80 }],
  ['Pianono', 50, '1 slice', 'pianono sponge roll cake tinapay', 470, { egg: 250, flour: 100, sugar: 120, margarine: 60 }],
  ['Brazo de Mercedes', 90, '1 slice', 'brazo mercedes meringue custard roll', 850, { eggWhite: 240, sugar: 150, yolk: 140, condensed: 390, butter: 20 }],
  ['Chocolate crinkles', 30, '1 piece', 'crinkles cookie chocolate', 540, { flour: 150, cocoa: 50, sugar: 230, egg: 100, oil: 60 }],
  ['Piaya', 40, '1 piece', 'piaya bacolod muscovado', 470, { flour: 250, brown: 150, oil: 60 }],
  ['Otap', 30, '2 pieces', 'otap utap cebu biscuit', 550, { flour: 300, sugar: 150, oil: 90 }],
  ['Torta Cebuana', 80, '1 piece', 'torta cebu bisaya cake argao', 720, { flour: 250, sugar: 180, yolk: 150, lard: 100, milk: 80, raisins: 20 }],
  ['Hopia baboy', 45, '1 piece', 'hopia baboy onion', 590, { flour: 300, lard: 110, sugar: 130, onion: 60, salt: 2 }],
  ['Siopao bola-bola', 140, '1 piece', 'siopao bola bola baboy bun', 960, { flour: 300, groundPork: 350, egg: 100, milk: 150, sugar: 60, onion: 60, soy: 20, oil: 20 }],
  ['Egg sandwich', 112, '1 sandwich', 'egg sandwich itlog tinapay', 112, { bread: 50, egg: 50, mayo: 12 }],
  ['Tuna sandwich', 112, '1 sandwich', 'tuna sandwich isda tinapay', 112, { bread: 50, cannedTuna: 50, mayo: 12 }],
  ['Chicken sandwich (home-made)', 107, '1 sandwich', 'chicken sandwich manok tinapay', 107, { bread: 50, breast: 60, mayo: 12 }],

  // Drinks
  ['Avocado shake', 350, '1 glass', 'avocado shake abokado', 350, { avocado: 100, milk: 100, condensed: 20 }],
  ['Buko shake', 350, '1 glass', 'buko shake coconut', 350, { bukoJuice: 150, coconut: 15, evap: 40, sugar: 15 }],
  ['Melon sa malamig', 300, '1 glass', 'melon juice cantaloupe', 300, { melon: 100, sugar: 20 }],
  ['Salabat', 240, '1 cup', 'salabat luya ginger tea', 240, { ginger: 15, brown: 15 }],
  ['Tsokolate (tablea)', 235, '1 cup', 'tsokolate sikwate tablea hot chocolate', 235, { cocoa: 12, sugar: 20, milk: 200 }],
  ['Mais con yelo', 350, '1 glass', 'mais con yelo corn ice', 350, { corn: 100, evap: 80, sugar: 25 }],
  ['Mango shake', 350, '1 glass', 'mango shake mangga', 435, { mango: 200, evap: 60, sugar: 25 }],
];

/**
 * Foods taken straight from USDA data (sources as in ingredients.ts). Values it doesn't have (sugar
 * in durian, pomelo, chico and atis, fiber and sugar in pili) stay unknown.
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
  food('Guyabano', 150, '1 cup, flesh', 'guyabano soursop labana', [66, 1, 16.8, 0.3, 3.3, 13.5, 14, 0.05, 0, 278, 14, 0.6, 20.6]),
  food('Chico', 170, '1 fruit', 'chico sapodilla tsiko', [83, 0.44, 20, 1.1, 5.3, null, 12, 0.19, 0, 193, 21, 0.8, 14.7]),
  food('Atis', 155, '1 fruit, flesh', 'atis sugar apple sweetsop', [94, 2.06, 23.6, 0.29, 4.4, null, 9, 0.05, 0, 247, 24, 0.6, 36.3]),
  food('Melon (cantaloupe)', 160, '1 cup', 'melon milon cantaloupe', [34, 0.84, 8.16, 0.19, 0.9, 7.86, 16, 0.05, 0, 267, 9, 0.21, 36.7]),
  food('Balimbing (star fruit)', 90, '1 medium', 'balimbing starfruit carambola', [31, 1.04, 6.73, 0.33, 2.8, 3.98, 2, 0.02, 0, 133, 3, 0.08, 34.4]),
  food('Sampalok (tamarind)', 20, '5 pieces, flesh', 'sampalok tamarind sambag', [239, 2.8, 62.5, 0.6, 5.1, 38.8, 28, 0.27, 0, 628, 74, 2.8, 3.5]),
  food('Grapes', 150, '1 cup', 'ubas grapes', [69, 0.72, 18.1, 0.16, 0.9, 15.5, 2, 0.05, 0, 191, 10, 0.36, 3.2]),
  food('Pili nuts', 30, '1 small pack', 'pili bicol nuts', [719, 10.8, 3.98, 79.6, null, null, 3, 31.2, 0, 507, 145, 3.53, 0.58]),
  food('Cashew nuts, roasted and salted', 30, '1 small pack', 'kasoy cashew nuts', [574, 15.3, 32.7, 46.4, 3, 5.01, 640, 9.16, 0, 565, 45, 6, 0]),
  food('Sardines in tomato sauce, canned', 90, '1 small can, drained', 'sardinas sardines ligo mega isda', [185, 20.9, 0.54, 10.4, 0.1, 0.43, 414, 2.68, 61, 341, 240, 2.3, 1]),
  food('Tinapa (smoked fish)', 60, '1 fish, no bones', 'tinapa isda smoked fish', [217, 24.6, 0, 12.4, 0, 0, 918, 2.79, 82, 447, 84, 1.51, 1]),
  food('Chicken feet, boiled', 70, '2 pieces, no bones', 'paa manok adidas', [215, 19.4, 0.2, 14.6, 0, 0, 67.1, 3.92, 83.5, 30.6, 88.2, 0.906, 0]),
  food('Pork intestine, boiled', 85, '1 serving', 'bituka baboy isaw chitterlings', [233, 12.5, 0, 20.3, 0, 0, 18, 9.52, 277, 14, 25, 1.47, 0]),
  food('Ice cream, vanilla', 66, '1/2 cup', 'ice cream sorbetes', [208, 3.5, 23.6, 11, 0.697, 21.2, 80.3, 6.79, 43.9, 198, 127, 0.0909, 0.606]),
  food('Beer, regular', 330, '1 bottle', 'beer san miguel pilsen serbesa', [43.8, 0.471, 3.54, 0, 0, 0, 3.37, 0, 0, 26.9, 3.37, 0.0337, 0]),
];

/** Served raw. Everything else loses about a third of its vitamin C in the pan. */
const UNCOOKED = new Set(['Kinilaw na isda', 'Fruit salad with cream', 'Mango shake', 'Sinuglaw', 'Ensaladang pipino', 'Buko salad', 'Avocado shake', 'Melon sa malamig']);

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
