// The "ai" Edge Function: only the app's request shapes get through, signed-in users only,
// a daily limit per user, and the Gemini key is added on the server.
import { cleanRequest, handle, userIdFrom } from '../supabase/functions/ai/index.ts';
import { readGemini } from '@/lib/ai';

let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

const food = { kind: 'food', request: { contents: [{ role: 'user', parts: [{ text: 'rules' }, { inline_data: { mime_type: 'image/jpeg', data: 'AAAA' } }] }], generationConfig: { response_mime_type: 'application/json' } } };
const chat = { kind: 'chat', request: { system_instruction: { parts: [{ text: 'You are a coach' }] }, contents: [{ role: 'user', parts: [{ text: 'hi' }] }, { role: 'model', parts: [{ text: 'hello' }] }, { role: 'user', parts: [{ text: 'protein?' }] }] } };

// Request shapes
const f = cleanRequest(food);
ok(!!f && f.contents[0].parts.length === 2 && f.generationConfig?.response_mime_type === 'application/json' && !f.system_instruction, 'food request passes');
const c = cleanRequest(chat);
ok(!!c && c.contents.length === 3 && c.system_instruction?.parts[0].text === 'You are a coach' && !c.generationConfig, 'chat request passes');
ok(JSON.stringify(cleanRequest({ ...food, request: { ...food.request, tools: [{ google_search: {} }] } })) === JSON.stringify(f), 'extra fields (tools) are dropped');
ok(cleanRequest({ kind: 'image_gen', request: food.request }) === null, 'unknown kind rejected');
ok(cleanRequest({ kind: 'chat', request: food.request }) === null, 'images not allowed in chat');
ok(cleanRequest({ kind: 'food', request: chat.request }) === null, 'system prompt not allowed for food');
const twoImages = { kind: 'food', request: { contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'image/jpeg', data: 'A' } }, { inline_data: { mime_type: 'image/jpeg', data: 'B' } }] }] } };
ok(cleanRequest(twoImages) === null, 'one image at most');
ok(cleanRequest({ kind: 'chat', request: { contents: [{ role: 'user', parts: [{ text: 'x'.repeat(8001) }] }] } }) === null, 'long text rejected');
ok(cleanRequest({ kind: 'chat', request: { contents: Array.from({ length: 15 }, () => ({ role: 'user', parts: [{ text: 'x' }] })) } }) === null, 'too many turns rejected');
ok(cleanRequest({ kind: 'chat', request: { contents: [{ role: 'system', parts: [{ text: 'x' }] }] } }) === null, 'unknown role rejected');
ok(cleanRequest({ kind: 'food', request: { contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'application/pdf', data: 'A' } }] }] } }) === null, 'only image types');

