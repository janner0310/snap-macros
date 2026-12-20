// Training vs rest days, body measurements, progress photo cleaning, CSV export and the theme palettes.
import { cleanGym, cycle, dayGoals, dayTypeFor, defaultGymDays } from '@/lib/gym';
import { cleanMeasure, cleanPhotos, measureChange, measureFrom, measureIn, showDelta, showMeasure } from '@/lib/body';
import { cell, entriesCsv } from '@/lib/csv';
import { colors, setActiveTheme, SLOT_COLOR, themed, themeName } from '@/theme';
import { cleanThemeMode } from '@/lib/themeMode';

let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

// Gym schedule
ok(defaultGymDays(3).join() === '1,3,5' && defaultGymDays(0).length === 0 && defaultGymDays(9).length === 7, 'default schedules');
const g0 = cleanGym(null, 4);
ok(g0.days.join() === '1,2,4,5' && g0.boost === 0, 'falls back to profile gym days, no boost');
const g1 = cleanGym({ days: [5, 1, 1, 9, 'x', 3], boost: 0.1 });
ok(g1.days.join() === '1,3,5' && g1.boost === 0.1, 'days cleaned, sorted, deduped');
ok(cleanGym({ days: [], boost: 0.33 }).boost === 0 && cleanGym({ days: [] }).days.length === 0, 'bad boost reset; empty days kept');

// 2026-12-21 is a Monday, 2026-12-20 a Sunday
ok(dayTypeFor('2026-12-21', g1) === 'train' && dayTypeFor('2026-12-20', g1) === 'rest', 'type from weekday');
ok(dayTypeFor('2026-12-20', g1, 'train') === 'train' && dayTypeFor('2026-12-21', g1, 'rest') === 'rest', 'hand switch wins');

// Calorie cycling keeps the weekly total
const base = { kcal: 2500, protein: 180, carbs: 280, fat: 70 };
const c3 = cycle(g1);
ok(Math.abs(c3.up - 0.1) < 1e-9 && Math.abs(c3.down - 0.075) < 1e-9, 'three days: +10% / -7.5%');
const tr = dayGoals(base, g1, 'train');
const rs = dayGoals(base, g1, 'rest');
ok(tr.kcal === 2750 && rs.kcal === 2310, 'day calories rounded to 10');
ok(tr.protein === 180 && tr.fat === 70 && rs.protein === 180 && rs.fat === 70, 'protein and fat stay put');
ok(tr.carbs === 280 + Math.round(250 / 4) && rs.carbs === Math.round(280 - 190 / 4), 'carbs take the difference');
ok(Math.abs(3 * tr.kcal + 4 * rs.kcal - 7 * base.kcal) <= 40, 'week adds up to the plan');
const g6 = cleanGym({ days: [1, 2, 3, 4, 5, 6], boost: 0.15 });
const c6 = cycle(g6);
ok(c6.down === 0.15 && Math.abs(c6.up - 0.025) < 1e-9, 'many gym days: rest cut capped at 15%');
ok(cycle(cleanGym({ days: [0, 1, 2, 3, 4, 5, 6], boost: 0.1 })).up === 0 && dayGoals(base, cleanGym({ days: [1], boost: 0 }), 'train') === base, 'no cycling when every day or no boost');

// Measurements
const m = cleanMeasure({ waist: 81.26, arms: '35.5', chest: 400, bodyFat: 18.44, neck: 'abc', junk: 5 }, '2026-12-20');
ok(!!m && m.waist === 81.3 && m.arms === 35.5 && m.bodyFat === 18.4, 'values cleaned and rounded');
ok(!!m && m.chest === undefined && m.neck === undefined && !('junk' in m), 'bad values dropped');
ok(cleanMeasure({ chest: 400 }, '2026-12-20') === null && cleanMeasure({ waist: 80 }, '20-12-2026') === null, 'nothing valid or bad date -> null');
ok(cleanMeasure({ bodyFat: 1 }, '2026-12-20') === null && cleanMeasure({ bodyFat: 71 }, '2026-12-20') === null, 'body fat range');
ok(showMeasure('waist', 81.3, 'metric') === '81.3 cm' && showMeasure('waist', 81.28, 'imperial') === '32 in' && showMeasure('bodyFat', 18.4, 'imperial') === '18.4%', 'show measure');
ok(Math.abs(measureFrom('waist', 32, 'imperial') - 81.28) < 1e-9 && measureFrom('bodyFat', 20, 'imperial') === 20 && measureIn('waist', 81.28, 'imperial') === 32, 'unit conversion');
const hist = [
  { date: '2026-11-01', waist: 86, arms: 34 },
  { date: '2026-11-15', arms: 34.5 },
  { date: '2026-12-01', waist: 83.5, arms: 35.2 },
];
const w = measureChange(hist, 'waist');
ok(!!w && w.first === 86 && w.latest === 83.5 && w.delta === -2.5 && w.points.length === 2 && w.firstDate === '2026-11-01', 'change skips gaps');
ok(measureChange(hist, 'hips') === null, 'no data -> null');
ok(showDelta('waist', -2.5, 'metric') === '−2.5 cm' && showDelta('arms', 1.2, 'imperial') === '+0.5 in' && showDelta('bodyFat', -1.25, 'metric') === '−1.3%', 'deltas');
ok(showDelta('waist', 0.02, 'metric') === 'no change', 'tiny change');

