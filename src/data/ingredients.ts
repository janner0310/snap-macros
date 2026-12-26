// Raw ingredients for the recipe builder. Built-in dishes and cooked foods are in foods.ts.
//
// Values are per 100 g from USDA FoodData Central (SR Legacy), looked up in Dec 2026. Raw chicken
// (except ground), beef, salt, goat, offal, some pantry items and a few vegetables come from
// nutritionvalue.org, which republishes the same USDA data. null = USDA doesn't list it.
// Close stand-ins: lime for calamansi, plantain for saba, liverwurst for liver spread, somen for
// misua, plain rice flour for galapong.
// `serving` is a typical cooking amount, used as the starting grams in a recipe.
import type { Micros } from '@/lib/micros';
import type { Food } from './foods';

type V = number | null;
type Values = [kcal: number, protein: number, carbs: number, fat: number, fiber: V, sugar: V, sodium: V, satFat: V, cholesterol: V, potassium: V, calcium: V, iron: V, vitC: V];

export function food(name: string, serving: number, servingLabel: string, aliases: string, v: Values): Food {
  const [kcal, protein, carbs, fat, fiber, sugar, sodium, satFat, cholesterol, potassium, calcium, iron, vitC] = v;
  const micros: Micros = {};
  for (const [k, x] of Object.entries({ satFat, cholesterol, potassium, calcium, iron, vitC })) if (x != null) micros[k as keyof Micros] = x;
  return { name, serving, servingLabel, aliases, kcal, protein, carbs, fat, fiber: fiber ?? undefined, sugar: sugar ?? undefined, sodium: sodium ?? undefined, micros };
}

