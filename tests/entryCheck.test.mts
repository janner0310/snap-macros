// Sanity checks for food typed in by hand.
import { checkManual, kcalFromMacros, LIMITS } from '@/lib/entryCheck';

let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

// A normal food passes cleanly: 100 g chicken breast.
const chicken = checkManual({ grams: 100, kcal: 165, protein: 31, carbs: 0, fat: 3.6 });
ok(chicken.errors.length === 0 && chicken.warnings.length === 0, 'normal food is fine');

// Typos are blocked.
ok(checkManual({ kcal: 99999, protein: 10 }).errors.some((e) => e.startsWith('Calories looks too high')), 'huge kcal blocked');
ok(checkManual({ kcal: 300, protein: 600 }).errors.some((e) => e.startsWith('Protein looks too high')), 'huge protein blocked');
ok(checkManual({ grams: 9000, kcal: 100 }).errors.some((e) => e.startsWith('Grams')), 'huge grams blocked');
ok(checkManual({ kcal: 100, sodium: LIMITS.sodium + 1 }).errors.some((e) => e.includes('20,000 mg')), 'sodium limit in mg');
ok(checkManual({ grams: 50, kcal: 400, protein: 40, carbs: 30, fat: 10 }).errors.some((e) => e.includes('more than 50 g')), 'macros heavier than the food');
ok(checkManual({ kcal: 100, carbs: 10, sugar: 25 }).errors.includes('Sugar can’t be more than the carbs.'), 'sugar over carbs');
ok(checkManual({ kcal: 100, carbs: 10, fiber: 12 }).errors.includes('Fiber can’t be more than the carbs.'), 'fiber over carbs');
ok(checkManual({}).errors.includes('Add the calories or at least one macro.'), 'empty food blocked');
ok(checkManual({ kcal: 100, carbs: 0, sugar: 5 }).errors.length === 0, 'sugar alone with no carbs typed is allowed');

// Numbers that don't add up only warn (alcohol, rounding on labels).
const beer = checkManual({ kcal: 150, carbs: 13, protein: 1.6 });
ok(beer.errors.length === 0 && beer.warnings.length === 1 && beer.warnings[0].includes('about 58 kcal'), 'big gap warns');
ok(checkManual({ kcal: 120, protein: 10, carbs: 10, fat: 3 }).warnings.length === 0, 'small label rounding is fine (107 vs 120)');
ok(checkManual({ protein: 20, carbs: 30 }).warnings.length === 0, 'no kcal typed: no warning, worked out on save');
ok(kcalFromMacros(20, 30, 10) === 290, 'kcal from macros');

console.log(`${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
