// Water helpers, reminder planning (smart skips, times, limits) and the water wins.
import { addDays } from '@/lib/dates';
import { addWaterMl, cleanWaterPrefs, glassLabel, glassSizes, showWater, waterGoalFor } from '@/lib/water';
import { anyOn, cleanReminders, DEFAULT_REMINDERS, planReminders, shiftTime, showTime, type ReminderContext, type ReminderPrefs } from '@/lib/reminders';
import { computeWins, type WinData } from '@/lib/wins';

let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

// Water
ok(waterGoalFor(70) === 2500 && waterGoalFor(80) === 2750 && waterGoalFor(null) === 2500, 'goal from weight');
ok(waterGoalFor(30) === 1500 && waterGoalFor(150) === 4000, 'goal clamped');
ok(showWater(750, 'metric') === '750 ml' && showWater(2500, 'metric') === '2.5 L' && showWater(1250, 'metric') === '1.25 L' && showWater(2000, 'metric') === '2 L', 'show metric');
ok(showWater(2366, 'imperial') === '80 oz' && glassLabel(237, 'imperial') === '8 oz' && glassLabel(250, 'metric') === '250 ml', 'show imperial');
ok(glassSizes('imperial')[0] === 237 && glassSizes('metric').includes(250), 'glass sizes');
ok(addWaterMl(250, -500) === 0 && addWaterMl(9900, 500) === 10000 && addWaterMl(500, 250) === 750, 'add water clamps');
const auto = cleanWaterPrefs({ auto: true, goalMl: 9999, glassMl: 330 }, 80);
ok(auto.goalMl === 2750 && auto.glassMl === 330, 'auto goal follows weight');
const own = cleanWaterPrefs({ auto: false, goalMl: 9999, glassMl: 5 }, 80);
ok(own.goalMl === 6000 && own.glassMl === 250, 'own goal clamped, bad glass reset');
ok(cleanWaterPrefs(null).auto && cleanWaterPrefs('x').goalMl === 2500, 'defaults');

// Reminder prefs
ok(!anyOn(DEFAULT_REMINDERS), 'all off by default');
const c = cleanReminders({ on: { lunch: true, bogus: true, water: 'yes' }, lunch: { h: 25, m: 0 }, dinner: { h: 18, m: 45 }, weighInDay: 9, water: [{ h: 15, m: 0 }, { h: 9, m: 30 }, { h: 'x' }] });
ok(c.on.lunch && !c.on.water && !('bogus' in c.on), 'on flags cleaned');
ok(c.lunch.h === 12 && c.lunch.m === 30 && c.dinner.h === 18 && c.dinner.m === 45, 'times cleaned');
ok(c.weighInDay === 1, 'bad weigh-in day reset');
ok(c.water.length === 2 && c.water[0].h === 9 && c.water[1].h === 15, 'water times cleaned and sorted');
ok(cleanReminders({ water: [] }).water.length === 3, 'empty water list falls back');
ok(showTime({ h: 0, m: 5 }) === '12:05 AM' && showTime({ h: 12, m: 30 }) === '12:30 PM' && showTime({ h: 19, m: 0 }) === '7:00 PM', 'show time');
ok(JSON.stringify(shiftTime({ h: 23, m: 50 }, 15)) === '{"h":0,"m":5}' && JSON.stringify(shiftTime({ h: 0, m: 0 }, -15)) === '{"h":23,"m":45}', 'shift wraps');