// The handler, with fake secrets, database and Gemini.
const env = (k: string) => ({ GEMINI_API_KEY: 'server-key', SUPABASE_URL: 'https://proj.supabase.co', SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ default: 'sb_publishable_x' }), SUPABASE_SECRET_KEYS: JSON.stringify({ default: 'sb_secret_x' }), AI_DAILY_LIMIT: '2' } as Record<string, string>)[k];
type Call = { url: string; init: RequestInit };
function fakeFetch(left: number | 'signedout', gemini: { status: number; body: unknown } = { status: 200, body: { candidates: [{ content: { parts: [{ text: '{"title":"x"}' }] } }] } }) {
  const calls: Call[] = [];
  const fn = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    if (url.includes('/rpc/ai_refund')) return new Response('', { status: 204 });
    if (url.includes('/rpc/ai_take')) {
      return left === 'signedout'
        ? new Response(JSON.stringify({ code: 'P0001', message: 'Not signed in' }), { status: 400 })
        : new Response(String(left), { status: 200 });
    }
    return new Response(JSON.stringify(gemini.body), { status: gemini.status });
  }) as unknown as typeof fetch;
  return { fn, calls };
}
const USER = '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed';
const b64url = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const TOKEN = `Bearer ${b64url({ alg: 'ES256' })}.${b64url({ sub: USER, role: 'authenticated' })}.sig`;
const post = (body: unknown, auth = TOKEN) => new Request('https://proj.supabase.co/functions/v1/ai', { method: 'POST', headers: { Authorization: auth, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

{
  const ff = fakeFetch(1);
  const res = await handle(post(food), env, ff.fn);
  const g = ff.calls[1];
  ok(res.status === 200 && (await res.json()).candidates?.length === 1, 'answer passed back');
  ok(ff.calls[0].url === 'https://proj.supabase.co/rest/v1/rpc/ai_take' && (ff.calls[0].init.headers as any).Authorization === TOKEN && (ff.calls[0].init.headers as any).apikey === 'sb_publishable_x', 'limit is checked as the user');
  ok(JSON.parse(String(ff.calls[0].init.body)).daily_limit === 2, 'daily limit from the secret');
  ok(g.url.includes('generativelanguage.googleapis.com') && g.url.includes('gemini-3.5-flash-lite') && (g.init.headers as any)['x-goog-api-key'] === 'server-key', 'Gemini gets the server key and default model');
  ok(!String(g.init.body).includes(USER) && !String(g.init.body).includes('sig'), 'user token not sent to Google');
  ok(ff.calls.length === 2, 'answered: nothing given back');
}
{
  const ff = fakeFetch(-1);
  const res = await handle(post(chat), env, ff.fn);
  ok(res.status === 429 && (await res.json()).error === 'quota' && ff.calls.length === 1, 'over the daily limit: Gemini not called');
}
{
  const ff = fakeFetch('signedout');
  const res = await handle(post(chat), env, ff.fn);
  ok(res.status === 401 && (await res.json()).error === 'signin' && ff.calls.length === 1, 'not signed in: refused');
}
{
  const ff = fakeFetch(1);
  const res = await handle(post(chat, ''), env, ff.fn);
  ok(res.status === 401 && ff.calls.length === 0, 'no token: refused before any call');
}
{
  const ff = fakeFetch(1);
  const res = await handle(post({ kind: 'chat', request: { contents: 'hack' } }), env, ff.fn);
  ok(res.status === 400 && ff.calls.length === 0, 'bad request: nothing counted or sent');
}
{
  const ff = fakeFetch(1);
  const res = await handle(post(food), (k) => (k === 'GEMINI_API_KEY' ? undefined : env(k)), ff.fn);
  ok(res.status === 500 && (await res.json()).error === 'not_configured' && ff.calls.length === 0, 'missing key secret');
}
{
  const ff = fakeFetch(1, { status: 429, body: { error: { message: 'quota' } } });
  const res = await handle(post(food), env, ff.fn);
  ok(res.status === 429 && (await res.json()).error === 'rate_limited', 'Gemini busy');
  const r = ff.calls[2];
  ok(!!r && r.url.endsWith('/rest/v1/rpc/ai_refund') && (r.init.headers as any).apikey === 'sb_secret_x' && JSON.parse(String(r.init.body)).p_user === USER, 'busy: request given back with the server key');
}
{
  const ff = fakeFetch(1, { status: 400, body: { error: { message: 'API key not valid' } } });
  const res = await handle(post(food), env, ff.fn);
  const j = await res.json();
  ok(res.status === 502 && j.error === 'failed' && j.message === 'API key not valid', 'Gemini error passed on');
  ok(ff.calls.some((c) => c.url.endsWith('/rpc/ai_refund')), 'error: request given back');
}
{
  const res = await handle(new Request('https://x/ai', { method: 'OPTIONS' }), env, fakeFetch(1).fn);
  ok(res.status === 200 && res.headers.get('Access-Control-Allow-Origin') === '*', 'CORS preflight');
  const g = await handle(new Request('https://x/ai', { method: 'GET' }), env, fakeFetch(1).fn);
  ok(g.status === 405, 'GET refused');
}

{
  const ff = fakeFetch(-1);
  await handle(post(chat), env, ff.fn);
  ok(!ff.calls.some((c) => c.url.endsWith('/rpc/ai_refund')), 'over the limit: nothing given back');
  const down = fakeFetch(1);
  const failing = (async (url: string, init: RequestInit) => {
    if (url.includes('googleapis')) throw new Error('timeout');
    return down.fn(url, init);
  }) as unknown as typeof fetch;
  const res = await handle(post(food), env, failing);
  ok(res.status === 502 && down.calls.some((c) => c.url.endsWith('/rpc/ai_refund')), 'timeout: request given back');
  const legacy = fakeFetch(1, { status: 500, body: {} });
  await handle(post(food), (k) => (k === 'SUPABASE_SECRET_KEYS' ? undefined : k === 'SUPABASE_SERVICE_ROLE_KEY' ? 'eyJlegacy' : env(k)), legacy.fn);
  const lr = legacy.calls.find((c) => c.url.endsWith('/rpc/ai_refund'));
  ok(!!lr && (lr.init.headers as any).Authorization === 'Bearer eyJlegacy', 'older projects use the service_role key');
}
ok(userIdFrom(TOKEN) === USER, 'user id read from the token');
ok(userIdFrom('Bearer abc') === null && userIdFrom(`Bearer x.${b64url({ sub: 'not-a-uuid' })}.y`) === null, 'bad tokens give no user id');

// Reading Gemini answers in the app
ok(JSON.stringify(readGemini({ candidates: [{ content: { parts: [{ text: 'a', thought: true }, { text: 'b' }] } }] })) === '{"ok":true,"text":"b"}', 'thoughts skipped');
ok(!readGemini({ promptFeedback: { blockReason: 'SAFETY' } }).ok && !readGemini({ candidates: [{ finishReason: 'SAFETY' }] }).ok, 'blocked');
ok((readGemini({ candidates: [] }) as any).error === 'bad_response', 'empty');

console.log(`${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
