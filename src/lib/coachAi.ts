// The AI coach: gathers a short summary of the user's log, goals and supplements,
// and sends it with the conversation to the AI model.
import type { SQLiteDatabase } from 'expo-sqlite';
import { entriesForDate, getGoals, getProfile, getSupplements, listWeighIns, totalsBetween, type Entry, type Goals } from '@/db';
import { chat, type ChatOutcome, type ChatTurn } from '@/lib/ai';
import { addDays, monthYear, ymd } from '@/lib/dates';
import { ACTIVITIES, weeklyTrend, type Profile, type WeighIn } from '@/lib/plan';
import { doseText, supplementLabel, type Supplement } from '@/lib/supplements';

export type CoachData = {
  now: Date;
  goals: Goals;
  today: Entry[];
  week: { date: string; kcal: number; protein: number; carbs: number; fat: number }[];
  profile: Profile | null;
  weights: WeighIn[];
  supplements: Supplement[];
};

const r = (x: number) => Math.round(x).toLocaleString('en-US');

/** A compact, plain-English summary of the user's data for the model. Pure. */
export function describeData(d: CoachData): string {
  const day = ymd(d.now);
  const lines: string[] = [];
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
  } else lines.push('No body profile or goal set up yet.');

  const latest = d.weights[d.weights.length - 1];
  if (latest) {
    const trend = weeklyTrend(d.weights, day);
    lines.push(
      `Latest weight: ${latest.kg} kg on ${latest.date}.` +
        (trend == null ? ' Not enough weigh-ins for a trend.' : ` 4-week trend: ${trend > 0 ? '+' : ''}${trend.toFixed(2)} kg a week.`),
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
  const [goals, today, week, profile, weights, supplements] = await Promise.all([
    getGoals(db),
    entriesForDate(db, day),
    totalsBetween(db, addDays(day, -7), day),
    getProfile(db),
    listWeighIns(db),
    getSupplements(db),
  ]);
  return { now, goals, today, week, profile, weights, supplements };
}

/** Ask the coach. `turns` is the whole conversation; the last turn is the user's new message. */
export async function askCoach(db: SQLiteDatabase, turns: ChatTurn[]): Promise<ChatOutcome> {
  const data = await loadCoachData(db);
  return chat(`${COACH_RULES}\n\nThe user's data right now:\n${describeData(data)}`, turns);
}
