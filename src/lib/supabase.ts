// Supabase client for cloud backup. The login session is stored with expo-sqlite's
// localStorage, following Expo's Supabase guide.
import 'expo-sqlite/localStorage/install';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { isWeb } from '@/lib/browser';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

export const cloudConfigured = url.length > 0 && key.length > 0;

export const supabase: SupabaseClient | null = cloudConfigured
  ? createClient(url, key, {
      auth: {
        storage: localStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
        // Google sign-in returns a one-time code that the app exchanges for a session. The code only
        // works where the sign-in started, so the web version gets the login in the link instead: a
        // password reset asked for in the Home Screen app opens in Safari, which has its own storage.
        flowType: isWeb ? 'implicit' : 'pkce',
      },
    })
  : null;

/**
 * The email of the login saved on this phone, read without contacting the server (null when
 * signed out). The key is supabase-js's default: sb-<project ref>-auth-token.
 */
export function savedLoginEmail(): string | null {
  if (!supabase) return null;
  try {
    const ref = url.replace(/^https?:\/\//, '').split('.')[0];
    const email = JSON.parse(localStorage.getItem(`sb-${ref}-auth-token`) ?? 'null')?.user?.email;
    return typeof email === 'string' && email ? email : null;
  } catch {
    return null;
  }
}

// Only refresh the login token while the app is in the foreground.
if (supabase) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
