// "Continue with Google": Supabase's browser sign-in flow. The sign-in page opens in
// an in-app browser, Google sends the user back to snapmacros://auth-callback, and the
// returned code is exchanged for a session. On web the page itself goes to Google and comes
// back to /auth-callback, because Safari blocks windows opened after a wait.
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { isWeb } from '@/lib/browser';
import { supabase } from '@/lib/supabase';

export const authRedirectUrl = () => Linking.createURL('auth-callback');

export type GoogleResult = { ok: true } | { ok: false; cancelled: boolean; message: string };

// Query and #fragment parameters of a URL, parsed by hand because React Native's URL
// support is incomplete.
export function readParams(url: string): Map<string, string> {
  const out = new Map<string, string>();
  const q = url.indexOf('?');
  const h = url.indexOf('#');
  const parts = [
    q >= 0 ? url.slice(q + 1, h > q ? h : undefined) : '',
    h >= 0 ? url.slice(h + 1) : '',
  ];
  for (const part of parts) {
    for (const pair of part.split('&')) {
      if (!pair) continue;
      const i = pair.indexOf('=');
      const dec = (s: string) => {
        try {
          return decodeURIComponent(s.replace(/\+/g, ' '));
        } catch {
          return s;
        }
      };
      out.set(dec(i >= 0 ? pair.slice(0, i) : pair), dec(i >= 0 ? pair.slice(i + 1) : ''));
    }
  }
  return out;
}

// Reads the code (PKCE) or tokens (implicit flow) from the URL Supabase redirected to.
export async function sessionFromUrl(url: string): Promise<GoogleResult> {
  if (!supabase) return { ok: false, cancelled: false, message: 'Cloud backup is not set up.' };
  const params = readParams(url);

  const err = params.get('error_description') ?? params.get('error');
  if (err) return { ok: false, cancelled: false, message: err };

  const code = params.get('code');
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    return error ? { ok: false, cancelled: false, message: error.message } : { ok: true };
  }
  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  if (access_token && refresh_token) {
    const { error } = await supabase.auth.setSession({ access_token, refresh_token });
    return error ? { ok: false, cancelled: false, message: error.message } : { ok: true };
  }
  return { ok: false, cancelled: false, message: 'Google sign-in did not return a login. Please try again.' };
}

export async function signInWithGoogle(): Promise<GoogleResult> {
  if (!supabase) return { ok: false, cancelled: false, message: 'Cloud backup is not set up.' };
  // Check first that Google is turned on in the Supabase project; otherwise the
  // browser would only show a raw error page.
  try {
    const base = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
    const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
    const res = await fetch(`${base}/auth/v1/settings`, { headers: { apikey: key } });
    const settings = (await res.json()) as { external?: { google?: boolean } };
    if (settings.external?.google === false) {
      return { ok: false, cancelled: false, message: 'Google sign-in is not turned on yet for this app. Use email for now.' };
    }
  } catch {
    return { ok: false, cancelled: false, message: "Couldn't reach the server. Check your connection and try again." };
  }

  const redirectTo = authRedirectUrl();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  });
  if (error || !data?.url) {
    const msg = error?.message ?? '';
    return {
      ok: false,
      cancelled: false,
      message: /not enabled|unsupported provider/i.test(msg)
        ? 'Google sign-in is not turned on yet for this app. Use email for now.'
        : msg || "Couldn't start Google sign-in.",
    };
  }
  if (isWeb) {
    globalThis.location.assign(data.url);
    return { ok: false, cancelled: true, message: '' }; // the page is leaving
  }
  const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (res.type !== 'success') return { ok: false, cancelled: true, message: '' };
  return sessionFromUrl(res.url);
}
