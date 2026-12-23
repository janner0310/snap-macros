// Which foods "What fits my macros?" can suggest, and what goes with what. Only foods listed here
// are suggested: sauces, drinks and cooking fats never are. Names must match the food list
// (tests/fits.test.mts checks them).

/** What a suggestion is mostly made of, so the list isn't five kinds of chicken. */
export type Group = 'chicken' | 'pork' | 'beef' | 'fish' | 'seafood' | 'vegetable' | 'egg' | 'dairy' | 'noodles' | 'silog' | 'fast food' | 'oats' | 'bread' | 'fruit' | 'nuts' | 'merienda' | 'street food';
type Named = Partial<Record<Group, string[]>>;

/** Ulam: eaten with rice at lunch or dinner. */
export const MAINS: Named = {
  chicken: ['Chicken breast, cooked', 'Chicken thigh, cooked, skinless', 'Chicken adobo', 'Chicken tinola', 'Chicken inasal (leg quarter)', 'Chicken afritada', 'Chicken curry, Filipino style', 'Ginataang manok', 'Lechon manok (roast chicken)', 'Chicken sisig', 'Fried chicken, breaded (fast-food style)'],
  pork: ['Pork tenderloin, cooked', 'Pork adobo', 'Pork sinigang (with vegetables)', 'Pork menudo', 'Lechon kawali (fried pork belly)', 'Crispy pata', 'Pork sisig', 'Dinuguan', 'Bicol express', 'Pork igado', 'Pork humba', 'Pork binagoongan', 'Pork pochero', 'Lechon paksiw', 'Lechon (roast pig)', 'Pork barbecue (stick)', 'Grilled liempo', 'Fried pork chop', 'Nilagang baboy', 'Pork giniling (picadillo)', 'Tortang giniling', 'Pork embutido', "Tokwa't baboy", 'Lumpiang shanghai, fried'],
  beef: ['Ground beef 90% lean, cooked', 'Beef kaldereta', 'Kare-kare', 'Bistek tagalog', 'Nilagang baka', 'Bulalo', 'Beef mechado', 'Beef pares (ulam only)', 'Balbacua', 'Kalderetang kambing'],
  fish: ['Salmon, cooked', 'Tuna, canned in water', 'Tilapia, cooked', 'Tilapia, fried', 'Galunggong, fried', 'Bangus, fried (daing na bangus)', 'Sinigang na bangus', 'Tinolang isda (tinowa)', 'Paksiw na bangus', 'Ginataang tilapia', 'Fish escabeche (sweet and sour)', 'Grilled bangus (inihaw)', 'Grilled tuna (inihaw)', 'Kinilaw na isda', 'Tuna sisig', 'Ginisang sardinas'],
  seafood: ['Shrimp, cooked', 'Sinigang na hipon', 'Garlic butter shrimp', 'Calamares', 'Adobong pusit'],
  vegetable: ['Ginisang monggo', 'Pinakbet', 'Laing', 'Chopsuey', 'Ginisang ampalaya with egg', 'Ginataang kalabasa at sitaw', 'Adobong sitaw', 'Tortang talong', 'Fried tokwa', 'Tofu, firm'],
};

/** Gulay that can go beside an ulam. */
export const VEGETABLES = ['Utan Bisaya (law-uy)', 'Ensaladang talong', 'Pinakbet', 'Chopsuey', 'Adobong kangkong', 'Ginisang repolyo', 'Ginisang ampalaya with egg', 'Broccoli, cooked'];

/** Ulam that already comes with vegetables, so no gulay is added. */
export const HAS_VEGETABLES = ['Chicken tinola', 'Pork sinigang (with vegetables)', 'Pork pochero', 'Nilagang baboy', 'Kare-kare', 'Nilagang baka', 'Bulalo', 'Sinigang na bangus', 'Sinigang na hipon', 'Tinolang isda (tinowa)'];

