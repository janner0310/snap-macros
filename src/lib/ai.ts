// Food recognition from a photo (or a typed description) using an AI vision model.
//
// The provider sits behind `analyzeFood` and `chat`, so it can be swapped later
// without touching the screens.
//
// Requests go through the "ai" Supabase Edge Function (supabase/functions/ai), which
// keeps the Gemini key on the server and limits requests per user. This file only builds
// requests and reads answers, so tests can load it without the Supabase client;
// lib/aiCall (the network part) is loaded when a request is actually made.

import { cleanMicros, MICROS, type Micros } from '@/lib/micros';

export type AiItem = {
  name: string;
  portion: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number | null; // g
  sugar: number | null; // g
  sodium: number | null; // mg
  /** Fat types, cholesterol, minerals and vitamins for the grams; keys the model left out are unknown. */
  micros: Micros;
  confidence: 'high' | 'medium' | 'low' | '';
};

export type AiResult = { title: string; kind: string; items: AiItem[]; ask: string };

/** no_key: AI isn't set up for this build (no cloud project, or the function isn't deployed). */
export type AiError = 'no_key' | 'signin' | 'expired' | 'quota' | 'offline' | 'rate_limited' | 'blocked' | 'bad_response' | 'failed';

export type AnalyzeOutcome = { ok: true; result: AiResult } | { ok: false; error: AiError; detail?: string };

/** Send a request to Gemini through the server function. */
async function send(kind: 'food' | 'chat', request: object) {
  const { callGemini } = await import('@/lib/aiCall');
  return callGemini(kind, request);
}

/** Pull the answer text out of a Gemini response, or say why there isn't one. */
export function readGemini(json: any): { ok: true; text: string } | { ok: false; error: AiError } {
  if (json?.promptFeedback?.blockReason) return { ok: false, error: 'blocked' };
  const cand = json?.candidates?.[0];
  if (cand?.finishReason === 'SAFETY') return { ok: false, error: 'blocked' };
  const text = (cand?.content?.parts ?? [])
    .filter((p: any) => !p?.thought)
    .map((p: any) => (typeof p?.text === 'string' ? p.text : ''))
    .join('');
  return text.trim() ? { ok: true, text } : { ok: false, error: 'bad_response' };
}

// Which unit each extra nutrient is asked in, built from the list so it can't drift.
const MICRO_KEYS = MICROS.map((m) => `"${m.key}":0`).join(',');
const MICRO_UNITS = (['g', 'mg', 'µg'] as const)
  .map((u) => `${MICROS.filter((m) => m.unit === u).map((m) => m.key).join(', ')} in ${u === 'µg' ? 'micrograms' : u === 'mg' ? 'milligrams' : 'grams'}`)
  .join('; ');

const PROMPT = `You are a sports nutrition estimator inside a food logging app for gym goers.
Identify every food, drink or supplement in the input and estimate its nutrition.
Rules:
- If a nutrition label or package is visible, read its values and use the serving shown.
- Estimate each portion's weight in grams from plate size, utensils, hands and packaging. List visible sauces, dressings and toppings as separate items.
- Use standard database values (USDA-style) for the estimated weight. Plain numbers, no ranges.
- confidence: "high" for labels or obvious single items, "medium" for typical plates, "low" for mixed dishes or hidden ingredients.
- ask: one short question about likely hidden calories (cooking oil, sugar, milk type), or "" if none.
- If there is no food or drink, return an empty items list and explain in ask.
Reply with only this JSON:
{"title":"short meal name","kind":"meal|drink|supplement|packaged","items":[{"name":"","portion":"e.g. 1 cup","grams":0,"kcal":0,"protein":0,"carbs":0,"fat":0,"fiber":0,"sugar":0,"sodium":0,"nutrients":{${MICRO_KEYS}},"confidence":"high|medium|low"}],"ask":""}
All nutrient values are for the item's estimated grams. Protein, carbs, fat, fiber and sugar are in grams; sodium is in milligrams.
In nutrients: ${MICRO_UNITS}. Vitamin A is RAE and folate is DFE. Leave out any nutrient you can't reasonably estimate.`;

