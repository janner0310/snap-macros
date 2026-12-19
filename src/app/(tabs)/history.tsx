import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { dailyTotals, DEFAULT_GOALS, getGoals, type DayTotal, type Goals } from '@/db';
import { dayLabel, r0 } from '@/lib/dates';
import { useSyncStatus } from '@/lib/sync';
import { colors } from '@/theme';

export default function History() {
  const db = useSQLiteContext();
  const [days, setDays] = useState<DayTotal[]>([]);
  const [goals, setGoals] = useState<Goals>(DEFAULT_GOALS);
  const { dataVersion } = useSyncStatus(); // reload when a sync brings in changes

  useFocusEffect(
    useCallback(() => {
      Promise.all([dailyTotals(db, 60), getGoals(db)]).then(([d, g]) => {
        setDays(d);
        setGoals(g);
      });
    }, [db, dataVersion]), // eslint-disable-line react-hooks/exhaustive-deps
  );

  const avg = (k: 'kcal' | 'protein') => (days.length ? days.slice(0, 7).reduce((a, d) => a + d[k], 0) / Math.min(7, days.length) : 0);
  const hitProtein = days.slice(0, 7).filter((d) => d.protein >= goals.protein).length;

  return (
    <FlatList
      data={days}
      keyExtractor={(d) => d.date}
      contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      ListHeaderComponent={
        days.length ? (
          <View style={s.stats}>
            <View style={s.stat}>
              <Text style={s.statBig}>{r0(avg('kcal')).toLocaleString()}</Text>
              <Text style={s.statLabel}>avg kcal, last 7 logged days</Text>
            </View>
            <View style={s.stat}>
              <Text style={s.statBig}>{r0(avg('protein'))} g</Text>
              <Text style={s.statLabel}>avg protein · goal hit {hitProtein} of {Math.min(7, days.length)}</Text>
            </View>
          </View>
        ) : undefined
      }
      ListEmptyComponent={<Text style={s.empty}>Your logged days will show up here.</Text>}
      renderItem={({ item }) => {
        const pct = Math.min(100, (item.kcal / goals.kcal) * 100);
        const over = item.kcal > goals.kcal * 1.05;
        return (
          <View style={s.row}>
            <View style={s.rowTop}>
              <Text style={s.day}>{dayLabel(item.date)}</Text>
              <Text style={s.kcal}>{r0(item.kcal).toLocaleString()} kcal</Text>
            </View>
            <View style={s.track}>
              <View style={[s.fill, { width: `${pct}%`, backgroundColor: over ? colors.red : colors.deep }]} />
            </View>
            <Text style={s.meta}>
              P {r0(item.protein)} · C {r0(item.carbs)} · F {r0(item.fat)} g · {item.n} items
            </Text>
          </View>
        );
      }}
    />
  );
}

const s = StyleSheet.create({
  stats: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  stat: { flex: 1, backgroundColor: colors.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: colors.line },
  statBig: { fontSize: 26, fontWeight: '900', color: colors.ink },
  statLabel: { color: colors.mute, fontSize: 13, marginTop: 2 },
  empty: { color: colors.mute, textAlign: 'center', marginTop: 40 },
  row: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  day: { fontSize: 16, fontWeight: '600', color: colors.ink },
  kcal: { fontSize: 16, fontWeight: '700', color: colors.ink },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.line, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  meta: { color: colors.mute, fontSize: 13, marginTop: 6 },
});
