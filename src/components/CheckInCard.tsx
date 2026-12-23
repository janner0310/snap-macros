// The calorie check-in: what the app learned from the log and weigh-ins, and the new target
// to accept or skip. Goals always shows it; Today shows it only when there's a change to suggest.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { checkInText, type CheckIn } from '@/lib/checkin';
import { acceptCheckIn, skipCheckIn } from '@/lib/checkinLoad';
import type { Units } from '@/lib/units';
import { colors, themed } from '@/theme';

type Props = {
  checkIn: CheckIn;
  units: Units;
  /** After the answer is saved: the message to show, or null when skipped. */
  onAnswered: (message: string | null) => void;
};

export function CheckInCard({ checkIn: c, units, onAnswered }: Props) {
  const db = useSQLiteContext();
  const [busy, setBusy] = useState(false);
  const text = checkInText(c, units);
  if (!text) return null;

  const answer = async (yes: boolean) => {
    if (busy || c.status !== 'adjust') return;
    setBusy(true);
    try {
      if (yes) await acceptCheckIn(db, c);
      else await skipCheckIn(db);
      onAnswered(yes ? `Your new target is ${c.to.toLocaleString('en-US')} kcal a day. We'll check again in 2 weeks.` : null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={s.card}>
      <View style={s.head}>
        <View style={s.icon}>
          <Ionicons name={c.status === 'collecting' || c.status === 'waiting' ? 'hourglass-outline' : 'pulse'} size={20} color={colors.accent} />
        </View>
        <Text style={s.title}>{text.title}</Text>
      </View>

      {c.status === 'adjust' && (
        <View style={s.change} accessible accessibilityLabel={`From ${c.from} to ${c.to} calories a day`}>
          <Text style={s.from}>{c.from.toLocaleString('en-US')}</Text>
          <Ionicons name="arrow-forward" size={18} color={colors.mute} />
          <Text style={s.to}>{c.to.toLocaleString('en-US')} kcal</Text>
        </View>
      )}

      <Text style={s.body}>{text.body}</Text>

      {c.status === 'adjust' && (
        <>
          <Text style={s.small}>
            Protein {c.goals.protein} g · Carbs {c.goals.carbs} g · Fat {c.goals.fat} g
          </Text>
          <View style={s.btns}>
            <Pressable style={[s.btn, s.main, busy && { opacity: 0.5 }]} disabled={busy} onPress={() => answer(true)} accessibilityRole="button">
              <Text style={[s.btnText, { color: colors.white }]}>Use {c.to.toLocaleString('en-US')} kcal</Text>
            </Pressable>
            <Pressable style={[s.btn, busy && { opacity: 0.5 }]} disabled={busy} onPress={() => answer(false)} accessibilityRole="button">
              <Text style={s.btnText}>Not now</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const s = themed(() =>
  StyleSheet.create({
    card: { backgroundColor: colors.card, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: colors.line, gap: 10 },
    head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    icon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
    title: { flex: 1, fontSize: 16, fontWeight: '800', color: colors.ink },
    change: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    from: { fontSize: 18, fontWeight: '700', color: colors.mute, fontVariant: ['tabular-nums'] },
    to: { fontSize: 24, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
    body: { fontSize: 14, lineHeight: 20, color: colors.ink },
    small: { fontSize: 13, color: colors.mute },
    btns: { flexDirection: 'row', gap: 8, marginTop: 2 },
    btn: { flex: 1, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft },
    main: { backgroundColor: colors.accent },
    btnText: { fontSize: 14, fontWeight: '700', color: colors.accent },
  }),
);