const num = (v: unknown) => {
  const x = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(x) && x >= 0 ? x : 0;
};
/** Like num, but a missing value stays unknown (null). */
const opt = (v: unknown) => (v == null || v === '' ? null : num(v));

/** Validate and clean the model's JSON; never trust its shape. */
export function parseAiJson(text: string): AiResult | null {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  let raw: any;
  try {
    raw = JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const items: AiItem[] = (Array.isArray(raw.items) ? raw.items : []).slice(0, 20).map((it: any) => ({
    name: String(it?.name || 'Item').slice(0, 80),
    portion: String(it?.portion || '').slice(0, 40),
    grams: num(it?.grams) || 100,
    kcal: num(it?.kcal),
    protein: num(it?.protein),
    carbs: num(it?.carbs),
    fat: num(it?.fat),
    fiber: opt(it?.fiber),
    sugar: opt(it?.sugar),
    sodium: opt(it?.sodium),
    micros: cleanMicros(it?.nutrients),
    confidence: ['high', 'medium', 'low'].includes(it?.confidence) ? it.confidence : '',
  }));
  return {
    title: String(raw.title || 'Meal').slice(0, 80),
    kind: String(raw.kind || 'meal'),
    items,
    ask: String(raw.ask || '').slice(0, 200),
  };
}

/** Send a JPEG (base64, no data: prefix) and/or a description to the model. */
export async function analyzeFood(input: { imageBase64?: string; text?: string }): Promise<AnalyzeOutcome> {
  const parts: object[] = [{ text: PROMPT }];
  if (input.text) parts.push({ text: `The person describes what they had: """${input.text.slice(0, 500)}"""` });
  if (input.imageBase64) parts.push({ inline_data: { mime_type: 'image/jpeg', data: input.imageBase64 } });

  const out = await send('food', { contents: [{ role: 'user', parts }], generationConfig: { response_mime_type: 'application/json' } });
  if (!out.ok) return out;
  const answer = readGemini(out.json);
  if (!answer.ok) return answer;
  const result = parseAiJson(answer.text);
  return result ? { ok: true, result } : { ok: false, error: 'bad_response' };
}

export const aiErrorMessage = (e: AiError, detail?: string) =>
  ({
    no_key: __DEV__
      ? 'AI isn’t set up: deploy the "ai" Edge Function and set its GEMINI_API_KEY secret in Supabase (see supabase/functions/ai/index.ts).'
      : 'Detailed AI estimates aren’t available right now. You can still search, scan a barcode or type the food in.',
    signin: 'Sign in on the Account tab (free) to use AI estimates and the coach.',
    expired: 'Your sign-in wasn’t accepted. On the Account tab, sign out, then sign in again.',
    quota: 'You’ve used today’s AI requests. They reset tomorrow. You can still search, scan or type food in.',
    offline: "You're offline.",
    rate_limited: 'Too many requests right now. Wait a minute and try again.',
    blocked: 'The AI declined to analyze this photo. Try another photo or add the food by hand.',
    bad_response: "The AI's answer couldn't be read. Try again, or add the food by hand.",
    failed: `The AI request failed${detail ? `: ${detail}` : '.'}`,
  })[e];

// --- Chat (used by the AI coach) ---

export type ChatTurn = { role: 'user' | 'model'; text: string };
export type ChatOutcome = { ok: true; text: string } | { ok: false; error: AiError; detail?: string };

/** Gemini answers in markdown; the app shows plain text, so keep it readable. */
export function plainText(md: string) {
  return md
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/^\s*[*-]\s+/gm, '• ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** One chat turn: the system instructions, then the conversation so far (last turn is the user's). */
export async function chat(system: string, turns: ChatTurn[]): Promise<ChatOutcome> {
  const out = await send('chat', {
    system_instruction: { parts: [{ text: system }] },
    // Only the recent part of the conversation is sent, to keep requests small.
    contents: turns.slice(-12).map((t) => ({ role: t.role, parts: [{ text: t.text.slice(0, 2000) }] })),
  });
  if (!out.ok) return out;
  const answer = readGemini(out.json);
  return answer.ok ? { ok: true, text: plainText(answer.text) } : answer;
}
