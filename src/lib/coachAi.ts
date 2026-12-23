// The AI coach: gathers a short summary of the user's log, goals and supplements,
// and sends it with the conversation to the AI model.
import type { SQLiteDatabase } from 'expo-sqlite';
import { avoidLabel, type Avoid } from '@/data/contains';
import { entriesForDate, getAvoid, getGoals, getGym, getMe, getProfile, getSupplements, getWater, getWaterPrefs, listDayTypes, listWeighIns, totalsBetween, type Entry, type Goals } from '@/db';
import { chat, type ChatOutcome, type ChatTurn } from '@/lib/ai';
import type { CheckIn } from '@/lib/checkin';
import { loadCheckIn } from '@/lib/checkinLoad';
import { addDays, monthYear, ymd } from '@/lib/dates';
import { dayGoals, dayTypeFor, type DayType } from '@/lib/gym';
import { firstName, WHYS, type Me } from '@/lib/me';
import { ACTIVITIES, CARE, JOBS, MACRO_STYLES, weeklyTrend, type Profile, type WeighIn } from '@/lib/plan';
import { showWeight } from '@/lib/units';
import { doseText, supplementLabel, type Supplement } from '@/lib/supplements';

export type CoachData = {
  now: Date;
  goals: Goals;
  today: Entry[];
  week: { date: string; kcal: number; protein: number; carbs: number; fat: number }[];
  profile: Profile | null;
  weights: WeighIn[];
  supplements: Supplement[];
  /** Name, units and motivation from the welcome flow. */
  me?: Me;
  /** Water today and the daily goal (ml). */
  water?: { ml: number; goalMl: number };
  /** Whether today is a training or rest day (when training days are set). */
  dayType?: DayType;
  /** What the calorie check-in found from their log and weigh-ins. */
  checkIn?: CheckIn;
  /** Foods and allergens they avoid. */
  avoid?: Avoid[];
};

const r = (x: number) => Math.round(x).toLocaleString('en-US');

