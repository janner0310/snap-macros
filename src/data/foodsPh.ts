// Filipino dishes, merienda, drinks and fast food for the offline food list.
//
// Sources:
// - McDonald's Philippines items: official values from mcdonalds.com.ph (Dec 2026),
//   per order. The site gives no weights, so the gram weights here are estimates;
//   calories and macros for one order match the official numbers exactly.
// - Everything else: typical home or carinderia recipes, estimated from standard
//   food composition data. Real dishes vary with the cook, the cut of meat and the
//   oil, so treat these as averages.
// - Brand names in `aliases` (e.g. "chickenjoy") only help search find a similar
//   generic item; those values are not the brand's own.
import type { Food } from './foods';

/** A food given per 100 g. */
const per100 = (
  name: string,
  serving: number,
  servingLabel: string,
  kcal: number,
  protein: number,
  carbs: number,
  fat: number,
  aliases = '',
): Food => ({ name, serving, servingLabel, kcal, protein, carbs, fat, aliases });

/** A food given per whole order or plate; stored per 100 g so one serving keeps the exact totals. */
const perOrder = (
  name: string,
  grams: number,
  servingLabel: string,
  kcal: number,
  protein: number,
  carbs: number,
  fat: number,
  aliases = '',
): Food => {
  const k = 100 / grams;
  const r = (x: number) => Math.round(x * k * 100) / 100;
  return { name, serving: grams, servingLabel, kcal: r(kcal), protein: r(protein), carbs: r(carbs), fat: r(fat), aliases };
};

