// Sign in with Apple (iPhone only). Apple asks apps that offer Google sign-in to offer
// this too. The phone signs in with Apple and gets an ID token; Supabase checks it and
// starts the session, so no browser page or secret key is involved.
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import { appleName } from '@/lib/authForm';
import { supabase } from '@/lib/supabase';

export type AppleResult = { ok: true } | { ok: false; cancelled: boolean; message: string };

/** True on iPhones and iPads that support Sign in with Apple. */
export async function appleAvailable() {
  if (Platform.OS !== 'ios' || !supabase) return false;
  try {
    return await AppleAuthentication.isAvailableAsync();
  } catch {
    return false;
  }
}

export async function signInWithApple(): Promise<AppleResult> {
  if (!supabase) return { ok: false, cancelled: false, message: 'Cloud backup is not set up.' };
  // A one-time value tying Apple's answer to this sign-in: Apple gets its hash, Supabase the original.
  const raw = Crypto.randomUUID();
  const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, raw);

  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashed,
    });
  } catch (e: any) {
    if (e?.code === 'ERR_REQUEST_CANCELED') return { ok: false, cancelled: true, message: '' };
    return { ok: false, cancelled: false, message: 'Couldn’t sign in with Apple. Try again, or use email.' };
  }
  if (!credential.identityToken) return { ok: false, cancelled: false, message: 'Apple didn’t send a sign-in token. Try again.' };

  const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken, nonce: raw });
  if (error) {
    return {
      ok: false,
      cancelled: false,
      message: /not enabled|unsupported provider|provider.*disabled/i.test(error.message)
        ? 'Apple sign-in isn’t turned on yet for this app. Use email for now.'
        : /network|fetch/i.test(error.message)
          ? 'Couldn’t reach the server. Check your connection and try again.'
          : error.message,
    };
  }
  // Apple shares the name only the first time someone signs in, so keep it.
  const name = appleName(credential.fullName);
  if (name.full) {
    await supabase.auth.updateUser({ data: { full_name: name.full, given_name: name.given, family_name: name.family } }).catch(() => {});
  }
  return { ok: true };
}
