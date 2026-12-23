// Sends AI requests to the "ai" Supabase Edge Function, which holds the Gemini key and
// limits requests per user (see supabase/functions/ai). The app never sees the key.
import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import type { AiError } from '@/lib/ai';
import { getSyncStatus } from '@/lib/sync';
import { cloudConfigured, supabase } from '@/lib/supabase';
import { loginUnconfirmed } from '@/lib/syncMap';

export type GeminiCall = { ok: true; json: any } | { ok: false; error: AiError; detail?: string };

/** AI estimates and the coach need a signed-in account (so each person gets a fair daily share). */
export const aiReady = () => cloudConfigured && !!getSyncStatus().email;

export async function callGemini(kind: 'food' | 'chat', request: object): Promise<GeminiCall> {
  if (!supabase) return { ok: false, error: 'no_key' };
  const { data: auth, error: authError } = await supabase.auth.getSession();
  if (!auth.session) return { ok: false, error: loginUnconfirmed(authError) ? 'offline' : 'signin' };

  const { data, error } = await supabase.functions.invoke('ai', { body: { kind, request }, timeout: 70_000 });
  if (!error) return { ok: true, json: data };
  if (error instanceof FunctionsFetchError) return { ok: false, error: 'offline' };
  if (error instanceof FunctionsHttpError) {
    const res = error.context as Response;
    let body: any = null;
    try {
      body = await res.json();
    } catch {
      // not JSON
    }
    // There is a login on this phone, but the server no longer accepts it.
    if (res.status === 401) return { ok: false, error: 'expired' };
    // Not deployed yet, or deployed without its Gemini key.
    if (res.status === 404 || body?.error === 'not_configured') return { ok: false, error: 'no_key' };
    if (res.status === 429) return { ok: false, error: body?.error === 'quota' ? 'quota' : 'rate_limited' };
    if (res.status === 413) return { ok: false, error: 'failed', detail: 'the photo is too large' };
    return { ok: false, error: 'failed', detail: String(body?.message ?? body?.error ?? res.status).slice(0, 200) };
  }
  return { ok: false, error: 'failed', detail: String(error.message ?? '').slice(0, 200) };
}
