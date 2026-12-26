// Which foods "What fits my macros?" can suggest, and what goes with what. Only foods listed here
// are suggested: sauces, drinks and cooking fats never are. Names must match the food list
// (tests/fits.test.mts checks them).

/** What a suggestion is mostly made of, so the list isn't five kinds of chicken. */
export type Group = 'chicken' | 'pork' | 'beef' | 'fish' | 'seafood' | 'vegetable' | 'egg' | 'dairy' | 'noodles' | 'silog' | 'fast food' | 'oats' | 'bread' | 'fruit' | 'nuts' | 'merienda' | 'street food';
type Named = Partial<Record<Group, string[]>>;

/** Ulam: eaten with rice at lunch or dinner. */
export const MAINS: Named = {
  chicken: ['Chicken breast, cooked', 'Chicken thigh, cooked, skinless', 'Chicken adobo', 'Chicken tinola', 'Chicken inasal (leg quarter)', 'Chicken afritada', 'Chicken curry, Filipino style', 'Ginataang manok', 'Lechon manok (roast chicken)', 'Chicken sisig', 'Fried chicken, breaded (fast-food style)', 'Chicken adobo sa gata', 'Chicken pastel', 'Pininyahang manok', 'Sinampalukang manok', 'Chicken binakol', 'Chicken piaparan', 'Chicken barbecue, Filipino style', 'Pritong manok (home fried chicken)', 'Adobong atay at balunbalunan'],
  pork: ['Pork tenderloin, cooked', 'Pork adobo', 'Pork sinigang (with vegetables)', 'Pork menudo', 'Lechon kawali (fried pork belly)', 'Crispy pata', 'Pork sisig', 'Dinuguan', 'Bicol express', 'Pork igado', 'Pork humba', 'Pork binagoongan', 'Pork pochero', 'Lechon paksiw', 'Lechon (roast pig)', 'Pork barbecue (stick)', 'Grilled liempo', 'Fried pork chop', 'Nilagang baboy', 'Pork giniling (picadillo)', 'Tortang giniling', 'Pork embutido', "Tokwa't baboy", 'Lumpiang shanghai, fried', 'Pork steak (bistek na baboy)', 'Bagnet', 'Pork hamonado', 'Bola-bola (fried meatballs)', 'Pork kilawin', 'Dinakdakan', 'Sinuglaw'],
  beef: ['Ground beef 90% lean, cooked', 'Beef kaldereta', 'Kare-kare', 'Bistek tagalog', 'Nilagang baka', 'Bulalo', 'Beef mechado', 'Beef pares (ulam only)', 'Balbacua', 'Kalderetang kambing', 'Papaitan', 'Callos', 'Beef morcon', 'Beef salpicao', 'Beef sinigang', 'Beef rendang', 'Beef with broccoli', 'Ampalaya con carne'],
  fish: ['Salmon, cooked', 'Tuna, canned in water', 'Tilapia, cooked', 'Tilapia, fried', 'Galunggong, fried', 'Bangus, fried (daing na bangus)', 'Sinigang na bangus', 'Tinolang isda (tinowa)', 'Paksiw na bangus', 'Ginataang tilapia', 'Fish escabeche (sweet and sour)', 'Grilled bangus (inihaw)', 'Grilled tuna (inihaw)', 'Kinilaw na isda', 'Tuna sisig', 'Ginisang sardinas', 'Sarciadong isda', 'Rellenong bangus', 'Sinaing na tulingan', 'Breaded fish fillet, fried'],
  seafood: ['Shrimp, cooked', 'Sinigang na hipon', 'Garlic butter shrimp', 'Calamares', 'Adobong pusit', 'Halabos na hipon', 'Ginataang hipon', 'Camaron rebosado', 'Steamed crab (alimango)', 'Ginataang alimasag', 'Tinolang tahong', 'Halaan soup', 'Grilled squid (inihaw na pusit)'],
  vegetable: ['Ginisang monggo', 'Pinakbet', 'Laing', 'Chopsuey', 'Ginisang ampalaya with egg', 'Ginataang kalabasa at sitaw', 'Adobong sitaw', 'Tortang talong', 'Fried tokwa', 'Tofu, firm', 'Tokwa sisig', 'Gising-gising', 'Dinengdeng (inabraw)', 'Poqui-poqui', 'Ginisang togue'],
};

/** Gulay that can go beside an ulam. */
export const VEGETABLES = ['Utan Bisaya (law-uy)', 'Ensaladang talong', 'Pinakbet', 'Chopsuey', 'Adobong kangkong', 'Ginisang repolyo', 'Ginisang ampalaya with egg', 'Broccoli, cooked', 'Ginisang sayote', 'Ginisang upo', 'Ginisang togue', 'Ginisang pechay', 'Ginisang Baguio beans', 'Ensaladang pipino', 'Ensaladang ampalaya', 'Ensaladang talbos ng kamote', 'Okra, boiled'];

/** Ulam that already comes with vegetables, so no gulay is added. */
export const HAS_VEGETABLES = ['Chicken tinola', 'Pork sinigang (with vegetables)', 'Pork pochero', 'Nilagang baboy', 'Kare-kare', 'Nilagang baka', 'Bulalo', 'Sinigang na bangus', 'Sinigang na hipon', 'Tinolang isda (tinowa)', 'Sinampalukang manok', 'Beef sinigang', 'Beef with broccoli', 'Ampalaya con carne', 'Ginataang alimasag'];