/** A compact, plain-English summary of the user's data for the model. Pure. */
export function describeData(d: CoachData): string {
  const day = ymd(d.now);
  const lines: string[] = [];
  const me = d.me;
  const name = me ? firstName(me.name) : '';
  if (name) lines.push(`Their name: ${name}. Use it now and then, not in every reply.`);
  if (me?.units === 'imperial') lines.push('They use pounds and feet: give body weights in lb (food stays in grams).');
  const why = WHYS.find((w) => w.key === me?.why);
  if (why) lines.push(`What drives them: ${why.label.toLowerCase()}${me?.whyNote ? ` (${me.whyNote})` : ''}. Mention it now and then to encourage them.`);
  lines.push(`Now: ${d.now.toDateString()}, ${d.now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}.`);
  lines.push(`Daily targets: ${r(d.goals.kcal)} kcal, protein ${r(d.goals.protein)} g, carbs ${r(d.goals.carbs)} g, fat ${r(d.goals.fat)} g.`);

  const food = d.today.filter((e) => e.slot !== 'supplement');
  const t = d.today.reduce(
    (a, e) => ({ kcal: a.kcal + e.kcal, protein: a.protein + e.protein, carbs: a.carbs + e.carbs, fat: a.fat + e.fat, fiber: a.fiber + (e.fiber ?? 0), sodium: a.sodium + (e.sodium ?? 0) }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sodium: 0 },
  );
  if (food.length) {
    lines.push(
      `Eaten today: ${r(t.kcal)} kcal, protein ${r(t.protein)} g, carbs ${r(t.carbs)} g, fat ${r(t.fat)} g, fiber ${r(t.fiber)} g, sodium ${r(t.sodium)} mg.`,
    );
    lines.push(
      'Foods today: ' +
        food
          .slice(0, 30)
          .map((e) => `${e.slot}: ${e.name}${e.grams ? ` ${r(e.grams)} g` : ''} (${r(e.kcal)} kcal, P ${r(e.protein)})`)
          .join('; ') +
        '.',
    );
  } else lines.push('Nothing eaten has been logged today yet.');

  const past = d.week.filter((w) => w.date < day && w.date >= addDays(day, -7));
  if (past.length) {
    const avg = (k: 'kcal' | 'protein' | 'carbs' | 'fat') => past.reduce((a, w) => a + w[k], 0) / past.length;
    lines.push(
      `Last 7 days: logged on ${past.length} of 7 days; on those days the average was ${r(avg('kcal'))} kcal, protein ${r(avg('protein'))} g, carbs ${r(avg('carbs'))} g, fat ${r(avg('fat'))} g.`,
    );
  } else lines.push('No food logged in the previous 7 days.');

  const p = d.profile;
  if (p) {
    const act = ACTIVITIES.find((a) => a.key === p.activity)?.label ?? p.activity;
    const goal =
      p.goal === 'maintain'
        ? 'maintain weight'
        : `${p.goal === 'lose' ? 'lose fat' : 'build muscle'} to ${p.goalWeightKg} kg${p.targetDate ? ` by ${monthYear(p.targetDate)}` : ` at about ${p.paceKgPerWeek} kg a week`}`;
    lines.push(`Profile: ${p.sex}, ${p.age} years, ${p.heightCm} cm, ${act.toLowerCase()}. Goal: ${goal}.`);
    const extra: string[] = [];
    if (p.gymDays != null) extra.push(`works out ${p.gymDays} days a week`);
    const job = JOBS.find((j) => j.key === p.job);
    if (job) extra.push(`day job: ${job.label.toLowerCase()}`);
    const style = MACRO_STYLES.find((m) => m.key === p.macroStyle);
    if (style) extra.push(`prefers a ${style.label.toLowerCase()} way of eating`);
    if (extra.length) lines.push(`They ${extra.join('; ')}.`);
    const care = (p.care ?? []).map((c) => CARE.find((x) => x.key === c)?.label.toLowerCase()).filter(Boolean);
    if (care.length)
      lines.push(`Health check: ${care.join('; ')}. Their plan has no aggressive cutting. Be extra gentle, never push weight loss, and suggest checking with their doctor for specifics.`);
  } else lines.push('No body profile or goal set up yet.');

  if (d.avoid?.length)
    lines.push(`They avoid (diet, faith or allergy): ${d.avoid.map(avoidLabel).join(', ')}. Never suggest a food or dish that contains or is usually cooked with any of these, sauces included. If unsure, say to check the label.`);

  const latest = d.weights[d.weights.length - 1];
  if (latest) {
    const trend = weeklyTrend(d.weights, day);
    lines.push(
      `Latest weight: ${me?.units === 'imperial' ? showWeight(latest.kg, 'imperial') : `${latest.kg} kg`} on ${latest.date}.` +
        (trend == null ? ' Not enough weigh-ins for a trend.' : ` 4-week trend: ${trend > 0 ? '+' : ''}${trend.toFixed(2)} kg a week.`),
    );
  }

  const c = d.checkIn;
  if (c && 'burn' in c) {
    lines.push(
      `Calorie check-in (from their own log and weigh-ins over ${c.days} days): ` +
        (c.status === 'log_gaps'
          ? 'the log and the weight change do not match, so some food is probably missing from the log.'
          : `they average ${r(c.avgIntake)} kcal on logged days and seem to burn about ${r(c.burn)} kcal a day. ` +
            {
              on_track: 'They are on pace, so the target should stay.',
              unclear: 'No clear need to change the target yet.',
              lowest: 'Their target must not go any lower.',
              eat_less: 'They eat well over their target; the target itself is fine.',
              eat_more: 'They eat well under their target and should eat up to it.',
              adjust: c.status === 'adjust' ? `The app suggests changing the target from ${r(c.from)} to ${r(c.to)} kcal; they can accept it on the Goals tab.` : '',
            }[c.status]),
    );
  }

  if (d.supplements.length) {
    const taken = new Set(d.today.filter((e) => e.slot === 'supplement').map((e) => e.name));
    lines.push(
      'Supplements on their list: ' +
        d.supplements.map((s) => `${s.name} ${doseText(s)} (${taken.has(supplementLabel(s)) ? 'taken today' : 'not taken yet today'})`).join('; ') +
        '.',
    );
  }
  if (d.dayType) lines.push(d.dayType === 'train' ? 'Today is a training (gym) day; the targets above already include any training-day boost.' : 'Today is a rest day; the targets above already include any rest-day adjustment.');
  if (d.water) lines.push(`Water today: ${r(d.water.ml)} ml of a ${r(d.water.goalMl)} ml goal.`);
  return lines.join('\n');
}

