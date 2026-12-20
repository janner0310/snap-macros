// Supabase Edge Function "ai": the app's only way to reach Google Gemini.
//
// The Gemini API key lives here as a server secret (GEMINI_API_KEY), never in the app.
// Only signed-in users can call it, each up to AI_DAILY_LIMIT requests a day (counted by
// public.ai_take in supabase/schema.sql; requests Gemini fails to answer are given back
// with public.ai_refund), and only the two request shapes the app sends
// (a food photo/description, or a coach chat) are passed on, within size limits.
//
// Deploy: Supabase Dashboard -> Edge Functions -> Deploy a new function -> Via Editor,
// name it "ai", paste this whole file, Deploy. Secrets: Edge Functions -> Secrets.
//   GEMINI_API_KEY  (required)  from https://aistudio.google.com/apikey
//   GEMINI_MODEL    (optional)  default gemini-3.5-flash-lite
//   AI_DAILY_LIMIT  (optional)  default 60 requests per user per day
//
// No imports on purpose, so it pastes into the Dashboard editor as one file and the
// request checks can be unit tested in Node (tests/aiProxy.test.mts).

const MAX_BODY = 8_000_000; // bytes; a resized meal photo is ~0.3 MB
const MAX_TEXT = 8_000; // characters per message part
const MAX_SYSTEM = 20_000; // characters of coach instructions + log summary
const MAX_IMAGE = 6_000_000; // base64 characters
const MAX_TURNS = 14;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-retry-count, traceparent, tracestate, baggage',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

type Part = { text: string } | { inline_data: { mime_type: string; data: string } };
type Turn = { role: 'user' | 'model'; parts: Part[] };
export type GeminiRequest = {
  contents: Turn[];
  system_instruction?: { parts: { text: string }[] };
  generationConfig?: { response_mime_type: 'application/json' };
};

/** Rebuild the request from only the fields the app uses, or null if it isn't one of the app's. */
export function cleanRequest(body: unknown): GeminiRequest | null {
  const b = body as any;
  const kind = b?.kind;
  const r = b?.request;
  if ((kind !== 'food' && kind !== 'chat') || !r || typeof r !== 'object') return null;
  if (!Array.isArray(r.contents) || r.contents.length < 1 || r.contents.length > MAX_TURNS) return null;
  let images = 0;
  const contents: Turn[] = [];
  for (const t of r.contents) {
    if ((t?.role !== 'user' && t?.role !== 'model') || !Array.isArray(t.parts) || t.parts.length < 1 || t.parts.length > 4) return null;
    const parts: Part[] = [];
    for (const p of t.parts) {
      if (typeof p?.text === 'string' && p.text.length <= MAX_TEXT) parts.push({ text: p.text });
      else if (
        kind === 'food' &&
        IMAGE_TYPES.includes(p?.inline_data?.mime_type) &&
        typeof p.inline_data.data === 'string' &&
        p.inline_data.data.length > 0 &&
        p.inline_data.data.length <= MAX_IMAGE &&
        ++images === 1
      )
        parts.push({ inline_data: { mime_type: p.inline_data.mime_type, data: p.inline_data.data } });
      else return null;
    }
    contents.push({ role: t.role, parts });
  }
  const out: GeminiRequest = { contents };
  const sys = r.system_instruction?.parts?.[0]?.text;
  if (sys != null) {
    if (kind !== 'chat' || typeof sys !== 'string' || sys.length > MAX_SYSTEM) return null;
    out.system_instruction = { parts: [{ text: sys }] };
  }
  if (kind === 'food') out.generationConfig = { response_mime_type: 'application/json' };
  return out;
}

type Env = (name: string) => string | undefined;

/** The Supabase key that lets the function call the database as the signed-in user. */
function publicKey(env: Env) {
  try {
    const keys = JSON.parse(env('SUPABASE_PUBLISHABLE_KEYS') ?? '');
    if (keys?.default) return String(keys.default);
  } catch {
    // older projects: fall through to the legacy anon key
  }
  return env('SUPABASE_ANON_KEY') ?? '';
}