// Photos
const ph = cleanPhotos([
  { id: 'b', date: '2026-12-01', uri: 'file:///b.jpg', pose: 'front' },
  { id: 'a', date: '2026-11-01', uri: 'file:///a.jpg', pose: 'side' },
  { id: 'c', date: 'x', uri: 'file:///c.jpg', pose: 'front' },
  { id: 'd', date: '2026-11-02', uri: 'file:///d.jpg', pose: 'upside' },
  null,
]);
ok(ph.length === 2 && ph[0].id === 'a' && ph[1].id === 'b', 'photos cleaned and sorted');
ok(cleanPhotos('nope').length === 0, 'bad photo list');

// CSV
ok(cell('a,b') === '"a,b"' && cell('say "hi"') === '"say ""hi"""' && cell(null) === '' && cell(12.5) === '12.5', 'cells quoted');
ok(cell('=HYPERLINK("x")') === `"'=HYPERLINK(""x"")"` && cell('-5') === "'-5" && cell(-5) === '-5', 'formulas defused');
const ts = new Date(2026, 11, 20, 8, 5).getTime();
const csv = entriesCsv([
  { date: '2026-12-20', ts, slot: 'breakfast', name: 'Tapsilog, with egg', grams: 350, kcal: 712.4, protein: 38.26, carbs: 70, fat: 30, source: 'database', fiber: 2, sugar: null, sodium: 1200, micros: '{"calcium":40}' },
]);
const lines = csv.split('\r\n');
ok(lines.length === 3 && lines[2] === '', 'header + 1 row, CRLF');
ok(lines[0].startsWith('Date,Time,Meal,Food,Grams,Calories,Protein g') && lines[0].endsWith(',Source') && lines[0].includes('Calcium mg'), 'header');
ok(lines[1].startsWith('2026-12-20,08:05,breakfast,"Tapsilog, with egg",350,712,38.3,70,30,2,,1200,'), 'row values');
const cols = lines[0].split(',').length;
ok(lines[1].replace('"Tapsilog, with egg"', 'x').split(',').length === cols, 'row has every column');
ok(lines[1].split(',').includes('40') && lines[1].endsWith(',database'), 'micros and source');

// Theme
ok(cleanThemeMode('dark') === 'dark' && cleanThemeMode('nope') === 'system' && cleanThemeMode(null) === 'system', 'theme mode cleaned');
const st = themed(() => ({ box: { backgroundColor: colors.card } }));
setActiveTheme('light');
const lightCard = colors.card;
const lightBox = st.box.backgroundColor;
const lightLunch = SLOT_COLOR.lunch.bg;
setActiveTheme('dark');
ok(themeName() === 'dark' && colors.card !== lightCard && st.box.backgroundColor === colors.card && st.box.backgroundColor !== lightBox, 'styles follow the theme');
ok(SLOT_COLOR.lunch.bg !== lightLunch && colors.white === '#FFFFFF', 'meal colors follow; white stays white');
ok(Object.keys(colors).length > 20 && Object.keys({ ...colors }).includes('accent'), 'palette spreads');
setActiveTheme('light');
ok(colors.card === lightCard && st.box.backgroundColor === lightBox, 'back to light');

console.log(fail ? `${pass}/${pass + fail}` : `${pass}/${pass}`);
process.exit(fail ? 1 : 0);