export const FOODS_PH: Food[] = [
  // Rice and breakfast plates
  per100('Garlic fried rice (sinangag)', 170, '1 cup', 170, 3, 28, 5, 'sinangag garlic rice'),
  perOrder('Tapsilog', 320, '1 plate', 629, 36, 56, 28.5, 'tapa sinangag itlog silog'),
  perOrder('Tocilog', 320, '1 plate', 669, 28.4, 66, 32.5, 'tocino sinangag itlog silog'),
  perOrder('Longsilog', 320, '1 plate', 709, 25.4, 60, 40.5, 'longganisa sinangag itlog silog'),
  per100('Fried egg', 46, '1 egg', 196, 13.6, 0.8, 15, 'itlog pritong sunny side'),

  // Ulam (main dishes)
  per100('Chicken adobo', 150, '1 serving (2 pcs)', 190, 18, 2, 12, 'adobong manok'),
  per100('Pork adobo', 150, '1 serving', 290, 17, 2, 24, 'adobong baboy'),
  per100('Pork sinigang (with vegetables)', 350, '1 bowl', 70, 5, 3, 4, 'sinigang baboy soup'),
  per100('Chicken tinola', 350, '1 bowl', 60, 6.5, 2.5, 2.8, 'tinolang manok soup'),
  per100('Beef kaldereta', 200, '1 serving', 180, 13, 6, 12, 'caldereta kaldereta baka'),
  per100('Pork menudo', 200, '1 serving', 170, 11, 8, 10, 'menudo baboy'),
  per100('Kare-kare', 250, '1 serving', 200, 11, 6, 15, 'kare kare oxtail'),
  per100('Lechon kawali (fried pork belly)', 100, '100 g', 480, 20, 0.5, 44, 'lechon kawali liempo baboy'),
  per100('Crispy pata', 150, '1 serving', 450, 22, 1, 40, 'pata baboy'),
  per100('Pork sisig', 150, '1 serving', 300, 16, 4, 25, 'sisig baboy'),
  per100('Bistek tagalog', 150, '1 serving', 170, 20, 5, 8, 'beefsteak bistek baka'),
  per100('Chicken inasal (leg quarter)', 180, '1 paa', 200, 24, 3, 10, 'inasal paa manok grilled mang inasal'),
  per100('Pancit canton', 250, '1 plate', 170, 7, 22, 6, 'pansit canton noodles'),
  per100('Pancit bihon', 250, '1 plate', 140, 6, 22, 3.5, 'pansit bihon noodles'),
  per100('Pancit palabok', 250, '1 plate', 150, 6, 22, 4.5, 'palabok malabon noodles'),
  per100('Instant pancit canton, dry pack', 80, '1 pack', 470, 9, 60, 21, 'lucky me pancit canton instant noodles'),
  per100('Arroz caldo', 350, '1 bowl', 80, 4.5, 11, 2, 'arroz caldo lugaw chicken porridge'),
  per100('Lugaw, plain', 350, '1 bowl', 50, 1, 11, 0.1, 'lugaw rice porridge'),
  per100('Tortang talong', 150, '1 piece', 150, 6, 6, 11, 'eggplant omelette talong'),
  per100('Ginisang monggo', 250, '1 bowl', 110, 7, 13, 3.5, 'monggo mung beans'),
  per100('Pinakbet', 200, '1 serving', 80, 3.5, 7, 4.5, 'pakbet gulay vegetables'),
  per100('Laing', 150, '1 serving', 200, 4, 8, 17, 'laing gata taro leaves'),
  per100('Nilagang baka', 400, '1 bowl', 80, 7, 4, 4, 'nilaga baka beef soup'),
  per100('Bulalo', 400, '1 bowl', 100, 8, 3, 6.5, 'bulalo beef marrow soup'),
  per100('Dinuguan', 150, '1 serving', 180, 15, 3, 12, 'dinuguan baboy'),
  per100('Beef tapa', 100, '1 serving', 250, 25, 8, 13, 'tapa baka'),
  per100('Pork tocino', 100, '1 serving', 290, 17, 18, 17, 'tocino baboy'),
  per100('Longganisa', 100, '3 pieces', 330, 14, 12, 25, 'longganisa sausage'),
  per100('Bangus, fried (daing na bangus)', 120, '1/2 fish', 220, 22, 0, 14, 'bangus milkfish isda daing'),
  per100('Tilapia, fried', 150, '1 fish', 190, 24, 0, 10, 'tilapia isda pritong'),
  per100('Galunggong, fried', 120, '2 pieces', 210, 23, 0, 13, 'galunggong isda gg'),
  per100('Tuyo, fried', 30, '3 pieces', 330, 55, 0, 11, 'tuyo dried fish isda'),
  per100('Hotdog, Filipino red', 45, '1 piece', 260, 10, 9, 20, 'hotdog'),
  per100('Corned beef, sautéed', 100, '1 serving', 230, 18, 4, 16, 'corned beef ginisang'),
  per100('Luncheon meat, fried', 60, '2 slices', 315, 13, 3, 28, 'spam luncheon meat'),
  per100('Salted egg', 60, '1 egg', 190, 13, 2, 14.5, 'itlog na maalat'),
  per100('Balut', 65, '1 piece', 188, 14, 2, 14, 'balut itlog'),

  // Merienda and street food
  per100('Pandesal', 30, '1 piece', 290, 8.5, 54, 4.5, 'pandesal pan de sal tinapay bread'),
  per100('Ensaymada', 70, '1 piece', 400, 8, 50, 19, 'ensaymada'),
  per100('Puto', 40, '1 piece', 210, 4, 45, 1.5, 'puto rice cake'),
  per100('Bibingka', 120, '1 piece', 260, 5, 40, 9, 'bibingka rice cake'),
  per100('Turon', 80, '1 piece', 270, 2, 45, 10, 'turon banana lumpia saging'),
  per100('Banana cue', 150, '1 stick', 230, 1.2, 48, 5, 'banana cue saging'),
  per100('Kamote, boiled', 150, '1 medium', 76, 1.4, 17.7, 0.1, 'kamote sweet potato'),
  per100('Saba banana, boiled', 90, '1 piece', 116, 0.8, 31, 0.2, 'saba saging nilaga'),
  per100('Taho', 250, '1 cup', 95, 3, 18, 1.5, 'taho tofu'),
  per100('Halo-halo', 350, '1 glass', 160, 3, 30, 3.5, 'halo halo'),
  per100('Champorado', 250, '1 bowl', 130, 3, 26, 2, 'champorado chocolate rice porridge'),
  per100('Siopao asado', 140, '1 piece', 260, 9, 38, 8, 'siopao bun'),
  per100('Siomai, pork, steamed', 100, '4 pieces', 220, 12, 15, 12, 'siomai dumplings'),
  per100('Fishball, fried', 70, '10 pieces', 200, 8, 22, 9, 'fishball fish ball street food'),
  per100('Kwek-kwek', 100, '5 pieces', 250, 9, 20, 15, 'kwek kwek quail egg street food'),
  per100('Chicharon (pork rinds)', 30, '1 small pack', 544, 61, 0, 31, 'chicharon chicharron'),
  per100('Lumpiang shanghai, fried', 100, '5 pieces', 300, 11, 20, 20, 'lumpia shanghai spring roll'),
  per100('Lumpiang sariwa', 180, '1 roll', 140, 4, 20, 5, 'lumpia sariwa fresh spring roll'),

  // Drinks
  per100('Milo with milk', 240, '1 glass', 80, 3.3, 12, 2.5, 'milo chocolate drink'),
  per100('3-in-1 coffee, prepared', 200, '1 sachet', 45, 0.4, 7.5, 1.5, '3in1 kape coffee nescafe great taste'),
  per100('Buko juice (coconut water)', 240, '1 glass', 19, 0.7, 3.7, 0.2, 'buko coconut water'),
  per100('Calamansi juice, sweetened', 240, '1 glass', 45, 0.1, 11.5, 0, 'calamansi kalamansi juice'),
  per100("Sago't gulaman", 300, '1 glass', 60, 0, 15, 0, 'sago gulaman'),

  // Fast food, generic (search finds these for brand names too)
  per100('Fried chicken, breaded (fast-food style)', 120, '1 piece', 260, 20, 9, 16, 'chickenjoy fried chicken manok'),
  per100('Sweet spaghetti, Filipino style', 250, '1 regular', 170, 6, 24, 5.5, 'jolly spaghetti mcspaghetti spaghetti'),
  per100('Burger steak with gravy (patty)', 120, '1 patty', 200, 12, 8, 13, 'burger steak'),
  per100('Fried fruit pie', 80, '1 pie', 300, 3, 40, 14, 'peach mango pie apple pie'),
  per100('French fries, fast-food', 90, '1 regular', 312, 3.4, 41, 15, 'fries jollibee fries'),
  per100('Pizza, regular crust', 100, '1 slice', 270, 11, 32, 11, 'pizza greenwich shakeys yellow cab'),

  // McDonald's Philippines (official values per order)
  perOrder("McDonald's Burger McDo", 105, '1 burger', 354, 13, 43, 14, 'mcdo mcdonalds burger'),
  perOrder("McDonald's Cheeseburger", 115, '1 burger', 324, 16, 37, 12, 'mcdo mcdonalds cheeseburger'),
  perOrder("McDonald's Double Cheeseburger", 165, '1 burger', 469, 27, 39, 22, 'mcdo mcdonalds'),
  perOrder("McDonald's Quarter Pounder with Cheese", 200, '1 burger', 521, 31, 41, 25, 'mcdo mcdonalds qpc'),
  perOrder("McDonald's Big Mac", 215, '1 burger', 752, 29, 59, 43, 'mcdo mcdonalds bigmac'),
  perOrder("McDonald's McChicken Sandwich", 145, '1 sandwich', 358, 16, 40, 16, 'mcdo mcdonalds mcchicken'),
  perOrder("McDonald's Crispy Chicken Sandwich", 160, '1 sandwich', 387, 16, 42, 16, 'mcdo mcdonalds mccrispy'),
  perOrder("McDonald's 1-pc Chicken McDo with Rice", 300, '1 meal', 504, 26, 59, 18, 'mcdo mcdonalds chicken mcdo rice'),
  perOrder("McDonald's 2-pc Chicken McDo with Rice", 430, '1 meal', 809, 47, 72, 36, 'mcdo mcdonalds chicken mcdo rice'),
  perOrder("McDonald's 1-pc Chicken McDo with McSpaghetti", 380, '1 meal', 679, 34, 73, 28, 'mcdo mcdonalds chicken mcdo spaghetti'),
  perOrder("McDonald's Crispy Chicken Fillet with Rice", 260, '1 meal', 363, 14, 57, 8, 'mcdo mcdonalds fillet rice'),
];
