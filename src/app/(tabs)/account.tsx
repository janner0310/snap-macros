import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AboutYou } from '@/components/AboutYou';
import { AuthForm } from '@/components/AuthForm';
import { HabitLinks } from '@/components/HabitLinks';
import { confirmDestructive } from '@/lib/confirm';
import { signInWithGoogle } from '@/lib/googleAuth';
import { cloudConfigured, supabase } from '@/lib/supabase';
import { syncNow, useSyncStatus } from '@/lib/sync';
import { colors, themed } from '@/theme';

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
  const [deleting, setDeleting] = useState(false);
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
      <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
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
      </ScrollView>
    );
  }

  const client = supabase;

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
    const go = async () => {
      await client.auth.signOut();
      setNote('Signed out. Your log is still on this phone.');
    };
    if (Platform.OS === 'web') return void go();
    Alert.alert('Sign out?', 'Your log stays on this phone. Changes made while signed out back up the next time you sign in.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: go },
    ]);
  };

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
      <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
        <AboutYou />
        <HabitLinks />
        <Ionicons name="cloud-upload-outline" size={48} color={colors.accent} />
        <Text style={s.title}>Back up your log</Text>
        <Text style={s.body}>Sign in to back up your food log, goals and scanned products, and sync them across your phones.</Text>
        <Pressable
          style={[s.btn, s.google, googleBusy && { opacity: 0.5 }]}
          disabled={googleBusy}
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
        <AuthForm disabled={googleBusy} />
        {note && <Text style={s.note}>{note}</Text>}
      {sync.needsSchemaUpdate && (
        <Text style={s.note}>
          Your cloud database needs an update to back up fiber, sugar and sodium. Run supabase/schema.sql again in the Supabase SQL Editor. Everything else is backing up normally.
        </Text>
      )}
        <Text style={s.small}>Your log keeps working offline either way.</Text>
      </ScrollView>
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
    <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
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
    </ScrollView>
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