export const INGREDIENTS: Food[] = [
  // Meat and seafood (weight without bones)
  food('Pork belly (liempo), raw', 500, '½ kilo', 'baboy liempo', [518, 9.34, 0, 53, 0, 0, 32, 19.3, 72, 185, 5, 0.52, 0.3]),
  food('Pork shoulder (kasim), raw', 500, '½ kilo', 'baboy kasim pigue adobo cut', [236, 17.2, 0, 18, 0, 0, 65, 6.24, 71, 302, 15, 1.05, 0.7]),
  food('Pork loin (lomo), raw', 500, '½ kilo', 'baboy lomo pork chop', [198, 19.7, 0, 12.6, 0, 0, 50, 4.36, 63, 356, 18, 0.79, 0.6]),
  food('Pork ribs, raw', 500, '½ kilo', 'baboy buto buto spareribs sinigang cut', [277, 15.5, 0, 23.4, 0, 0, 81, 7.53, 80, 242, 15, 0.91, 0]),
  food('Pork feet (pata), raw', 500, '½ kilo', 'baboy pata paa', [212, 23.2, 0, 12.6, 0, 0, 132, 3.57, 88, 63, 70, 0.58, 0]),
  food('Ground pork, raw', 250, '¼ kilo', 'baboy giniling', [263, 16.9, 0, 21.2, 0, null, 56, 7.87, 72, 287, 14, 0.88, 0.7]),
  food('Pork liver, raw', 100, '100 g', 'baboy atay', [134, 21.4, 2.47, 3.65, 0, null, 87, 1.17, 301, 273, 9, 23.3, 25.3]),
  food('Chicken thigh with skin, raw', 500, '½ kilo', 'manok hita', [221, 16.5, 0.25, 16.6, 0, 0, 81, 4.5, 98, 204, 7, 0.68, 0]),
  food('Chicken breast, skinless, raw', 500, '½ kilo', 'manok dibdib pitso', [120, 22.5, 0, 2.6, 0, 0, 45, 0.56, 73, 334, 5, 0.37, 0]),
  food('Whole chicken with skin, raw', 1000, '1 kilo', 'manok buo', [215, 18.6, 0, 15.1, 0, 0, 70, 4.3, 75, 189, 11, 0.9, 1.6]),
  food('Ground chicken, raw', 250, '¼ kilo', 'manok giniling', [143, 17.4, 0.04, 8.1, 0, 0, 60, 2.3, 86, 522, 6, 0.82, 0]),
  food('Chicken liver, raw', 100, '100 g', 'manok atay', [119, 16.9, 0.73, 4.8, 0, 0, 71, 1.6, 345, 230, 8, 9, 17.9]),
  food('Beef brisket, raw', 500, '½ kilo', 'baka punta y pecho stew beef', [253, 18.4, 0.56, 19.1, 0, 0, 69, 7.5, 68, 282, 6, 1.7, 0]),
  food('Ground beef 80% lean, raw', 250, '¼ kilo', 'baka giniling', [254, 17.2, 0, 20, 0, 0, 66, 7.6, 71, 270, 18, 1.94, 0]),
  food('Milkfish (bangus), raw', 300, '1 medium, no bones', 'isda bangus', [148, 20.5, 0, 6.73, 0, null, 72, 1.66, 52, 292, 51, 0.32, 0]),
  food('Tilapia, raw', 200, '2 fillets', 'isda tilapia', [96, 20.1, 0, 1.7, 0, 0, 52, 0.585, 50, 302, 10, 0.56, 0]),
  food('Mackerel, raw', 250, '¼ kilo', 'isda tanigue tangigue', [139, 19.3, 0, 6.3, 0, 0, 59, 1.83, 76, 446, 11, 0.44, 1.6]),
  food('Tuna, fresh, raw', 250, '¼ kilo', 'isda tuna tambakol panga', [109, 24.4, 0, 0.49, 0, 0, 45, 0.172, 39, 441, 4, 0.77, 0]),
  food('Shrimp, raw', 250, '¼ kilo, peeled', 'hipon pasayan', [85, 20.1, 0, 0.51, null, null, 119, 0.101, 161, 264, 64, 0.52, null]),
  food('Squid, raw', 250, '¼ kilo', 'pusit nukos', [92, 15.6, 3.08, 1.38, 0, 0, 44, 0.358, 233, 246, 32, 0.68, 4.7]),
  food('Mussels, raw', 200, '200 g, no shells', 'tahong', [86, 11.9, 3.69, 2.24, 0, 0, 286, 0.425, 28, 320, 26, 3.95, 8]),
  food('Crab, raw', 150, '150 g, no shell', 'alimango alimasag kasag', [87, 18.1, 0.04, 1.08, 0, null, 293, 0.222, 78, 329, 89, 0.74, 3]),
  food('Goat meat, raw', 500, '½ kilo', 'kambing kanding', [109, 20.6, 0, 2.31, 0, null, 81.1, 0.709, 56.4, 384, 14.1, 2.82, 0]),
  food('Chicken gizzard, raw', 250, '¼ kilo', 'balunbalunan manok batikolon', [93.8, 17.7, 0, 2.06, 0, 0, 69, 0.529, 240, 237, 10.6, 2.49, 3.72]),
  food('Beef liver, raw', 100, '100 g', 'baka atay', [135, 20.4, 3.89, 3.63, 0, 0, 69, 1.23, 275, 313, 5.31, 4.9, 1.33]),
  food('Beef tripe, raw', 250, '¼ kilo', 'goto tuwalya baka libro', [84.7, 12.1, 0, 3.69, 0, 0, 95.2, 1.29, 123, 67, 70.5, 0.6, 0]),
  food('Quail egg', 45, '5 eggs', 'itlog pugo', [158, 13, 0.41, 11.1, 0, 0.4, 141, 3.56, 844, 132, 64, 3.65, 0]),
  food('Duck egg', 70, '1 egg', 'itlog pato itik', [185, 12.8, 1.45, 13.8, 0, 0.93, 146, 3.68, 884, 222, 64, 3.85, 0]),
  food('Egg yolk', 18, '1 large yolk', 'itlog pula', [322, 15.9, 3.59, 26.5, 0, 0.56, 48, 9.55, 1080, 109, 129, 2.73, 0]),
  food('Clams, raw', 200, '200 g, no shells', 'halaan tulya clam', [86, 14.7, 3.56, 0.96, 0, 0, 601, 0.19, 30.6, 45.9, 38.8, 1.62, 0]),
  // Sauces, oils and seasonings
  food('Cooking oil (vegetable)', 14, '1 tbsp', 'mantika oil', [884, 0, 0, 100, 0, 0, 0, 15.3, 0, 0, 0, 0.02, 0]),
  food('Palm oil', 14, '1 tbsp', 'mantika', [884, 0, 0, 100, 0, 0, 0, 49.3, 0, 0, 0, 0.01, 0]),
  food('Coconut oil', 14, '1 tbsp', 'mantika lana niyog', [892, 0, 0, 99.1, 0, 0, 0, 82.5, 0, 0, 1, 0.05, 0]),
  food('Lard', 13, '1 tbsp', 'mantika ng baboy', [902, 0, 0, 100, 0, 0, 0, 39.2, 95, 0, 0, 0, 0]),
  food('Soy sauce', 16, '1 tbsp', 'toyo', [53, 8.14, 4.93, 0.57, 0.8, 0.4, 5490, 0.073, 0, 435, 33, 1.45, 0]),
  food('Soy sauce, less sodium', 16, '1 tbsp', 'toyo', [57, 9.05, 5.59, 0.3, 0.7, 0.5, 3600, 0.035, 0, 352, 30, 1.35, 0]),
  food('Vinegar, white', 15, '1 tbsp', 'suka', [18, 0, 0.04, 0, 0, 0.04, 2, 0, 0, 2, 6, 0.03, 0]),
  food('Fish sauce (patis)', 18, '1 tbsp', 'patis', [35, 5.06, 3.64, 0.01, 0, 3.64, 7850, 0.003, 0, 288, 43, 0.78, 0.5]),
  food('Oyster sauce', 18, '1 tbsp', 'oyster sauce', [51, 1.35, 10.9, 0.25, 0.3, 0, 2730, 0.043, 0, 54, 32, 0.18, 0.1]),
  food('Tomato sauce, plain', 250, '1 pouch (250 g)', 'tomato sauce kamatis', [24, 1.2, 5.31, 0.3, 1.5, 3.56, 11, 0.041, 0, 297, 14, 0.96, 7]),
  food('Tomato paste', 70, '1 small pouch (70 g)', 'tomato paste kamatis', [82, 4.32, 18.9, 0.47, 4.1, 12.2, 59, 0.1, 0, 1010, 36, 2.98, 21.9]),
  food('Tomato ketchup', 17, '1 tbsp', 'ketchup catsup', [101, 1.04, 27.4, 0.1, 0.3, 21.3, 907, 0.014, 0, 281, 15, 0.35, 4.1]),
  food('Mayonnaise', 14, '1 tbsp', 'mayo', [717, 1.1, 2.7, 79.4, 0, null, 30, 11.8, 59, 34, 18, 0.5, 0]),
  food('Margarine', 14, '1 tbsp', 'margarina star dari creme', [719, 0.9, 0.9, 80.5, 0, 0, 943, 16.7, 0, 42, 30, 0, 0.2]),
  food('Liver spread', 85, '1 small can', 'reno liver spread liverwurst', [328, 14.1, 2.22, 28.5, 0, null, 861, 10.6, 156, 172, 27.8, 6.39, 0]),
  food('Salt', 6, '1 tsp', 'asin', [0, 0, 0, 0, 0, 0, 38750, 0, 0, 0, 17, 0.33, 0]),
  food('White sugar', 12.5, '1 tbsp', 'asukal', [387, 0, 100, 0, 0, 99.8, 1, 0, 0, 2, 1, 0.05, 0]),
  food('Brown sugar', 13, '1 tbsp', 'asukal pula segunda', [380, 0.12, 98.1, 0, 0, 97, 28, 0, 0, 133, 83, 0.71, 0]),
  // Milk, starches and dry goods
  food('Coconut milk, canned', 226, '1 cup', 'gata niyog kakang gata', [197, 2.02, 2.81, 21.3, null, null, 13, 18.9, 0, 220, 18, 3.3, 1]),
  food('Coconut meat, grated', 80, '1 cup', 'niyog lubi kinudkod grated coconut', [354, 3.33, 15.2, 33.5, 9, 6.23, 20, 29.7, 0, 356, 14, 2.43, 3.3]),
  food('Whipping cream', 120, '½ cup', 'cream krema', [340, 2.84, 2.84, 36.1, 0, 2.92, 26.7, 23, 113, 95, 65.8, 0.1, 0.583]),
  food('Powdered milk, whole', 32, '¼ cup', 'gatas pulbos bear brand', [496, 26.3, 38.4, 26.7, 0, 38.4, 371, 16.7, 96.9, 1330, 912, 0.469, 8.59]),
  food('Evaporated milk', 252, '1 cup', 'gatas ebap evap', [134, 6.81, 10, 7.56, 0, 10, 106, 4.59, 29, 303, 261, 0.19, 1.9]),
  food('Condensed milk', 19, '1 tbsp', 'gatas kondensada', [321, 7.91, 54.4, 8.7, 0, 54.4, 127, 5.49, 34, 371, 284, 0.19, 2.6]),
  food('Flour, all-purpose', 125, '1 cup', 'harina arina', [364, 10.3, 76.3, 0.98, 2.7, 0.27, 2, 0.155, 0, 107, 15, 4.64, 0]),
  food('Cornstarch', 8, '1 tbsp', 'gawgaw', [381, 0.26, 91.3, 0.05, 0.9, 0, 9, 0.009, 0, 3, 2, 0.47, 0]),
  food('White rice, uncooked', 185, '1 cup', 'bigas bugas rice', [365, 7.13, 80, 0.66, 1.3, 0.12, 5, 0.18, 0, 115, 28, 0.8, 0]),
  food('Sticky rice (malagkit), uncooked', 185, '1 cup', 'malagkit pilit glutinous rice bigas', [370, 6.81, 81.7, 0.55, 2.8, null, 7, 0.111, 0, 77, 11, 1.6, 0]),
  food('Rice flour', 158, '1 cup', 'harina bigas galapong glutinous rice flour', [366, 5.95, 80.1, 1.42, 2.4, 0.12, 0, 0.386, 0, 76, 10, 0.35, 0]),
  food('Rice noodles (bihon), dry', 100, '100 g', 'bihon noodles pancit', [364, 5.95, 80.2, 0.56, 1.6, 0.12, 182, 0.153, 0, 30, 18, 0.7, 0]),
  food('Misua, dry', 100, '100 g', 'miswa misua wheat noodles', [356, 11.4, 74.1, 0.81, 4.3, null, 1840, 0.115, 0, 164, 23, 1.32, 0]),
  food('Pasta, dry', 100, '100 g', 'spaghetti macaroni pasta', [371, 13, 74.7, 1.51, 3.2, 2.67, 6, 0.277, 0, 223, 21, 1.3, 0]),
  food('Bread crumbs, dry', 27, '¼ cup', 'breadcrumbs', [395, 13.3, 72, 5.3, 4.52, 6.21, 734, 1.2, 0, 198, 183, 4.83, 0]),
  food('Tapioca pearls (sago), dry', 50, '⅓ cup', 'sago tapioca pearls', [358, 0.191, 88.7, 0.0197, 0.901, 3.35, 1.32, 0.00526, 0, 11.2, 19.7, 1.58, 0]),
  food('Chickpeas (garbanzos), cooked', 82, '½ cup', 'garbanzos chickpeas', [164, 8.86, 27.4, 2.59, 7.6, 4.8, 7, 0.269, 0, 291, 49, 2.89, 1.3]),
  food('Peanuts, raw', 50, '⅓ cup', 'mani', [568, 25.8, 16.1, 49.2, 8.5, 4.73, 17.6, 6.28, 0, 705, 91.7, 4.59, 0]),
  food('Raisins', 40, '¼ cup', 'pasas', [299, 3.3, 79.3, 0.25, 4.5, 65.2, 26.1, 0.094, 0, 744, 61.8, 1.79, 2.3]),
  food('Mung beans (monggo), dry', 207, '1 cup', 'munggo monggo balatong', [347, 23.9, 62.6, 1.15, 16.3, 6.6, 15, 0.348, 0, 1250, 132, 6.74, 4.8]),
  food('Glass noodles (sotanghon), dry', 100, '100 g', 'sotanghon vermicelli', [351, 0.16, 86.1, 0.06, 0.5, 0, 10, 0.017, 0, 10, 25, 2.17, 0]),
  food('Egg noodles, dry', 100, '100 g', 'miki mami pancit canton noodles', [384, 14.2, 71.3, 4.44, 3.3, 1.88, 21, 1.18, 84, 244, 35, 1.9, 0]),
  food('Cocoa powder, unsweetened', 10, '2 tbsp', 'cocoa kakaw tablea', [228, 19.6, 57.9, 13.7, 37, 1.74, 20.9, 8.07, 0, 1524, 128, 13.9, 0]),
  // Vegetables and aromatics
  food('Garlic, raw', 9, '3 cloves', 'bawang ahos', [149, 6.36, 33.1, 0.5, 2.1, 1, 17, 0.089, 0, 401, 181, 1.7, 31.2]),
  food('Onion, raw', 110, '1 medium', 'sibuyas', [40, 1.1, 9.34, 0.1, 1.7, 4.24, 4, 0.042, 0, 146, 23, 0.21, 7.4]),
  food('Spring onion, raw', 15, '1 stalk', 'sibuyas dahon scallion', [32, 1.83, 7.34, 0.19, 2.6, 2.33, 16, 0.032, 0, 276, 72, 1.48, 18.8]),
  food('Ginger, raw', 20, '1 thumb', 'luya', [80, 1.82, 17.8, 0.75, 2, 1.7, 13, 0.203, 0, 415, 16, 0.6, 5]),
  food('Tomato, raw', 123, '1 medium', 'kamatis', [18, 0.88, 3.89, 0.2, 1.2, 2.63, 5, 0.028, 0, 237, 10, 0.27, 13.7]),
  food('Potato, raw', 170, '1 medium', 'patatas', [77, 2.05, 17.5, 0.09, 2.1, 0.82, 6, 0.025, 0, 425, 12, 0.81, 19.7]),
  food('Sweet potato, raw', 130, '1 medium', 'kamote', [86, 1.57, 20.1, 0.05, 3, 4.18, 55, 0.018, 0, 337, 30, 0.61, 2.4]),
  food('Taro (gabi), raw', 100, '2 small', 'gabi', [112, 1.5, 26.5, 0.2, 4.1, 0.4, 11, 0.041, 0, 591, 43, 0.55, 4.5]),
  food('Taro leaves, raw', 100, '1 bundle', 'dahon gabi laing', [42.9, 4.96, 6.71, 0.739, 3.71, 3, 3.57, 0.15, 0, 646, 107, 2.25, 52.1]),
  food('Cassava, raw', 200, '1 medium', 'kamoteng kahoy balanghoy', [160, 1.36, 38.1, 0.28, 1.8, 1.7, 14, 0.074, 0, 271, 16, 0.27, 20.6]),
  food('Purple yam (ube), raw', 200, '1 medium', 'ube ubi yam', [118, 1.53, 27.9, 0.17, 4.1, 0.5, 9, 0.037, 0, 816, 17, 0.54, 17.1]),
  food('Saba banana, raw', 90, '1 piece', 'saba saging', [122, 1.3, 31.9, 0.35, 1.7, 17.5, 4.07, 0, 0, 487, 2.96, 0.552, 18.4]),
  food('Sweet corn, raw', 100, '1 small ear, kernels', 'mais corn', [86.2, 3.27, 18.7, 1.35, 2, 6.26, 15.2, 0.325, 0, 270, 2.07, 0.517, 6.83]),
  food('Carrot, raw', 61, '1 medium', 'karot carrots', [41, 0.93, 9.58, 0.24, 2.8, 4.74, 69, 0.032, 0, 320, 33, 0.3, 5.9]),
  food('Cabbage, raw', 250, '¼ head', 'repolyo', [25, 1.28, 5.8, 0.1, 2.5, 3.2, 18, 0.034, 0, 170, 40, 0.47, 36.6]),
  food('Pechay, raw', 150, '1 bundle', 'petsay bok choy pak choi', [13, 1.5, 2.18, 0.2, 1, 1.18, 65, 0.027, 0, 252, 105, 0.8, 45]),
  food('Green bell pepper, raw', 119, '1 medium', 'siling pula atsal capsicum', [20, 0.86, 4.64, 0.17, 1.7, 2.4, 3, 0.058, 0, 175, 10, 0.34, 80.4]),
  food('Green chili, raw', 15, '1 piece', 'siling haba sigang sili', [40, 2, 9.46, 0.2, 1.5, 5.1, 7, 0.021, 0, 340, 18, 1.2, 242]),
  food('Red chili, raw', 3, '2 small', 'siling labuyo sili', [40, 1.87, 8.81, 0.44, 1.5, 5.3, 9, 0.042, 0, 322, 14, 1.03, 144]),
  food('Cucumber, raw', 200, '1 medium', 'pipino', [15, 0.65, 3.63, 0.11, 0.5, 1.67, 1.9, 0.04, 0, 146, 15.4, 0.29, 2.9]),
  food('Eggplant, raw', 150, '1 long', 'talong', [25, 0.98, 5.88, 0.18, 3, 3.53, 2, 0.034, 0, 229, 9, 0.23, 2.2]),
  food('String beans (sitaw), raw', 100, '1 small bundle', 'sitaw batong yardlong', [47, 2.8, 8.35, 0.4, null, null, 4, 0.105, 0, 240, 50, 0.47, 18.8]),
  food('Green beans, raw', 100, '1 cup', 'baguio beans habichuelas', [31, 1.83, 6.97, 0.22, 2.7, 3.26, 6, 0.05, 0, 211, 37, 1.03, 12.2]),
  food('Bitter melon (ampalaya), raw', 150, '1 medium', 'ampalaya paliya', [17, 1, 3.7, 0.17, 2.8, null, 5, null, 0, 296, 19, 0.43, 84]),
  food('Okra, raw', 60, '5 pieces', 'okra', [33, 1.93, 7.45, 0.19, 3.2, 1.48, 7, 0.026, 0, 299, 82, 0.62, 23]),
  food('Chayote (sayote), raw', 200, '1 medium', 'sayote', [19, 0.82, 4.51, 0.13, 1.7, 1.66, 2, 0.028, 0, 125, 17, 0.34, 7.7]),
  food('Bamboo shoots, raw', 150, '1 cup', 'labong tambo', [27, 2.6, 5.2, 0.3, 2.2, 3, 4, 0.069, 0, 533, 13, 0.5, 4]),
  food('Oyster mushrooms, raw', 100, '1 cup', 'kabute uhong mushroom', [33, 3.31, 6.09, 0.41, 2.3, 1.11, 18, 0.062, 0, 420, 3, 1.33, 0]),
  food('Bottle gourd (upo), raw', 200, '½ medium', 'upo', [14, 0.62, 3.39, 0.02, 0.5, null, 2, 0.002, 0, 150, 26, 0.2, 10.1]),
  food('Sponge gourd (patola), raw', 150, '1 medium', 'patola', [20, 1.2, 4.35, 0.2, 1.1, 2.02, 3, 0.016, 0, 139, 20, 0.36, 12]),
  food('Squash (kalabasa), raw', 250, '1 slice', 'kalabasa pumpkin', [34, 0.95, 8.59, 0.13, 1.5, 2.2, 4, 0.027, 0, 350, 28, 0.58, 12.3]),
  food('Moringa leaves (malunggay), raw', 20, '1 cup', 'malunggay kamunggay', [64, 9.4, 8.28, 1.4, 2, null, 9, null, 0, 337, 185, 4, 51.7]),
  food('Sweet potato leaves, raw', 50, '1 bundle', 'talbos kamote', [42, 2.49, 8.82, 0.51, 5.3, null, 6, 0.111, 0, 508, 78, 0.97, 11]),
  food('White radish (labanos), raw', 200, '1 medium', 'labanos daikon', [18, 0.6, 4.1, 0.1, 1.6, 2.5, 21, 0.03, 0, 227, 27, 0.4, 22]),
  food('Bean sprouts (togue), raw', 100, '1 cup', 'togue toge', [30, 3.04, 5.94, 0.18, 1.8, 4.13, 6, 0.046, 0, 149, 13, 0.91, 13.2]),
  food('Celery, raw', 40, '1 stalk', 'kintsay celery', [14, 0.69, 2.97, 0.17, 1.6, 1.34, 80, 0.042, 0, 260, 40, 0.2, 3.1]),
  food('Lime, raw', 20, 'juice of 2 calamansi', 'calamansi kalamansi dayap lemonsito', [30, 0.7, 10.5, 0.2, 2.8, 1.69, 2, 0.022, 0, 102, 33, 0.6, 29.1]),
];
