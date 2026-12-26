// Account rows: Settings, body tracking, Reminders and the water goal.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getMe, getProfile, getWaterPrefs } from '@/db';
import { remindersSupported } from '@/lib/notify';
import { KINDS } from '@/lib/reminders';
import { getReminders } from '@/lib/remindersLoad';
import { showWater } from '@/lib/water';
import { colors, themed } from '@/theme';

export function HabitLinks() {
  const db = useSQLiteContext();
  const [on, setOn] = useState(0);
  const [water, setWater] = useState('');

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      Promise.all([getReminders(db), getProfile(db), getMe(db)]).then(async ([r, p, me]) => {
        const w = await getWaterPrefs(db, p?.weightKg);
        if (!alive) return;
        setOn(KINDS.filter((k) => r.on[k]).length);
        setWater(showWater(w.goalMl, me.units));
      });
      return () => {
        alive = false;
      };
    }, [db]),
  );

  return (
    <View style={s.card}>
      <Row icon="settings" color={colors.ink} bg={colors.bg} title="Settings" detail="Theme, units, gym days" onPress={() => router.push('/settings')} />
      <View style={s.divider} />
      <Row icon="body" color={colors.fat} bg={colors.fatSoft} title="Body" detail="Measurements, photos" onPress={() => router.push('/body')} />
      <View style={s.divider} />
      <Row
        icon="notifications"
        color={colors.accent}
        bg={colors.accentSoft}
        title="Reminders"
        detail={!remindersSupported ? 'Not in the web version' : on ? `${on} on` : 'Off'}
        onPress={() => router.push('/reminders')}
      />
      <View style={s.divider} />
      <Row icon="water" color={colors.protein} bg={colors.proteinSoft} title="Water goal" detail={water ? `${water} a day` : ''} onPress={() => router.push('/water')} />
    </View>
  );
}

type IconName = ComponentProps<typeof Ionicons>['name'];

function Row({ icon, color, bg, title, detail, onPress }: { icon: IconName; color: string; bg: string; title: string; detail: string; onPress: () => void }) {
  return (
    <Pressable style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}, ${detail}`}>
      <View style={[s.icon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={s.title}>{title}</Text>
      <Text style={s.detail}>{detail}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.mute} />
    </Pressable>
  );
}

const s = themed(() =>
  StyleSheet.create({
    card: { backgroundColor: colors.card, borderRadius: 18, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 4, marginBottom: 14 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
    icon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
    title: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink },
    detail: { fontSize: 14, color: colors.mute },
    divider: { height: 1, backgroundColor: colors.line },
  }),
);
