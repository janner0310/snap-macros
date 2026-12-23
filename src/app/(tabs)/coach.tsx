// AI coach chat. It sees a summary of today's log, recent days, goals, weight and supplements.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SignInButton } from '@/components/SignInButton';
import { aiErrorMessage, type AiError } from '@/lib/ai';
import { aiReady } from '@/lib/aiCall';
import { cloudConfigured } from '@/lib/supabase';
import { useSyncStatus } from '@/lib/sync';
import { askCoach } from '@/lib/coachAi';
import { getChat, nextMsgId, setChat, type Msg } from '@/lib/coachChat';
import { colors, themed } from '@/theme';


const coachError = (e: AiError, detail?: string) =>
  e === 'no_key'
    ? __DEV__
      ? aiErrorMessage('no_key')
      : 'The coach isn’t available right now.'
    : e === 'blocked'
      ? 'The AI declined to answer that. Try asking another way.'
      : e === 'bad_response'
        ? "The coach's answer didn't come through. Try again."
        : aiErrorMessage(e, detail);

const STARTERS = [
  'How am I doing today?',
  'What should I eat for my next meal?',
  'High-protein Filipino foods I can buy cheap?',
  'How was my week?',
  'When should I take creatine?',
];

export default function Coach() {
  useSyncStatus(); // redraw when sign-in changes, since the coach needs an account
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [msgs, setMsgs] = useState<Msg[]>(getChat);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const list = useRef<FlatList<Msg>>(null);

  const update = (next: Msg[]) => {
    setChat(next);
    setMsgs(next);
  };

  const send = async (raw: string) => {
    const q = raw.trim();
    if (!q || busy) return;
    const mine: Msg = { id: nextMsgId(), role: 'user', text: q };
    // Failed replies aren't sent back to the model.
    const history = [...msgs.filter((m) => !m.error), mine];
    update([...msgs, mine]);
    setText('');
    setBusy(true);
    try {
      const r = await askCoach(db, history);
      const reply: Msg = r.ok
        ? { id: nextMsgId(), role: 'model', text: r.text }
        : { id: nextMsgId(), role: 'model', text: coachError(r.error, r.detail), error: true };
      update([...getChat(), reply]);
    } finally {
      setBusy(false);
    }
  };

  const empty = msgs.length === 0;
  const needsSignIn = cloudConfigured && !aiReady();

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[s.header, { paddingTop: insets.top + 10 }]}>
        <View style={s.avatar}>
          <Ionicons name="sparkles" size={18} color={colors.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>Coach</Text>
          <Text style={s.sub}>Knows your log, goals and supplements</Text>
        </View>
        {!empty && (
          <Pressable style={s.newChat} onPress={() => update([])} disabled={busy} accessibilityLabel="Start a new chat">
            <Ionicons name="refresh" size={16} color={colors.accent} />
            <Text style={s.newChatText}>New</Text>
          </Pressable>
        )}
      </View>

      <FlatList
        ref={list}
        data={msgs}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 8, flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={
          <View style={s.hello}>
            <Text style={s.helloEmoji}>👋</Text>
            <Text style={s.helloTitle}>Hi! I&apos;m your coach.</Text>
            <Text style={s.helloText}>
              Ask me about food, macros, supplements or your progress. I look at what you logged today, your last 7 days, your goal and
              your supplements before answering.
            </Text>
            {!aiReady() && <Text style={s.warn}>{cloudConfigured ? aiErrorMessage('signin') : coachError('no_key')}</Text>}
            {needsSignIn && <SignInButton />}
            <View style={s.starters}>
              {STARTERS.map((q) => (
                <Pressable key={q} style={({ pressed }) => [s.starter, pressed && { opacity: 0.7 }]} onPress={() => send(q)} disabled={busy}>
                  <Text style={s.starterText}>{q}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <View style={[s.bubble, item.role === 'user' ? s.mine : s.theirs, item.error && s.errorBubble]}>
            <Text style={[s.bubbleText, item.role === 'user' && { color: colors.white }]}>{item.text}</Text>
          </View>
        )}
        ListFooterComponent={
          busy ? (
            <View style={[s.bubble, s.theirs, s.thinking]}>
              <ActivityIndicator size="small" color={colors.accent} />
              <Text style={s.thinkingText}>Thinking…</Text>
            </View>
          ) : !empty && needsSignIn ? (
            <SignInButton />
          ) : undefined
        }
      />

      <View style={s.bar}>
        <TextInput placeholderTextColor={colors.mute}
          style={s.input}
          placeholder="Ask your coach…"
          value={text}
          onChangeText={setText}
          multiline
          maxLength={1000}
          accessibilityLabel="Message to coach"
        />
        <Pressable
          style={[s.send, (!text.trim() || busy) && { opacity: 0.4 }]}
          disabled={!text.trim() || busy}
          onPress={() => send(text)}
          accessibilityLabel="Send"
        >
          <Ionicons name="arrow-up" size={20} color={colors.white} />
        </Pressable>
      </View>
      <Text style={s.foot}>General guidance, not medical advice. A summary of your log is sent to Google Gemini to answer.</Text>
    </KeyboardAvoidingView>
  );
}

const s = themed(() =>
  StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 10 },
    avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
    title: { fontSize: 22, fontWeight: '800', color: colors.ink },
    sub: { fontSize: 12, color: colors.mute },
    newChat: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.accentSoft, borderRadius: 16, paddingHorizontal: 12, height: 32 },
    newChatText: { color: colors.accent, fontWeight: '700', fontSize: 13 },
    hello: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 20 },
    helloEmoji: { fontSize: 40 },
    helloTitle: { fontSize: 20, fontWeight: '800', color: colors.ink, marginTop: 6 },
    helloText: { color: colors.mute, textAlign: 'center', marginTop: 6, lineHeight: 20, paddingHorizontal: 8 },
    warn: { color: colors.over, textAlign: 'center', marginTop: 10, fontWeight: '600' },
    starters: { alignSelf: 'stretch', gap: 8, marginTop: 18 },
    starter: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14 },
    starterText: { color: colors.ink, fontWeight: '600' },
    bubble: { maxWidth: '86%', borderRadius: 18, paddingVertical: 10, paddingHorizontal: 14, marginBottom: 8 },
    mine: { alignSelf: 'flex-end', backgroundColor: colors.accent, borderBottomRightRadius: 6 },
    theirs: { alignSelf: 'flex-start', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderBottomLeftRadius: 6 },
    errorBubble: { backgroundColor: colors.overSoft, borderColor: colors.overSoft },
    bubbleText: { color: colors.ink, fontSize: 15, lineHeight: 21 },
    thinking: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    thinkingText: { color: colors.mute },
    bar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bg },
    input: {
      flex: 1,
      minHeight: 44,
      maxHeight: 120,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.card,
      borderRadius: 22,
      paddingHorizontal: 16,
      paddingTop: 11,
      paddingBottom: 11,
      fontSize: 16,
      color: colors.ink,
    },
    send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
    foot: { fontSize: 11, color: colors.mute, textAlign: 'center', paddingHorizontal: 16, paddingVertical: 6 },
  }),
);
