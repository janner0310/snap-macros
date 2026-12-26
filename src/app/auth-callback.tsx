// Where Google sign-in and the confirm-your-email link send the user back to
// (snapmacros://auth-callback, or /auth-callback on web). The
// in-app browser normally hands the URL straight to signInWithGoogle(); if the app
// opens this screen anyway, finish the sign-in here and go to the Account tab.
import { router, useGlobalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { isInstalled, isIosBrowser, takeSignInLink } from '@/lib/browser';
import { friendlyAuthError } from '@/lib/authForm';
import { authRedirectUrl, sessionFromUrl } from '@/lib/googleAuth';
import { supabase } from '@/lib/supabase';
import { colors, themed } from '@/theme';

export default function AuthCallback() {
  const params = useGlobalSearchParams<{ code?: string }>();
  const code = typeof params.code === 'string' ? params.code : undefined;

  const [message, setMessage] = useState<{ title: string; text: string } | null>(null);

  useEffect(() => {
    let done = false;
    const finish = async () => {
      const link = takeSignInLink('/auth-callback');
      if (link) {
        const res = await sessionFromUrl(link).catch(() => ({ ok: false as const, message: 'network' }));
        if (done) return;
        if (!res.ok) return setMessage({ title: 'This link didn’t work', text: `${friendlyAuthError(res.message).text} If you already confirmed your email, just sign in.` });
        // Email links open in Safari, which has its own storage, so the Home Screen app isn't signed in yet.
        if (isIosBrowser && !isInstalled && /[?#&]type=signup/.test(link))
          return setMessage({ title: 'Email confirmed', text: 'If you added Snap Macros to your Home Screen, open it there and sign in with your email and password.' });
        return router.replace('/account');
      }
      const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
      if (!data.session && code) await sessionFromUrl(`${authRedirectUrl()}?code=${encodeURIComponent(code)}`);
      if (!done) router.replace('/account');
    };
    // Give the in-app browser a moment to finish the sign-in itself.
    const t = setTimeout(finish, 600);
    return () => {
      done = true;
      clearTimeout(t);
    };
  }, [code]);

  if (message)
    return (
      <View style={s.page}>
        <Text style={s.title}>{message.title}</Text>
        <Text style={[s.text, { textAlign: 'center' }]}>{message.text}</Text>
        <Pressable style={s.btn} onPress={() => router.replace('/account')} accessibilityRole="button">
          <Text style={s.btnText}>Continue here</Text>
        </Pressable>
      </View>
    );

  return (
    <View style={s.page}>
      <ActivityIndicator color={colors.accent} size="large" />
      <Text style={s.text}>Signing you in…</Text>
    </View>
  );
}

const s = themed(() =>
  StyleSheet.create({
    page: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, backgroundColor: colors.bg },
    title: { color: colors.ink, fontSize: 22, fontWeight: '800', textAlign: 'center' },
    btn: { backgroundColor: colors.accent, borderRadius: 12, height: 50, paddingHorizontal: 28, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
    btnText: { color: colors.white, fontSize: 16, fontWeight: '700' },
    text: { color: colors.ink, fontSize: 16 },
  }),
);
