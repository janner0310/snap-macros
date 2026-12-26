// Choose a new password: opened by the link in a "reset password" email
// (snapmacros://password?code=…), or from Account when signed in to change it.
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Linking from 'expo-linking';
import { router, useGlobalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type TextInputInstance } from 'react-native';
import { FormScroll } from '@/components/Keyboard';
import { PasswordInput } from '@/components/AuthForm';
import { checkNewPassword, friendlyAuthError, passwordHint } from '@/lib/authForm';
import { isInstalled, isIosBrowser, takeSignInLink } from '@/lib/browser';
import { sessionFromUrl } from '@/lib/googleAuth';
import { supabase } from '@/lib/supabase';
import { colors, themed } from '@/theme';

type Stage = 'loading' | 'form' | 'done' | 'problem';

export default function Password() {
  const params = useGlobalSearchParams<{ code?: string; error_description?: string }>();
  const code = typeof params.code === 'string' ? params.code : undefined;
  const linkError = typeof params.error_description === 'string' ? params.error_description : undefined;
  const [stage, setStage] = useState<Stage>('loading');
  const [problem, setProblem] = useState('');
  const [fromLink, setFromLink] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const confirmRef = useRef<TextInputInstance>(null);

  // Sign in with the code from the email link, or use the current session.
  useEffect(() => {
    let alive = true;
    (async () => {
      if (!supabase) return { stage: 'problem' as const, problem: 'Cloud backup is not available in this version of the app.', link: false };
      const link = takeSignInLink('/password');
      if (link) {
        const res = await sessionFromUrl(link);
        return res.ok ? { stage: 'form' as const, problem: '', link: true } : { stage: 'problem' as const, problem: friendlyAuthError(res.message).text, link: true };
      }
      if (linkError) return { stage: 'problem' as const, problem: friendlyAuthError(linkError).text, link: true };
      if (code) {
        const res = await sessionFromUrl(`${Linking.createURL('password')}?code=${encodeURIComponent(code)}`);
        if (!res.ok) {
          // The code may already have been used by an earlier open of this screen.
          const { data } = await supabase.auth.getSession();
          if (!data.session) return { stage: 'problem' as const, problem: friendlyAuthError(res.message).text, link: true };
        }
        return { stage: 'form' as const, problem: '', link: true };
      }
      const { data } = await supabase.auth.getSession();
      return data.session
        ? { stage: 'form' as const, problem: '', link: false }
        : { stage: 'problem' as const, problem: 'Sign in first, or use "Forgot password?" on the Account tab.', link: false };
    })()
      .then((r) => {
        if (!alive) return;
        setStage(r.stage);
        setProblem(r.problem);
        setFromLink(r.link);
      })
      .catch(() => {
        if (alive) {
          setStage('problem');
          setProblem("Couldn't reach the server. Check your connection and try again.");
        }
      });
    return () => {
      alive = false;
    };
  }, [code, linkError]);

  const save = async () => {
    if (!supabase || busy) return;
    const bad = checkNewPassword(password, confirm);
    if (bad) return setNote(bad);
    setBusy(true);
    setNote('');
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) setNote(friendlyAuthError(error.message).text);
      else setStage('done');
    } catch {
      setNote("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const toAccount = () => router.replace('/account');
  const hint = passwordHint(password);

  return (
    <FormScroll contentContainerStyle={s.page}>
      {stage === 'loading' && (
        <View style={s.center}>
          <ActivityIndicator color={colors.accent} size="large" />
          <Text style={s.body}>Checking your link…</Text>
        </View>
      )}

      {stage === 'problem' && (
        <View style={s.center}>
          <Ionicons name="alert-circle-outline" size={44} color={colors.over} />
          <Text style={s.title}>{fromLink ? 'This link didn’t work' : 'Can’t change the password'}</Text>
          <Text style={[s.body, { textAlign: 'center' }]}>{problem}</Text>
          <Pressable style={s.btn} onPress={toAccount} accessibilityRole="button">
            <Text style={s.btnText}>Go to Account</Text>
          </Pressable>
        </View>
      )}

      {stage === 'form' && (
        <>
          <Ionicons name="key-outline" size={40} color={colors.accent} />
          <Text style={s.title}>{fromLink ? 'Choose a new password' : 'Change your password'}</Text>
          <Text style={s.body}>Use at least 8 characters. You&apos;ll use it to sign in on any phone.</Text>
          <PasswordInput
            placeholder="New password"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="next"
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              setNote('');
            }}
            onSubmitEditing={() => confirmRef.current?.focus()}
            submitBehavior="submit"
          />
          {hint && (
            <View style={s.hintRow}>
              <Ionicons name={hint.good ? 'checkmark-circle' : 'information-circle'} size={15} color={hint.good ? colors.accent : colors.mute} />
              <Text style={[s.small, hint.good && { color: colors.accent }]}>{hint.label}</Text>
            </View>
          )}
          <PasswordInput
            ref={confirmRef}
            placeholder="Confirm new password"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="done"
            value={confirm}
            onChangeText={(v) => {
              setConfirm(v);
              setNote('');
            }}
            onSubmitEditing={save}
            submitBehavior="blurAndSubmit"
          />
          {confirm.length > 0 && confirm !== password && <Text style={s.mismatch}>The passwords don&apos;t match yet.</Text>}
          {note ? <Text style={s.note}>{note}</Text> : null}
          <Pressable style={[s.btn, busy && { opacity: 0.5 }]} disabled={busy} onPress={save} accessibilityRole="button">
            {busy ? <ActivityIndicator color={colors.white} /> : <Text style={s.btnText}>Save new password</Text>}
          </Pressable>
        </>
      )}

      {stage === 'done' && (
        <View style={s.center}>
          <Ionicons name="checkmark-circle" size={48} color={colors.accent} />
          <Text style={s.title}>Password updated</Text>
          <Text style={[s.body, { textAlign: 'center' }]}>{fromLink && isIosBrowser && !isInstalled
              ? 'If you added Snap Macros to your Home Screen, open it there and sign in with your new password.'
              : 'You’re signed in, and your log keeps backing up.'}
          </Text>
          <Pressable style={s.btn} onPress={toAccount} accessibilityRole="button">
            <Text style={s.btnText}>Done</Text>
          </Pressable>
        </View>
      )}
    </FormScroll>
  );
}

const s = themed(() =>
  StyleSheet.create({
    page: { padding: 20, paddingBottom: 40, gap: 12, backgroundColor: colors.bg, flexGrow: 1 },
    center: { alignItems: 'center', gap: 12, paddingTop: 30, alignSelf: 'stretch' },
    title: { fontSize: 22, fontWeight: '800', color: colors.ink },
    body: { color: colors.mute, fontSize: 15, lineHeight: 21 },
    small: { color: colors.mute, fontSize: 13 },
    hintRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -4 },
    mismatch: { color: colors.over, fontSize: 13, marginTop: -4 },
    note: { color: colors.ink, backgroundColor: colors.overSoft, borderRadius: 10, padding: 10 },
    btn: { backgroundColor: colors.accent, borderRadius: 12, height: 50, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
    btnText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  }),
);