/** A whole meal on its own. */
export const PLATES: Named = {
  noodles: ['Pancit canton', 'Pancit bihon', 'Pancit palabok', 'Beef mami', 'Pancit lomi', 'La Paz batchoy', 'Misua with patola', 'Chicken sopas', 'Chicken sotanghon soup', 'Carbonara, Filipino style', 'Sweet spaghetti, Filipino style', 'Yang chow fried rice (chao fan)', 'Pancit malabon', 'Pancit habhab', 'Pancit bam-i', 'Sotanghon guisado', 'Pancit batil patung', 'Pancit molo', 'Almondigas (bola-bola with misua)', 'Pares mami', 'Chicken mami', 'Baked macaroni', 'Arroz valenciana', 'Pork adobo fried rice', 'Chicken pastil', 'Siomai rice'],
  'fast food': ["McDonald's Burger McDo", "McDonald's Cheeseburger", "McDonald's Double Cheeseburger", "McDonald's Quarter Pounder with Cheese", "McDonald's Big Mac", "McDonald's McChicken Sandwich", "McDonald's Crispy Chicken Sandwich", "McDonald's 1-pc Chicken McDo with Rice", "McDonald's 2-pc Chicken McDo with Rice", "McDonald's 1-pc Chicken McDo with McSpaghetti", "McDonald's Crispy Chicken Fillet with Rice"],
};

export const BREAKFAST_PLATES: Named = {
  silog: ['Tapsilog', 'Tocilog', 'Longsilog', 'Hotsilog', 'Bangsilog', 'Cornsilog', 'Spamsilog', 'Chicksilog', 'Porksilog', 'Adobosilog', 'Sisilog'],
  noodles: ['Arroz caldo', 'Chicken sopas', 'Goto', 'Chicken pastil'],
  bread: ['Egg sandwich', 'Tuna sandwich', 'Chicken sandwich (home-made)'],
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
  nuts: ['Almonds', 'Peanut butter', 'Adobong mani', 'Boiled peanuts (nilagang mani)', 'Cashew nuts, roasted and salted', 'Pili nuts'],
};
export const FRUITS = ['Banana', 'Apple', 'Orange', 'Mango, ripe', 'Papaya, ripe', 'Pineapple', 'Watermelon', 'Pomelo (suha)', 'Guava (bayabas)', 'Melon (cantaloupe)', 'Guyabano', 'Chico', 'Atis', 'Grapes'];
/** Plain, filling carbs: root crops, saba and corn. */
export const ROOTS = ['Kamote, boiled', 'Saba banana, boiled', 'Boiled corn (nilagang mais)'];
/** Snacks eaten on their own. */
export const SNACKS: Named = {
  fruit: [...FRUITS, 'Jackfruit (langka)', 'Avocado'],
  merienda: ['Taho', 'Siopao asado', 'Puto', 'Suman', 'Biko', 'Bibingka', 'Turon', 'Banana cue', 'Kamote, boiled', 'Saba banana, boiled', 'Champorado', 'Ginataang mais', 'Pandesal', 'Lumpiang sariwa', 'Empanada (chicken)', 'Halo-halo', 'Leche flan', 'Mais con yelo', 'Binatog', 'Buko pie', 'Cassava suman', 'Tupig', 'Ginanggang', 'Siopao bola-bola', 'Cheese bread', 'Ube cheese pandesal'],
  bread: ['Egg sandwich', 'Tuna sandwich', 'Chicken sandwich (home-made)'],
  'street food': ['Siomai, pork, steamed', 'Kwek-kwek', 'Fishball, fried', 'Pork barbecue (stick)', 'Isaw (grilled pork intestine)', 'Adidas (grilled chicken feet)', 'Balut', 'Okoy (shrimp fritter)', 'Lumpiang gulay (togue)', 'Beef shawarma', 'Ngohiong'],
};

/**
 * For when one macro is reached and others aren't: foods that are mostly the missing one.
 * Protein left: LEAN. Fat left: FATTY, alone or with something from CARBY. Carbs left: CARBY.
 */
export const LEAN: Named = {
  chicken: ['Chicken breast, cooked'],
  fish: ['Tuna, canned in water', 'Tilapia, cooked'],
  seafood: ['Shrimp, cooked'],
  egg: ['Egg white'],
  dairy: ['Greek yogurt, nonfat plain', 'Whey protein powder', 'Cottage cheese 2%'],
};
export const FATTY: Named = { nuts: ['Peanut butter', 'Almonds', 'Adobong mani', 'Boiled peanuts (nilagang mani)', 'Cashew nuts, roasted and salted', 'Pili nuts'], fruit: ['Avocado'], egg: ['Egg, whole', 'Salted egg'], dairy: ['Cheddar cheese'] };
export const CARBY: Named = { bread: ['Pandesal', 'Whole wheat bread'], merienda: ROOTS, fruit: FRUITS };

/** Raw fish and liver aren't suggested in pregnancy. */
export const NOT_WHEN_PREGNANT = ['Kinilaw na isda', 'Pork igado', 'Sinuglaw', 'Pork kilawin', 'Dinakdakan', 'Adobong atay at balunbalunan'];