/** Headers for the server's own key (bypasses RLS; used only to give back a failed request). */
function serverHeaders(env: Env): Record<string, string> | null {
  try {
    const keys = JSON.parse(env('SUPABASE_SECRET_KEYS') ?? '');
    if (keys?.default) return { apikey: String(keys.default) };
  } catch {
    // older projects: fall through to the legacy service_role key
  }
  const legacy = env('SUPABASE_SERVICE_ROLE_KEY');
  return legacy ? { apikey: legacy, Authorization: `Bearer ${legacy}` } : null;
}

/** The user id inside a verified login token (Supabase checked the token before this runs). */
export function userIdFrom(auth: string): string | null {
  try {
    const part = auth.replace(/^Bearer /, '').split('.')[1] ?? '';
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '='));
    const sub = JSON.parse(json)?.sub;
    return typeof sub === 'string' && /^[0-9a-f-]{36}$/i.test(sub) ? sub : null;
  } catch {
    return null;
  }
}

/** Give back today's request when Gemini didn't answer, so failures don't use up the daily limit. Best effort. */
async function refund(env: Env, auth: string, fetchFn: typeof fetch) {
  const headers = serverHeaders(env);
  const user = userIdFrom(auth);
  if (!headers || !user) return;
  try {
    await fetchFn(`${env('SUPABASE_URL')}/rest/v1/rpc/ai_refund`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_user: user }),
    });
  } catch {
    // the request still counts; nothing else to do
  }
}

export async function handle(req: Request, env: Env, fetchFn: typeof fetch = fetch): Promise<Response> {
  if (req.method === 'OPTIONS') return reply(200, { ok: true });
  if (req.method !== 'POST') return reply(405, { error: 'method' });

  const auth = req.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return reply(401, { error: 'signin' });
  if (Number(req.headers.get('Content-Length') ?? 0) > MAX_BODY) return reply(413, { error: 'too_large' });

  let body: unknown;
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return reply(413, { error: 'too_large' });
    body = JSON.parse(raw);
  } catch {
    return reply(400, { error: 'bad_request' });
  }
  const request = cleanRequest(body);
  if (!request) return reply(400, { error: 'bad_request' });

  const geminiKey = env('GEMINI_API_KEY');
  if (!geminiKey) return reply(500, { error: 'not_configured' });

  // Count this request against the user's daily allowance. Runs as the user, so the
  // database itself checks they're signed in (auth.uid()).
  const limit = Math.max(1, Number(env('AI_DAILY_LIMIT')) || 60);
  let left: number;
  try {
    const res = await fetchFn(`${env('SUPABASE_URL')}/rest/v1/rpc/ai_take`, {
      method: 'POST',
      headers: { apikey: publicKey(env), Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ daily_limit: limit }),
    });
    const text = await res.text();
    if (res.status === 401 || res.status === 403 || /not signed in/i.test(text)) return reply(401, { error: 'signin' });
    if (!res.ok) return reply(500, { error: 'quota_check_failed', message: text.slice(0, 200) });
    left = Number(JSON.parse(text));
  } catch {
    return reply(500, { error: 'quota_check_failed' });
  }
  if (!(left >= 0)) return reply(429, { error: 'quota', limit });

  const model = env('GEMINI_MODEL') || 'gemini-3.5-flash-lite';
  let res: Response;
  try {
    res = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    await refund(env, auth, fetchFn);
    return reply(502, { error: 'upstream' });
  }
  if (res.status === 429) {
    await refund(env, auth, fetchFn);
    return reply(429, { error: 'rate_limited' });
  }
  let json: any;
  try {
    json = await res.json();
  } catch {
    await refund(env, auth, fetchFn);
    return reply(502, { error: 'upstream' });
  }
  if (!res.ok) {
    await refund(env, auth, fetchFn);
    return reply(502, { error: 'failed', message: String(json?.error?.message ?? res.status).slice(0, 200) });
  }
  return reply(200, json);
}

// Start the server only inside Supabase (Deno), not when tests import this file.
const deno = (globalThis as any).Deno;
if (deno?.serve) deno.serve((req: Request) => handle(req, (name) => deno.env.get(name)));
