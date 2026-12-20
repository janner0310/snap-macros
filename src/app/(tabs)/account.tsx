import Ionicons from '@expo/vector-icons/Ionicons';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { AboutYou } from '@/components/AboutYou';
import { HabitLinks } from '@/components/HabitLinks';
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
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  if (!cloudConfigured || !supabase) {
    return (
      <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
        <AboutYou />
        <HabitLinks />
        <Ionicons name="cloud-outline" size={48} color={colors.accent} />
        <Text style={s.title}>Cloud backup isn&apos;t set up</Text>
        <Text style={s.body}>Your log is saved on this phone. To back it up and sync it across phones:</Text>
        <Text style={s.step}>1. Create a free project at supabase.com.</Text>
        <Text style={s.step}>2. In its SQL Editor, run the script in supabase/schema.sql from this project.</Text>
        <Text style={s.step}>3. Add the project URL and publishable key to .env.local (see .env.example), then restart Expo.</Text>
      </ScrollView>
    );
  }

  const client = supabase;

  const auth = async (mode: 'in' | 'up') => {
    const e = email.trim();
    if (!e || password.length < 6) {
      setNote('Enter your email and a password of at least 6 characters.');
      return;
    }
    setBusy(true);
    setNote(null);
    try {
      if (mode === 'in') {
        const { error } = await client.auth.signInWithPassword({ email: e, password });
        if (error) setNote(error.message);
        else setPassword('');
      } else {
        const { data, error } = await client.auth.signUp({ email: e, password });
        if (error) setNote(error.message);
        else if (!data.session) setNote('Account created. Check your email to confirm it, then sign in here.');
        else setPassword('');
      }
    } catch {
      setNote("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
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

  if (sync.state === 'signed_out' || !sync.email) {
    return (
      <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
        <AboutYou />
        <HabitLinks />
        <Ionicons name="cloud-upload-outline" size={48} color={colors.accent} />
        <Text style={s.title}>Back up your log</Text>
        <Text style={s.body}>Sign in to back up your food log, goals and scanned products, and sync them across your phones.</Text>
        <Pressable
          style={[s.btn, s.google, (busy || googleBusy) && { opacity: 0.5 }]}
          disabled={busy || googleBusy}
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
        <TextInput placeholderTextColor={colors.mute}
          style={s.input}
          placeholder="Email"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput placeholderTextColor={colors.mute} style={s.input} placeholder="Password" secureTextEntry autoComplete="password" value={password} onChangeText={setPassword} />
        {note && <Text style={s.note}>{note}</Text>}
      {sync.needsSchemaUpdate && (
        <Text style={s.note}>
          Your cloud database needs an update to back up fiber, sugar and sodium. Run supabase/schema.sql again in the Supabase SQL Editor. Everything else is backing up normally.
        </Text>
      )}
        <Pressable style={[s.btn, busy && { opacity: 0.5 }]} disabled={busy || googleBusy} onPress={() => auth('in')}>
          {busy ? <ActivityIndicator color={colors.white} /> : <Text style={s.btnText}>Sign in</Text>}
        </Pressable>
        <Pressable style={[s.btn, s.btnSec, busy && { opacity: 0.5 }]} disabled={busy || googleBusy} onPress={() => auth('up')}>
          <Text style={[s.btnText, { color: colors.ink }]}>Create account</Text>
        </Pressable>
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
    </ScrollView>
  );
}

const s = themed(() =>
  StyleSheet.create({
    page: { padding: 20, paddingBottom: 40, alignItems: 'stretch', gap: 10 },
    title: { fontSize: 22, fontWeight: '800', color: colors.ink, marginTop: 4 },
    body: { color: colors.mute, fontSize: 15 },
    step: { color: colors.ink, fontSize: 15 },
    input: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, height: 48, paddingHorizontal: 12, fontSize: 16, color: colors.ink },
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
  }),
);
