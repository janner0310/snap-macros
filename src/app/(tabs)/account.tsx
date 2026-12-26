import Ionicons from '@expo/vector-icons/Ionicons';
import * as AppleAuthentication from 'expo-apple-authentication';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { FormScroll } from '@/components/Keyboard';
import { AboutYou } from '@/components/AboutYou';
import { AuthForm } from '@/components/AuthForm';
import { appleAvailable, signInWithApple } from '@/lib/appleAuth';
import { HabitLinks } from '@/components/HabitLinks';
import { confirmDestructive } from '@/lib/confirm';
import { signInWithGoogle } from '@/lib/googleAuth';
import { cloudConfigured, supabase } from '@/lib/supabase';
import { unsyncedCount, wipeLocalData } from '@/lib/localData';
import { chooseForAccount, localDataChanged, syncNow, useSyncStatus } from '@/lib/sync';
import { colors, themed, themeName } from '@/theme';

const ago = (t: number | null) => {
  if (!t) return 'not yet';
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  return new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
};

export default function Account() {
  const db = useSQLiteContext();
  const sync = useSyncStatus();
  const [googleBusy, setGoogleBusy] = useState(false);
  const [appleBusy, setAppleBusy] = useState(false);
  // Sign in with Apple shows only on iPhones that support it.
  const [apple, setApple] = useState(false);
  useEffect(() => {
    let alive = true;
    appleAvailable().then((ok) => {
      if (alive) setApple(ok);
    });
    return () => {
      alive = false;
    };
  }, []);
  const [deleting, setDeleting] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  // Which sign-in methods this account has (to offer Change password for email accounts).
  const [providers, setProviders] = useState<string[]>([]);

  useEffect(() => {
    let alive = true;
    supabase?.auth.getSession().then(({ data }) => {
      if (alive) setProviders((data.session?.user.app_metadata.providers as string[] | undefined) ?? []);
    });
    return () => {
      alive = false;
    };
  }, [sync.email]);

  if (!cloudConfigured || !supabase) {
    return (
      <FormScroll contentContainerStyle={s.page}>
        <AboutYou />
        <HabitLinks />
        <Ionicons name="cloud-outline" size={48} color={colors.accent} />
        <Text style={s.title}>Cloud backup isn&apos;t available</Text>
        <Text style={s.body}>Your log is saved on this phone and keeps working offline.</Text>
        {__DEV__ && (
          <>
            <Text style={s.body}>For developers, to turn on backup and sync:</Text>
            <Text style={s.step}>1. Create a free project at supabase.com.</Text>
            <Text style={s.step}>2. In its SQL Editor, run the script in supabase/schema.sql from this project.</Text>
            <Text style={s.step}>3. Add the project URL and publishable key to .env.local (see .env.example), then restart Expo. For a cloud build, also run: npx eas-cli env:push --path .env.local</Text>
          </>
        )}
      </FormScroll>
    );
  }

  const client = supabase;

  const appleSignIn = async () => {
    setAppleBusy(true);
    setNote(null);
    try {
      const res = await signInWithApple();
      if (!res.ok && !res.cancelled) setNote(res.message);
    } catch {
      setNote("Couldn't reach Apple. Check your connection and try again.");
    } finally {
      setAppleBusy(false);
    }
  };

  const google = async () => {
    setGoogleBusy(true);
    setNote(null);
    try {
      const res = await signInWithGoogle();
      if (!res.ok && !res.cancelled) setNote(res.message);
    } catch {
      setNote("Couldn't reach Google. Check your connection and try again.");
    } finally {
      setGoogleBusy(false);
    }
  };

  const signOut = () => {
    const keep = async () => {
      await client.auth.signOut();
      setNote('Signed out. Your log is still on this phone.');
    };
    // For a shared phone: back up what's left, then take the log off this phone.
    const remove = async () => {
      await syncNow(db);
      const left = await unsyncedCount(db);
      const go = async () => {
        await client.auth.signOut();
        await wipeLocalData(db);
        localDataChanged();
        setNote('Signed out and removed your log from this phone. Sign in again to get it back.');
      };
      if (!left) return go();
      confirmDestructive(
        'Some changes aren’t backed up',
        `${left} change${left === 1 ? '' : 's'} on this phone haven’t reached the cloud yet (no connection?). Removing the log now loses them.`,
        'Remove anyway',
        go,
      );
    };
    // Alert buttons don't work in a browser, so ask with two yes/no questions there.
    if (Platform.OS === 'web') {
      if (!window.confirm('Sign out of Snap Macros?')) return;
      const off = window.confirm('Also remove your log from this browser? Choose this if other people use it. Your log is backed up and comes back when you sign in.\n\nOK = remove it\nCancel = keep it here');
      return void (off ? remove() : keep());
    }
    Alert.alert('Sign out?', 'Keep your log on this phone, or remove it if other people use this phone. It’s backed up either way and comes back when you sign in.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove from phone', style: 'destructive', onPress: () => void remove() },
      { text: 'Keep on phone', onPress: () => void keep() },
    ]);
  };

  /** Shared phone: a different account signed in while another account's log is here. */
  const choose = async (keepLog: boolean) => {
    setChoosing(true);
    try {
      await chooseForAccount(db, keepLog);
    } finally {
      setChoosing(false);
    }
  };
  const startFresh = () =>
    confirmDestructive(
      'Start fresh?',
      'This removes the food log, goals, weigh-ins and photos now on this phone and loads your account’s own data. If that log belongs to someone else, it’s still in their account.',
      'Remove and start fresh',
      () => void choose(false),
    );

  const deleteAccount = () =>
    confirmDestructive(
      'Delete your account?',
      'This deletes your Snap Macros account and everything backed up to the cloud. It can’t be undone. Your log stays on this phone, and you can make a new account later.',
      'Delete account',
      async () => {
        setDeleting(true);
        setNote(null);
        try {
          const { error } = await client.rpc('delete_my_account');
          if (error) {
            setNote(
              /delete_my_account|function|PGRST202/i.test(error.message + (error.code ?? ''))
                ? 'Account deletion isn’t set up on the server yet. Run supabase/schema.sql again in the Supabase SQL Editor, then try again.'
                : `Couldn’t delete the account: ${error.message}`,
            );
            return;
          }
          await client.auth.signOut({ scope: 'local' });
          setNote('Your account and cloud backup are deleted. Your log is still on this phone.');
        } catch {
          setNote("Couldn't reach the server. Check your connection and try again.");
        } finally {
          setDeleting(false);
        }
      },
    );

  if (sync.state === 'signed_out' || !sync.email) {
    return (
      <FormScroll contentContainerStyle={s.page}>
        <AboutYou />
        <HabitLinks />
        <Ionicons name="cloud-upload-outline" size={48} color={colors.accent} />
        <Text style={s.title}>Back up your log</Text>
        <Text style={s.body}>Sign in to back up your food log, goals and scanned products, and sync them across your phones.</Text>
        {apple && (
          <View style={(appleBusy || googleBusy) && { opacity: 0.5 }} pointerEvents={appleBusy || googleBusy ? 'none' : 'auto'}>
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={themeName() === 'dark' ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={12}
              style={s.apple}
              onPress={appleSignIn}
            />
          </View>
        )}
        <Pressable
          style={[s.btn, s.google, (googleBusy || appleBusy) && { opacity: 0.5 }]}
          disabled={googleBusy || appleBusy}
          onPress={google}
          accessibilityRole="button"
          accessibilityLabel="Continue with Google">
          {googleBusy ? (
            <ActivityIndicator color={colors.ink} />
          ) : (
            <>
              <Ionicons name="logo-google" size={20} color="#4285F4" />
              <Text style={[s.btnText, { color: colors.ink }]}>Continue with Google</Text>
            </>
          )}
        </Pressable>
        <View style={s.or}>
          <View style={s.orLine} />
          <Text style={s.orText}>or use email</Text>
          <View style={s.orLine} />
        </View>
        <AuthForm disabled={googleBusy || appleBusy} />
        {note && <Text style={s.note}>{note}</Text>}
      {sync.needsSchemaUpdate && (
        <Text style={s.note}>
          Your cloud database needs an update to back up fiber, sugar and sodium. Run supabase/schema.sql again in the Supabase SQL Editor. Everything else is backing up normally.
        </Text>
      )}
        <Text style={s.small}>Your log keeps working offline either way.</Text>
      </FormScroll>
    );
  }

  if (sync.state === 'choose') {
    return (
      <FormScroll contentContainerStyle={s.page}>
        <Ionicons name="people-outline" size={48} color={colors.accent} />
        <Text style={s.title}>This phone has another account&apos;s log</Text>
        <Text style={s.body}>
          You&apos;re signed in as {sync.email}, but the log on this phone was last backed up to a different account. Nothing has been
          uploaded yet. What should happen to it?
        </Text>
        <Pressable style={[s.btn, choosing && { opacity: 0.5 }]} disabled={choosing} onPress={startFresh} accessibilityRole="button">
          {choosing ? <ActivityIndicator color={colors.white} /> : <Text style={s.btnText}>Start fresh with my account</Text>}
        </Pressable>
        <Text style={s.small}>Best if someone else used this phone before. Their log stays safe in their own account.</Text>
        <Pressable style={[s.btn, s.btnSec, choosing && { opacity: 0.5 }]} disabled={choosing} onPress={() => void choose(true)} accessibilityRole="button">
          <Text style={[s.btnText, { color: colors.ink }]}>Add it to my account</Text>
        </Pressable>
        <Text style={s.small}>Only if the log on this phone is yours (for example, from your other account).</Text>
        <Pressable style={[s.btn, s.btnSec]} disabled={choosing} onPress={() => void client.auth.signOut()} accessibilityRole="button">
          <Text style={[s.btnText, { color: colors.ink }]}>Sign out</Text>
        </Pressable>
      </FormScroll>
    );
  }

  const label =
    sync.state === 'syncing'
      ? 'Syncing…'
      : sync.state === 'offline'
        ? "Offline. Changes will back up when you're connected."
        : sync.state === 'error'
          ? `Sync problem: ${sync.message}`
          : `Backed up ${ago(sync.lastSync)}`;

  return (
    <FormScroll contentContainerStyle={s.page}>
      <AboutYou />
      <HabitLinks />
      <Ionicons name={sync.state === 'error' ? 'cloud-offline' : 'cloud-done'} size={48} color={sync.state === 'error' ? colors.over : colors.accent} />
      <Text style={s.title}>Cloud backup is on</Text>
      <Text style={s.body}>Signed in as {sync.email}</Text>
      <View style={[s.status, sync.state === 'error' && { backgroundColor: colors.overSoft }]}>
        {sync.state === 'syncing' && <ActivityIndicator color={colors.accent} />}
        <Text style={s.statusText}>{label}</Text>
      </View>
      <Pressable style={[s.btn, sync.state === 'syncing' && { opacity: 0.5 }]} disabled={sync.state === 'syncing'} onPress={() => syncNow(db)}>
        <Text style={s.btnText}>Sync now</Text>
      </Pressable>
      <Pressable style={[s.btn, s.btnSec]} onPress={signOut}>
        <Text style={[s.btnText, { color: colors.ink }]}>Sign out</Text>
      </Pressable>
      {note && <Text style={s.note}>{note}</Text>}
      <Text style={s.small}>Your food log, goals and scanned products sync automatically a few seconds after each change.</Text>
      <View style={s.manage}>
        {providers.includes('email') && (
          <Pressable style={s.manageRow} onPress={() => router.push('/password')} accessibilityRole="button">
            <Ionicons name="key-outline" size={18} color={colors.ink} />
            <Text style={s.manageText}>Change password</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.mute} />
          </Pressable>
        )}
        <Pressable style={[s.manageRow, deleting && { opacity: 0.5 }]} disabled={deleting} onPress={deleteAccount} accessibilityRole="button">
          <Ionicons name="trash-outline" size={18} color={colors.over} />
          <Text style={[s.manageText, { color: colors.over }]}>Delete account</Text>
          {deleting ? <ActivityIndicator color={colors.over} /> : <Ionicons name="chevron-forward" size={18} color={colors.mute} />}
        </Pressable>
      </View>
    </FormScroll>
  );
}

const s = themed(() =>
  StyleSheet.create({
    page: { padding: 20, paddingBottom: 40, alignItems: 'stretch', gap: 10 },
    title: { fontSize: 22, fontWeight: '800', color: colors.ink, marginTop: 4 },
    body: { color: colors.mute, fontSize: 15 },
    step: { color: colors.ink, fontSize: 15 },
    note: { color: colors.ink, backgroundColor: colors.note, borderRadius: 10, padding: 10 },
    btn: { backgroundColor: colors.accent, borderRadius: 12, height: 50, alignItems: 'center', justifyContent: 'center' },
    apple: { height: 50, width: '100%' },
    google: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', gap: 10 },
    or: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 4 },
    orLine: { flex: 1, height: 1, backgroundColor: colors.line },
    orText: { color: colors.mute, fontSize: 13 },
    btnSec: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
    btnText: { color: colors.white, fontSize: 16, fontWeight: '700' },
    small: { color: colors.mute, fontSize: 13 },
    status: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: 12, padding: 14 },
    statusText: { color: colors.ink, fontWeight: '600', flex: 1 },
    manage: { marginTop: 14, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14 },
    manageRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14 },
    manageText: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink },
  }),
);