/** A whole meal on its own. */
export const PLATES: Named = {
  noodles: ['Pancit canton', 'Pancit bihon', 'Pancit palabok', 'Beef mami', 'Pancit lomi', 'La Paz batchoy', 'Misua with patola', 'Chicken sopas', 'Chicken sotanghon soup', 'Carbonara, Filipino style', 'Sweet spaghetti, Filipino style', 'Yang chow fried rice (chao fan)'],
  'fast food': ["McDonald's Burger McDo", "McDonald's Cheeseburger", "McDonald's Double Cheeseburger", "McDonald's Quarter Pounder with Cheese", "McDonald's Big Mac", "McDonald's McChicken Sandwich", "McDonald's Crispy Chicken Sandwich", "McDonald's 1-pc Chicken McDo with Rice", "McDonald's 2-pc Chicken McDo with Rice", "McDonald's 1-pc Chicken McDo with McSpaghetti", "McDonald's Crispy Chicken Fillet with Rice"],
};

export const BREAKFAST_PLATES: Named = {
  silog: ['Tapsilog', 'Tocilog', 'Longsilog', 'Hotsilog', 'Bangsilog', 'Cornsilog', 'Spamsilog'],
  noodles: ['Arroz caldo', 'Chicken sopas'],
  merienda: ['Champorado', 'Taho'],
};
/** Breakfast ulam, eaten with rice (and maybe an egg). */
export const BREAKFAST_MAINS: Named = {
  beef: ['Beef tapa', 'Corned beef, sautéed'],
  pork: ['Pork tocino', 'Longganisa', 'Hotdog, Filipino red', 'Tortang giniling'],
  fish: ['Bangus, fried (daing na bangus)', 'Galunggong, fried', 'Tinapa (smoked fish)', 'Ginisang sardinas', 'Tuna, canned in water'],
  egg: ['Egg, whole', 'Fried egg'],
  vegetable: ['Tortang talong'],
};
/** What goes in bread. */
export const SANDWICH_MAINS: Named = { egg: ['Egg, whole', 'Fried egg'], fish: ['Tuna, canned in water'], beef: ['Corned beef, sautéed'], chicken: ['Chicken breast, cooked'], nuts: ['Peanut butter'] };

/** Snacks with protein, on their own or with a fruit or root crop. */
export const SNACK_MAINS: Named = {
  egg: ['Egg, whole'],
  dairy: ['Greek yogurt, nonfat plain', 'Cottage cheese 2%', 'Whey protein powder', 'Milk, whole', 'Milk, skim', 'Cheddar cheese'],
  fish: ['Tuna, canned in water'],
  nuts: ['Almonds', 'Peanut butter', 'Adobong mani'],
};
export const FRUITS = ['Banana', 'Apple', 'Orange', 'Mango, ripe', 'Papaya, ripe', 'Pineapple', 'Watermelon', 'Pomelo (suha)', 'Guava (bayabas)'];
export const ROOTS = ['Kamote, boiled', 'Saba banana, boiled'];
/** Snacks eaten on their own. */
export const SNACKS: Named = {
  fruit: [...FRUITS, 'Jackfruit (langka)', 'Avocado'],
  merienda: ['Taho', 'Siopao asado', 'Puto', 'Suman', 'Biko', 'Bibingka', 'Turon', 'Banana cue', 'Kamote, boiled', 'Saba banana, boiled', 'Champorado', 'Ginataang mais', 'Pandesal', 'Lumpiang sariwa', 'Empanada (chicken)', 'Halo-halo', 'Leche flan', 'Mais con yelo'],
  'street food': ['Siomai, pork, steamed', 'Kwek-kwek', 'Fishball, fried', 'Pork barbecue (stick)', 'Isaw (grilled pork intestine)', 'Adidas (grilled chicken feet)', 'Balut', 'Okoy (shrimp fritter)', 'Lumpiang gulay (togue)'],
};

/** Raw fish and liver aren't suggested in pregnancy. */
export const NOT_WHEN_PREGNANT = ['Kinilaw na isda', 'Pork igado'];
