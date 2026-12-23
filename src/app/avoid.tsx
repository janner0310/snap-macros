// "Foods I avoid": what suggestions should leave out, for diet, faith or allergies. Saves on tap.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AVOID, type Avoid } from '@/data/contains';
import { getAvoid, saveAvoid } from '@/db';
import { colors, themed } from '@/theme';

export default function FoodsIAvoid() {
  const db = useSQLiteContext();
  const [avoid, setAvoid] = useState<Avoid[] | null>(null);

  useEffect(() => {
    let alive = true;
    getAvoid(db).then((a) => alive && setAvoid(a));
    return () => {
      alive = false;
    };
  }, [db]);

  if (!avoid) return <ActivityIndicator style={{ marginTop: 40 }} color={colors.accent} />;

  const flip = (k: Avoid) => {
    const next = avoid.includes(k) ? avoid.filter((x) => x !== k) : [...avoid, k];
    setAvoid(next);
    saveAvoid(db, next);
  };
  const group = (kind: 'diet' | 'allergy') => (
    <View style={s.list}>
      {AVOID.filter((a) => a.kind === kind).map((a, i) => {
        // "All meat" already covers pork and beef.
        const covered = (a.key === 'pork' || a.key === 'beef') && avoid.includes('meat');
        const on = covered || avoid.includes(a.key);
        return (
          <Pressable
            key={a.key}
            style={({ pressed }) => [s.row, i > 0 && s.line, pressed && { opacity: 0.6 }]}
            onPress={() => flip(a.key)}
            disabled={covered}
            accessibilityRole="checkbox"
            aria-checked={on}
            aria-disabled={covered}
            accessibilityLabel={`Avoid ${a.label.toLowerCase()}`}
          >
            <View style={{ flex: 1 }}>
              <Text style={s.label}>{a.label}</Text>
              {a.detail && <Text style={s.small}>{a.detail}</Text>}
            </View>
            <Ionicons name={on ? 'checkbox' : 'square-outline'} size={24} color={on ? colors.accent : colors.mute} style={covered && { opacity: 0.5 }} />
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <ScrollView contentContainerStyle={s.page}>
      <Text style={s.intro}>&quot;What fits my macros?&quot; leaves out foods with anything you tick. The AI coach is told too.</Text>
      <Text style={s.section}>I don&apos;t eat</Text>
      {group('diet')}
      <Text style={s.section}>Allergies, or just not for me</Text>
      {group('allergy')}
      <View style={s.warn}>
        <Text style={s.warnTitle}>If you have an allergy, always check</Text>
        <Text style={s.warnText}>
          We go by typical recipes and can&apos;t know every brand, sauce or kitchen. Read the label or ask the cook, especially when eating out. &quot;No pork&quot; doesn&apos;t mean halal, and bread can be made with lard.
        </Text>
      </View>
      <Text style={s.small}>Search still shows every food, so you can log anything you eat.</Text>
    </ScrollView>
  );
}

const s = themed(() =>
  StyleSheet.create({
    page: { padding: 16, paddingBottom: 40, backgroundColor: colors.bg, flexGrow: 1 },
    intro: { fontSize: 14, color: colors.ink, lineHeight: 20, marginBottom: 12 },
    section: { fontSize: 16, fontWeight: '800', color: colors.ink, marginTop: 6, marginBottom: 8 },
    list: { backgroundColor: colors.card, borderRadius: 18, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.line, marginBottom: 14 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingVertical: 8 },
    line: { borderTopWidth: 1, borderTopColor: colors.line },
    label: { fontSize: 15, fontWeight: '700', color: colors.ink },
    small: { fontSize: 13, color: colors.mute, marginTop: 2, lineHeight: 18 },
    warn: { backgroundColor: colors.note, borderRadius: 16, padding: 14, marginBottom: 12 },
    warnTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
    warnText: { fontSize: 14, color: colors.ink, marginTop: 4, lineHeight: 20 },
  }),
);
