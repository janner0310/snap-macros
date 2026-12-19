// Typical nutrition for dish types the on-device model can recognize. The model
// names about 2,000 specific dishes ("New York-style pizza", "Chicken karahi");
// these entries cover the common families by keyword so each guess gets a
// sensible starting estimate. Values are per 100 g, approximate USDA-style
// averages; `serving` is a typical portion in grams. The user adjusts before saving.

export type Dish = {
  /** Lowercase words or phrases matched against the model's label. A leading ~ marks a
   *  main-ingredient word (chicken, rice) used only when nothing more specific matches. */
  keys: string[];
  name: string;
  serving: number;
  servingLabel: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
};

export const DISHES: Dish[] = [
  // Fast food and sandwiches
  { keys: ['pizza', 'calzone'], name: 'Pizza', serving: 214, servingLabel: '2 slices', kcal: 266, protein: 11, carbs: 33, fat: 10 },
  { keys: ['burger', 'hamburger', 'cheeseburger', 'slider'], name: 'Burger', serving: 220, servingLabel: '1 burger', kcal: 254, protein: 13, carbs: 22, fat: 12 },
  { keys: ['hot dog', 'corn dog'], name: 'Hot dog', serving: 100, servingLabel: '1 hot dog', kcal: 290, protein: 10, carbs: 24, fat: 17 },
  { keys: ['sandwich', 'sub', 'hoagie', 'panini', 'banh mi', 'club'], name: 'Sandwich', serving: 220, servingLabel: '1 sandwich', kcal: 230, protein: 12, carbs: 25, fat: 9 },
  { keys: ['wrap', 'shawarma', 'gyro', 'kebab', 'doner', 'souvlaki'], name: 'Wrap / kebab', serving: 250, servingLabel: '1 wrap', kcal: 215, protein: 13, carbs: 20, fat: 9 },
  { keys: ['burrito'], name: 'Burrito', serving: 300, servingLabel: '1 burrito', kcal: 190, protein: 8, carbs: 24, fat: 7 },
  { keys: ['taco', 'tacos'], name: 'Tacos', serving: 170, servingLabel: '2 tacos', kcal: 220, protein: 10, carbs: 20, fat: 11 },
  { keys: ['quesadilla'], name: 'Quesadilla', serving: 180, servingLabel: '1 quesadilla', kcal: 290, protein: 13, carbs: 25, fat: 15 },
  { keys: ['nachos'], name: 'Nachos', serving: 200, servingLabel: '1 plate', kcal: 306, protein: 8, carbs: 32, fat: 17 },
  { keys: ['french fries', 'fries', 'chips', 'poutine'], name: 'Fries', serving: 117, servingLabel: '1 medium', kcal: 312, protein: 3.4, carbs: 41, fat: 15 },

  // Chicken, meat, fish
  { keys: ['fried chicken', 'nugget', 'chicken fingers', 'chicken nugget', 'chicken nuggets', 'chicken tenders', 'karaage', 'schnitzel', 'chicken wings', 'wings', 'tenders'], name: 'Fried chicken', serving: 170, servingLabel: '1 portion', kcal: 260, protein: 22, carbs: 10, fat: 15 },
  { keys: ['tandoori', 'grilled chicken', 'roast chicken', '~chicken'], name: 'Chicken dish', serving: 200, servingLabel: '1 portion', kcal: 190, protein: 25, carbs: 3, fat: 8 },
  { keys: ['curry', 'tikka masala', 'korma', 'vindaloo', 'karahi', 'rendang', 'masala'], name: 'Curry', serving: 250, servingLabel: '1 bowl', kcal: 150, protein: 11, carbs: 7, fat: 9 },
  { keys: ['steak', '~beef', 'brisket', 'roast beef', 'bulgogi'], name: 'Beef', serving: 180, servingLabel: '1 steak', kcal: 250, protein: 26, carbs: 0, fat: 16 },
  { keys: ['ribs', '~pork', 'char siu', 'tonkatsu', 'carnitas', 'lechon'], name: 'Pork', serving: 170, servingLabel: '1 portion', kcal: 270, protein: 24, carbs: 2, fat: 18 },
  { keys: ['~lamb', '~mutton'], name: 'Lamb', serving: 170, servingLabel: '1 portion', kcal: 280, protein: 25, carbs: 0, fat: 20 },
  { keys: ['sausage', 'bratwurst', 'chorizo', 'kielbasa'], name: 'Sausage', serving: 100, servingLabel: '2 sausages', kcal: 300, protein: 12, carbs: 3, fat: 27 },
  { keys: ['bacon'], name: 'Bacon', serving: 30, servingLabel: '3 slices', kcal: 540, protein: 37, carbs: 1.4, fat: 42 },
  { keys: ['meatball', 'meatballs', 'meatloaf'], name: 'Meatballs', serving: 150, servingLabel: '5 meatballs', kcal: 230, protein: 15, carbs: 8, fat: 15 },
  { keys: ['fish and chips', 'fish fry', 'fried fish', 'fish sticks'], name: 'Fried fish', serving: 200, servingLabel: '1 portion', kcal: 230, protein: 14, carbs: 17, fat: 12 },
  { keys: ['salmon'], name: 'Salmon', serving: 150, servingLabel: '1 fillet', kcal: 206, protein: 22, carbs: 0, fat: 12.4 },
  { keys: ['tuna'], name: 'Tuna', serving: 120, servingLabel: '1 portion', kcal: 130, protein: 28, carbs: 0, fat: 1.5 },
  { keys: ['~fish', 'cod', 'tilapia', 'snapper', 'ceviche'], name: 'Fish', serving: 150, servingLabel: '1 fillet', kcal: 130, protein: 24, carbs: 0, fat: 3 },
  { keys: ['shrimp', 'prawn', 'prawns', 'scampi'], name: 'Shrimp', serving: 120, servingLabel: '1 portion', kcal: 120, protein: 23, carbs: 1, fat: 2 },
  { keys: ['sushi', 'maki', 'nigiri', 'sashimi', 'onigiri', 'kimbap', 'gimbap'], name: 'Sushi', serving: 200, servingLabel: '8 pieces', kcal: 150, protein: 6, carbs: 28, fat: 1.5 },

  // Rice, noodles, pasta
  { keys: ['fried rice', 'nasi goreng', 'biryani', 'pilaf', 'jollof', 'paella', 'risotto'], name: 'Fried rice dish', serving: 300, servingLabel: '1 plate', kcal: 170, protein: 5, carbs: 25, fat: 5.5 },
  { keys: ['~rice', 'congee'], name: 'Rice dish', serving: 250, servingLabel: '1 bowl', kcal: 150, protein: 4, carbs: 30, fat: 1.5 },
  { keys: ['ramen', 'pho', 'udon', 'laksa', 'noodle soup'], name: 'Noodle soup', serving: 500, servingLabel: '1 bowl', kcal: 90, protein: 5, carbs: 11, fat: 3 },
  { keys: ['pad thai', 'chow mein', 'lo mein', 'yakisoba', 'noodles', 'noodle', 'mee goreng', 'pancit'], name: 'Stir-fried noodles', serving: 300, servingLabel: '1 plate', kcal: 180, protein: 7, carbs: 25, fat: 6 },
  { keys: ['lasagna', 'lasagne', 'baked ziti', 'moussaka'], name: 'Lasagna', serving: 250, servingLabel: '1 piece', kcal: 160, protein: 9, carbs: 14, fat: 7 },
  { keys: ['mac and cheese', 'macaroni'], name: 'Mac and cheese', serving: 200, servingLabel: '1 cup', kcal: 190, protein: 7, carbs: 20, fat: 9 },
  { keys: ['spaghetti', 'pasta', 'penne', 'fettuccine', 'carbonara', 'linguine', 'ravioli', 'tortellini', 'gnocchi', 'bolognese'], name: 'Pasta', serving: 300, servingLabel: '1 plate', kcal: 160, protein: 6, carbs: 25, fat: 4 },
  { keys: ['dumpling', 'dumplings', 'gyoza', 'jiaozi', 'momo', 'pierogi', 'dim sum', 'bao', 'baozi', 'siomai', 'shumai', 'wonton'], name: 'Dumplings', serving: 150, servingLabel: '6 dumplings', kcal: 210, protein: 9, carbs: 26, fat: 8 },
  { keys: ['spring roll', 'egg roll', 'lumpia', 'samosa', 'empanada'], name: 'Fried roll / pastry', serving: 100, servingLabel: '2 pieces', kcal: 260, protein: 6, carbs: 28, fat: 14 },

  // Eggs and breakfast
  { keys: ['omelette', 'omelet', 'frittata', 'scrambled eggs', 'eggs benedict', 'shakshuka', 'tortilla espanola'], name: 'Egg dish', serving: 150, servingLabel: '1 portion', kcal: 160, protein: 11, carbs: 2, fat: 12 },
  { keys: ['~egg', '~eggs'], name: 'Eggs', serving: 100, servingLabel: '2 eggs', kcal: 155, protein: 13, carbs: 1, fat: 11 },
  { keys: ['pancake', 'pancakes', 'crepe', 'crepes', 'hotcake'], name: 'Pancakes', serving: 150, servingLabel: '3 pancakes', kcal: 227, protein: 6, carbs: 28, fat: 10 },
  { keys: ['waffle', 'waffles'], name: 'Waffles', serving: 150, servingLabel: '2 waffles', kcal: 290, protein: 8, carbs: 33, fat: 14 },
  { keys: ['french toast'], name: 'French toast', serving: 130, servingLabel: '2 slices', kcal: 229, protein: 8, carbs: 25, fat: 11 },
  { keys: ['oatmeal', 'porridge', 'overnight oats'], name: 'Oatmeal', serving: 250, servingLabel: '1 bowl', kcal: 70, protein: 2.5, carbs: 12, fat: 1.5 },
  { keys: ['granola', 'cereal', 'muesli'], name: 'Cereal', serving: 60, servingLabel: '1 bowl (dry)', kcal: 400, protein: 9, carbs: 70, fat: 9 },
  { keys: ['yogurt', 'yoghurt', 'parfait', 'acai bowl'], name: 'Yogurt bowl', serving: 250, servingLabel: '1 bowl', kcal: 110, protein: 5, carbs: 16, fat: 3 },
  { keys: ['toast', 'bread', 'baguette', 'focaccia', 'naan', 'roti', 'chapati', 'pita', 'flatbread', 'paratha'], name: 'Bread', serving: 80, servingLabel: '2 slices', kcal: 270, protein: 9, carbs: 49, fat: 4 },
  { keys: ['bagel'], name: 'Bagel', serving: 105, servingLabel: '1 bagel', kcal: 257, protein: 10, carbs: 50, fat: 1.6 },
  { keys: ['croissant', 'danish', 'pastry'], name: 'Pastry', serving: 70, servingLabel: '1 pastry', kcal: 406, protein: 8, carbs: 46, fat: 21 },

  // Salads, soups, sides
  { keys: ['caesar salad'], name: 'Caesar salad', serving: 250, servingLabel: '1 bowl', kcal: 160, protein: 6, carbs: 7, fat: 12 },
  { keys: ['salad', 'slaw', 'coleslaw', 'som tam', 'tabbouleh', 'poke'], name: 'Salad', serving: 250, servingLabel: '1 bowl', kcal: 90, protein: 4, carbs: 8, fat: 5 },
  { keys: ['soup', 'stew', 'chili', 'chowder', 'bisque', 'goulash', 'broth', 'gumbo'], name: 'Soup / stew', serving: 350, servingLabel: '1 bowl', kcal: 80, protein: 5, carbs: 8, fat: 3 },
  { keys: ['mashed potato', 'mashed potatoes', '~potato', '~potatoes', 'hash brown', 'hash browns'], name: 'Potatoes', serving: 200, servingLabel: '1 cup', kcal: 110, protein: 2, carbs: 17, fat: 4 },
  { keys: ['tofu', 'mapo tofu'], name: 'Tofu dish', serving: 250, servingLabel: '1 bowl', kcal: 110, protein: 8, carbs: 4, fat: 7 },
  { keys: ['falafel'], name: 'Falafel', serving: 100, servingLabel: '4 pieces', kcal: 333, protein: 13, carbs: 32, fat: 18 },
  { keys: ['hummus', 'guacamole', 'dip'], name: 'Dip', serving: 60, servingLabel: '4 tbsp', kcal: 170, protein: 5, carbs: 12, fat: 12 },
  { keys: ['beans', 'dal', 'dhal', 'lentil', 'lentils', 'chana'], name: 'Beans / lentils', serving: 250, servingLabel: '1 bowl', kcal: 120, protein: 7, carbs: 18, fat: 2.5 },
  { keys: ['stir fry', 'stir-fry', 'vegetables', 'stir fried'], name: 'Stir-fry', serving: 300, servingLabel: '1 plate', kcal: 110, protein: 7, carbs: 8, fat: 6 },

  // Sweets and snacks
  { keys: ['ice cream', 'gelato', 'sundae', 'frozen yogurt', 'banana split'], name: 'Ice cream', serving: 130, servingLabel: '2 scoops', kcal: 207, protein: 3.5, carbs: 24, fat: 11 },
  { keys: ['cheesecake'], name: 'Cheesecake', serving: 125, servingLabel: '1 slice', kcal: 321, protein: 5.5, carbs: 25, fat: 22 },
  { keys: ['brownie', 'brownies', 'chocolate cake', 'fudge'], name: 'Brownie', serving: 60, servingLabel: '1 brownie', kcal: 466, protein: 6, carbs: 50, fat: 27 },
  { keys: ['cake', 'cupcake', 'tiramisu', 'torte', 'gateau', 'pound cake'], name: 'Cake', serving: 100, servingLabel: '1 slice', kcal: 350, protein: 5, carbs: 50, fat: 15 },
  { keys: ['pie', 'tart', 'cobbler', 'crumble', 'strudel'], name: 'Pie', serving: 125, servingLabel: '1 slice', kcal: 265, protein: 3, carbs: 37, fat: 12 },
  { keys: ['donut', 'doughnut', 'churro', 'churros', 'beignet'], name: 'Donut', serving: 75, servingLabel: '1 donut', kcal: 421, protein: 5, carbs: 49, fat: 23 },
  { keys: ['cookie', 'cookies', 'biscuit', 'macaron', 'shortbread'], name: 'Cookies', serving: 40, servingLabel: '2 cookies', kcal: 480, protein: 5, carbs: 65, fat: 23 },
  { keys: ['muffin', 'scone', 'banana bread'], name: 'Muffin', serving: 110, servingLabel: '1 muffin', kcal: 377, protein: 5, carbs: 52, fat: 17 },
  { keys: ['pudding', 'custard', 'flan', 'creme brulee', 'panna cotta', 'mousse'], name: 'Pudding', serving: 150, servingLabel: '1 cup', kcal: 150, protein: 3.5, carbs: 22, fat: 5 },
  { keys: ['chocolate', 'candy', 'truffle'], name: 'Chocolate', serving: 40, servingLabel: '1 bar', kcal: 546, protein: 5, carbs: 61, fat: 31 },
  { keys: ['popcorn'], name: 'Popcorn', serving: 30, servingLabel: '3 cups', kcal: 387, protein: 13, carbs: 78, fat: 4.5 },
  { keys: ['peanut butter'], name: 'Peanut butter', serving: 32, servingLabel: '2 tbsp', kcal: 588, protein: 25, carbs: 20, fat: 50 },
  { keys: ['fruit salad', 'fruit'], name: 'Fruit', serving: 200, servingLabel: '1 cup', kcal: 55, protein: 0.7, carbs: 14, fat: 0.2 },
  { keys: ['smoothie', 'milkshake', 'shake', 'lassi'], name: 'Smoothie / shake', serving: 350, servingLabel: '1 glass', kcal: 80, protein: 2.5, carbs: 14, fat: 1.5 },
];

const words = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;

/** Best dish family for a model label: the longest specific keyword found as whole
 *  words, or failing that the longest main-ingredient (~) keyword. */
export function matchDish(label: string): Dish | null {
  const w = words(label);
  let best: Dish | null = null;
  let bestScore = 0;
  for (const d of DISHES) {
    for (const k of d.keys) {
      const weak = k.startsWith('~');
      const kw = words(weak ? k.slice(1) : k);
      const score = kw.length + (weak ? 0 : 1000); // any specific match beats any ingredient match
      if (score > bestScore && w.includes(kw)) {
        best = d;
        bestScore = score;
      }
    }
  }
  return best;
}