// Planning. "Today" is Sunday 2026-12-20 and it's 11:00.
const today = '2026-12-20';
const at = (date: string, h: number, m = 0) => { const [y, mo, d] = date.split('-').map(Number); return new Date(y, mo - 1, d, h, m).getTime(); };
const now = at(today, 11);
const allOn: ReminderPrefs = { ...DEFAULT_REMINDERS, on: { breakfast: true, lunch: true, dinner: true, water: true, supplements: true, weighIn: true } };
const ctx = (over: Partial<ReminderContext['today']> = {}, extra: Partial<ReminderContext> = {}): ReminderContext => ({
  now,
  name: 'Ana',
  streak: 4,
  units: 'metric',
  supplementNames: ['Creatine', 'Fish oil', 'Vitamin C'],
  today: { date: today, meals: [], waterMl: 500, waterGoalMl: 2500, supplements: 3, supplementsTaken: 0, weighedIn: false, ...over },
  ...extra,
});
const plan = planReminders(allOn, ctx());
const todays = plan.filter((p) => p.id.endsWith(today));
ok(!todays.some((p) => p.kind === 'breakfast' || p.kind === 'supplements'), 'past times today are skipped');
ok(todays.some((p) => p.kind === 'lunch') && todays.some((p) => p.kind === 'dinner'), 'later meals today stay');
ok(todays.filter((p) => p.kind === 'water').length === 2, 'two water reminders left today');
ok(plan.length <= 60 && plan.length === new Set(plan.map((p) => p.id)).size, 'unique ids, within the limit');
ok(plan.every((p, i) => i === 0 || plan[i - 1].at <= p.at) && plan.every((p) => p.at > now), 'sorted and in the future');
ok(plan.filter((p) => p.kind === 'weighIn').length === 1 && plan.find((p) => p.kind === 'weighIn')!.at === at('2026-12-21', 7), 'weigh-in only on Monday');
ok(Math.max(...plan.filter((p) => p.kind !== 'comeback').map((p) => p.at)) < at(addDays(today, 7), 0), 'daily reminders only for the next 7 days');
const back = plan.filter((p) => p.kind === 'comeback');
ok(back.length === 5 && back.map((p) => p.id.slice(-10)).join() === [7, 10, 14, 21, 30].map((d) => addDays(today, d)).join(), 'come-back nudges on days 7, 10, 14, 21 and 30');
ok(back.every((p) => new Date(p.at).getHours() === 12 && new Date(p.at).getMinutes() === 30 && p.url === '/'), 'nudges at lunch time, open Today');
ok(back[0].title.includes('Ana') && new Set(back.map((p) => p.title)).size === 5, 'nudges use the name and vary');
const busy = planReminders({ ...allOn, water: [{ h: 9, m: 0 }, { h: 11, m: 0 }, { h: 13, m: 0 }, { h: 15, m: 0 }, { h: 17, m: 0 }] }, { ...ctx(), now: at(today, 6) });
ok(busy.length <= 60 && busy.filter((p) => p.kind === 'comeback').length === 5, 'nudges kept even when the week is full (iOS limit)');
ok(planReminders({ ...DEFAULT_REMINDERS, on: { ...DEFAULT_REMINDERS.on, water: true } }, ctx()).filter((p) => p.kind === 'comeback').length === 5, 'any reminder on brings the nudges');
ok(plan.filter((p) => p.kind === 'lunch').length === 7, 'lunch every day');

const logged = planReminders(allOn, ctx({ meals: ['lunch'] })).filter((p) => p.id.endsWith(today));
ok(!logged.some((p) => p.kind === 'lunch') && logged.some((p) => p.kind === 'dinner'), 'lunch skipped once logged');
ok(planReminders(allOn, ctx({ meals: ['lunch'] })).some((p) => p.kind === 'lunch' && p.id.endsWith('2026-12-21')), 'tomorrow still reminded');
ok(!planReminders(allOn, ctx({ waterMl: 2600 })).some((p) => p.kind === 'water' && p.id.endsWith(today)), 'water skipped once goal reached');
const early = { ...ctx(), now: at(today, 6) };
ok(planReminders(allOn, early).some((p) => p.kind === 'supplements' && p.id.endsWith(today)), 'supplements today when not taken');
ok(!planReminders(allOn, { ...early, today: { ...early.today, supplementsTaken: 3 } }).some((p) => p.kind === 'supplements' && p.id.endsWith(today)), 'skipped once all taken');
ok(!planReminders(allOn, { ...early, today: { ...early.today, supplements: 0 } }).some((p) => p.kind === 'supplements'), 'no supplements, no reminder');
const monday = { ...ctx({ date: '2026-12-21', weighedIn: true }), now: at('2026-12-21', 6) };
ok(!planReminders(allOn, monday).some((p) => p.kind === 'weighIn' && p.id.endsWith('2026-12-21')), 'weigh-in skipped after weighing');
ok(planReminders(DEFAULT_REMINDERS, ctx()).length === 0, 'nothing when all off');

// Wording and links
const lunch = plan.find((p) => p.kind === 'lunch')!;
ok(lunch.url === '/add?slot=lunch' && lunch.body.includes('4-day streak'), 'lunch opens Add food and mentions the streak');
ok(plan.find((p) => p.kind === 'weighIn')!.url === '/goals', 'weigh-in opens Goals');
const sup = planReminders(allOn, early).find((p) => p.kind === 'supplements')!;
ok(sup.body === 'Take your Creatine and Fish oil, then tick them off on Today.', 'supplement names');
const w0 = plan.find((p) => p.kind === 'water')!;
ok(w0.body.includes('500 ml of 2.5 L'), 'water progress today');
ok(planReminders(allOn, { ...ctx({}, { name: '' }), now: at(today, 6) }).every((p) => !/,\s*[!?☀🍳🍛🍲⚖]/u.test(p.title) && !p.title.includes('undefined')), 'no stray comma without a name');
ok(!plan.filter((p) => p.id.endsWith('2026-12-25')).some((p) => p.body.includes('streak')), 'streak only mentioned for the next day or so');

// Water wins
const base: WinData = { today, logged: [], days: [], goals: { kcal: 2000, protein: 150, carbs: 200, fat: 60 }, weighIns: [], profile: null, units: 'metric' };
const win = (d: WinData, id: string) => computeWins(d).find((w) => w.id === id)!;
ok(!win(base, 'water_1').earned, 'no water win yet');
const week = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
ok(win({ ...base, waterDays: week }, 'water_1').earned && win({ ...base, waterDays: week }, 'water_7').earned, 'water wins');
ok(win({ ...base, waterDays: week.slice(0, 3) }, 'water_7').hint === '4 more days in a row', 'water streak hint');

console.log(`${pass}/${pass + fail}`);
