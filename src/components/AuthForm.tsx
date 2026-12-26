// Email sign-in on the Account tab: a Sign in / Create account switch, show-password,
// confirm password for new accounts, "Forgot password?" and resending the confirm email.
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Linking from 'expo-linking';
import { useRef, useState, type Ref } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';
import { checkAuth, friendlyAuthError, passwordHint, type AuthAction, type AuthMode } from '@/lib/authForm';
import { isWeb } from '@/lib/browser';
import { authRedirectUrl } from '@/lib/googleAuth';
import { supabase } from '@/lib/supabase';
import { colors, themed } from '@/theme';

type Note = { text: string; kind: 'error' | 'ok'; action?: AuthAction };

export function AuthForm({ disabled }: { disabled?: boolean }) {
  const [mode, setMode] = useState<AuthMode>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const passRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  const switchTo = (m: AuthMode) => {
    setMode(m);
    setNote(null);
    setConfirm('');
  };

  const fail = (message: string) => {
    const f = friendlyAuthError(message);
    setNote({ text: f.text, kind: 'error', action: f.action });
  };

  const submit = async () => {
    if (!supabase || busy) return;
    const problem = checkAuth(mode, { email, password, confirm });
    if (problem) return setNote({ text: problem, kind: 'error' });
    const e = email.trim();
    setBusy(true);
    setNote(null);
    try {
      if (mode === 'in') {
        const { error } = await supabase.auth.signInWithPassword({ email: e, password });
        if (error) fail(error.message);
        else setPassword('');
      } else if (mode === 'up') {
        const { data, error } = await supabase.auth.signUp({ email: e, password, options: { emailRedirectTo: authRedirectUrl() } });
        if (error) fail(error.message);
        // With email confirmation on, Supabase answers an existing address with an empty identity list.
        else if (data.user && data.user.identities?.length === 0) fail('User already registered');
        else if (!data.session) {
          setNote({ text: `Almost done! We sent a link to ${e}. ${isWeb ? 'Open it to confirm your account, then come back here and sign in.' : 'Open it on this phone to confirm your account.'}`, kind: 'ok', action: 'resend' });
          setPassword('');
          setConfirm('');
        } else {
          setPassword('');
          setConfirm('');
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(e, { redirectTo: Linking.createURL('password') });
        if (error) fail(error.message);
        else setNote({ text: `If there's an account for ${e}, a reset link is on its way. ${isWeb ? 'Open it to choose a new password, then come back here and sign in.' : 'Open it on this phone.'}`, kind: 'ok' });
      }
    } catch {
      fail('network');
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (!supabase || busy) return;
    if (checkAuth('forgot', { email, password, confirm })) return setNote({ text: 'Enter your email first.', kind: 'error' });
    setBusy(true);
    try {
      const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: authRedirectUrl() } });
      if (error) fail(error.message);
      else setNote({ text: 'Sent again. Check your inbox and spam folder.', kind: 'ok' });
    } catch {
      fail('network');
    } finally {
      setBusy(false);
    }
  };

  const hint = mode === 'up' ? passwordHint(password) : null;
  const off = disabled || busy;

  return (
    <View style={s.wrap}>
      {mode !== 'forgot' ? (
        <View style={s.seg} accessibilityRole="tablist">
          {(
            [
              ['in', 'Sign in'],
              ['up', 'Create account'],
            ] as const
          ).map(([k, label]) => (
            <Pressable key={k} style={[s.segBtn, mode === k && s.segOn]} onPress={() => switchTo(k)} accessibilityRole="tab" accessibilityState={{ selected: mode === k }}>
              <Text style={[s.segText, mode === k && s.segTextOn]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <View>
          <Text style={s.heading}>Reset your password</Text>
          <Text style={s.small}>Enter your account email and we&apos;ll send you a link to choose a new password.</Text>
        </View>
      )}

      <TextInput
        placeholderTextColor={colors.mute}
        style={s.input}
        placeholder="Email"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType={mode === 'up' ? 'username' : 'emailAddress'}
        keyboardType="email-address"
        returnKeyType={mode === 'forgot' ? 'send' : 'next'}
        value={email}
        onChangeText={setEmail}
        onSubmitEditing={() => (mode === 'forgot' ? submit() : passRef.current?.focus())}
        submitBehavior={mode === 'forgot' ? 'blurAndSubmit' : 'submit'}
        accessibilityLabel="Email"
      />

      {mode !== 'forgot' && (
        <PasswordInput
          ref={passRef}
          placeholder={mode === 'up' ? 'Create a password' : 'Password'}
          autoComplete={mode === 'up' ? 'new-password' : 'current-password'}
          textContentType={mode === 'up' ? 'newPassword' : 'password'}
          returnKeyType={mode === 'up' ? 'next' : 'go'}
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={() => (mode === 'up' ? confirmRef.current?.focus() : submit())}
          submitBehavior={mode === 'up' ? 'submit' : 'blurAndSubmit'}
        />
      )}
      {hint && (
        <View style={s.hintRow}>
          <Ionicons name={hint.good ? 'checkmark-circle' : 'information-circle'} size={15} color={hint.good ? colors.accent : colors.mute} />
          <Text style={[s.small, hint.good && { color: colors.accent }]}>{hint.label}</Text>
        </View>
      )}
      {mode === 'up' && (
        <PasswordInput
          ref={confirmRef}
          placeholder="Confirm password"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          value={confirm}
          onChangeText={setConfirm}
          onSubmitEditing={submit}
          submitBehavior="blurAndSubmit"
        />
      )}
      {mode === 'up' && confirm.length > 0 && confirm !== password && <Text style={s.mismatch}>The passwords don&apos;t match yet.</Text>}

      {note && (
        <View style={[s.note, note.kind === 'ok' && s.noteOk]} accessibilityLiveRegion="polite">
          <Text style={s.noteText}>{note.text}</Text>
          {note.action === 'resend' && <LinkText text="Resend the confirmation email" onPress={resend} />}
          {note.action === 'reset' && <LinkText text="Forgot your password?" onPress={() => switchTo('forgot')} />}
          {note.action === 'signin' && <LinkText text="Go to Sign in" onPress={() => switchTo('in')} />}
        </View>
      )}

      <Pressable style={[s.btn, off && { opacity: 0.5 }]} disabled={off} onPress={submit} accessibilityRole="button">
        {busy ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <Text style={s.btnText}>{mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create account' : 'Send reset link'}</Text>
        )}
      </Pressable>

      {mode === 'in' && <LinkText text="Forgot password?" onPress={() => switchTo('forgot')} center />}
      {mode === 'forgot' && <LinkText text="Back to Sign in" onPress={() => switchTo('in')} center />}
    </View>
  );
}

function PasswordInput({ ref, ...props }: TextInputProps & { ref?: Ref<TextInputInstance> }) {
  const [show, setShow] = useState(false);
  return (
    <View style={s.passWrap}>
      <TextInput
        ref={ref}
        placeholderTextColor={colors.mute}
        style={[s.input, s.passInput]}
        secureTextEntry={!show}
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel={typeof props.placeholder === 'string' ? props.placeholder : 'Password'}
        {...props}
      />
      <Pressable
        style={s.eye}
        onPress={() => setShow(!show)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={show ? 'Hide password' : 'Show password'}
      >
        <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={22} color={colors.mute} />
      </Pressable>
    </View>
  );
}

export { PasswordInput };

function LinkText({ text, onPress, center }: { text: string; onPress: () => void; center?: boolean }) {
  return (
    <Pressable onPress={onPress} hitSlop={6} accessibilityRole="button" style={center && { alignSelf: 'center', paddingVertical: 6 }}>
      <Text style={s.link}>{text}</Text>
    </Pressable>
  );
}

const s = themed(() =>
  StyleSheet.create({
    wrap: { gap: 10 },
    seg: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: 12, padding: 3, gap: 3, borderWidth: 1, borderColor: colors.line },
    segBtn: { flex: 1, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    segOn: { backgroundColor: colors.accentSoft },
    segText: { fontSize: 14, fontWeight: '700', color: colors.mute },
    segTextOn: { color: colors.accent },
    heading: { fontSize: 17, fontWeight: '800', color: colors.ink, marginBottom: 2 },
    input: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, height: 48, paddingHorizontal: 12, fontSize: 16, color: colors.ink, backgroundColor: colors.card },
    passWrap: { justifyContent: 'center' },
    passInput: { paddingRight: 48 },
    eye: { position: 'absolute', right: 6, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    hintRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -4 },
    small: { color: colors.mute, fontSize: 13 },
    mismatch: { color: colors.over, fontSize: 13, marginTop: -4 },
    note: { backgroundColor: colors.overSoft, borderRadius: 10, padding: 10, gap: 6 },
    noteOk: { backgroundColor: colors.accentSoft },
    noteText: { color: colors.ink },
    link: { color: colors.accent, fontWeight: '700' },
    btn: { backgroundColor: colors.accent, borderRadius: 12, height: 50, alignItems: 'center', justifyContent: 'center' },
    btnText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  }),
);