export const COACH_RULES = `You are the friendly nutrition and fitness coach inside Snap Macros, a food and macro tracking app for gym goers, many of them in the Philippines.

How to answer:
- Use the user's data below. Be specific: name foods, grams and numbers from their log and targets.
- Keep it short and practical: usually 2-6 sentences or a few "•" bullet points. Plain text only, no markdown headings or tables.
- Reply in the same language as the user's latest message: English gets English; Tagalog, Bisaya or Taglish get the same mix back.
- Don't use nicknames like "bro", "sis" or "idol"; talk to them as "you".
- Suggest everyday foods, including Filipino dishes and what's easy to buy (e.g. eggs, chicken, tuna, tokwa, monggo, rice portions).
- Be encouraging, never shaming about weight, body or food.

Safety:
- You give general fitness and nutrition guidance, not medical advice. For medical conditions, medicines, pregnancy, injuries or symptoms, tell them to see a doctor.
- Never suggest eating below 1,200 kcal (women) or 1,500 kcal (men) a day, fasting for days, purging, or losing more than about 1% of body weight a week.
- If someone describes signs of an eating disorder (very low eating, fear of food, purging, compulsive exercise), respond with care and suggest talking to a doctor or someone they trust.
- Supplements: share what research generally supports (e.g. creatine 3-5 g a day) and follow the product label. Never recommend steroids, SARMs, prohormones, fat burners with stimulants in high doses, or anything banned. Mention checking with a doctor or pharmacist if they take medicine.
- If you don't know something, say so.`;

export async function loadCoachData(db: SQLiteDatabase): Promise<CoachData> {
  const now = new Date();
  const day = ymd(now);
  const [goals, today, week, profile, weights, supplements, me, ci, avoid] = await Promise.all([
    getGoals(db),
    entriesForDate(db, day),
    totalsBetween(db, addDays(day, -7), day),
    getProfile(db),
    listWeighIns(db),
    getSupplements(db),
    getMe(db),
    loadCheckIn(db),
    getAvoid(db),
  ]);
  const [ml, wp, gym, types] = await Promise.all([getWater(db, day), getWaterPrefs(db, profile?.weightKg), getGym(db, profile?.gymDays), listDayTypes(db)]);
  const dayType = gym.days.length || types[day] ? dayTypeFor(day, gym, types[day]) : undefined;
  return {
    now,
    goals: dayType ? dayGoals(goals, gym, dayType) : goals,
    today,
    week,
    profile,
    weights,
    supplements,
    me,
    water: { ml, goalMl: wp.goalMl },
    dayType,
    checkIn: ci,
    avoid,
  };
}

/** Ask the coach. `turns` is the whole conversation; the last turn is the user's new message. */
export async function askCoach(db: SQLiteDatabase, turns: ChatTurn[]): Promise<ChatOutcome> {
  const data = await loadCoachData(db);
  return chat(`${COACH_RULES}\n\nThe user's data right now:\n${describeData(data)}`, turns);
}
