// Where Google sign-in sends the user back to (snapmacros://auth-callback). The
// in-app browser normally hands the URL straight to signInWithGoogle(); if the app
// opens this screen anyway, finish the sign-in here and go to the Account tab.
import { router, useGlobalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { authRedirectUrl, sessionFromUrl } from '@/lib/googleAuth';
import { supabase } from '@/lib/supabase';
import { colors, themed } from '@/theme';

export default function AuthCallback() {
  const params = useGlobalSearchParams<{ code?: string }>();
  const code = typeof params.code === 'string' ? params.code : undefined;

  useEffect(() => {
    let done = false;
    const finish = async () => {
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

  return (
    <View style={s.page}>
      <ActivityIndicator color={colors.accent} size="large" />
      <Text style={s.text}>Signing you in…</Text>
    </View>
  );
}

const s = themed(() =>
  StyleSheet.create({
    page: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: colors.bg },
    text: { color: colors.ink, fontSize: 16 },
  }),
);
