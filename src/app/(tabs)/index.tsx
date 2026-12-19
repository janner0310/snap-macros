import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MacroBar } from '@/components/MacroBar';
import { DEFAULT_GOALS, deleteEntry, entriesForDate, getGoals, listPendingPhotos, type Entry, type Goals, type PendingPhoto } from '@/db';
import { addDays, dayLabel, r0, ymd } from '@/lib/dates';
import { useSyncStatus } from '@/lib/sync';
import { cap, colors, SLOTS } from '@/theme';

export default function Today() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [date, setDate] = useState(ymd(new Date()));
  const [entries, setEntries] = useState<Entry[]>([]);
  const [goals, setGoals] = useState<Goals>(DEFAULT_GOALS);
  const [pending, setPending] = useState<PendingPhoto[]>([]);
  const { dataVersion } = useSyncStatus(); // reload when a sync brings in changes

  const load = useCallback(async () => {
    const [e, g, p] = await Promise.all([entriesForDate(db, date), getGoals(db), listPendingPhotos(db)]);
    setEntries(e);
    setGoals(g);
    setPending(p);
  }, [db, date, dataVersion]); // eslint-disable-line react-hooks/exhaustive-deps

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const t = entries.reduce(
    (a, e) => ({ kcal: a.kcal + e.kcal, protein: a.protein + e.protein, carbs: a.carbs + e.carbs, fat: a.fat + e.fat }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
  const left = goals.kcal - t.kcal;
  const isToday = date === ymd(new Date());

  const remove = (e: Entry) =>
    Alert.alert('Delete entry?', `${e.name} · ${r0(e.kcal)} kcal`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await deleteEntry(db, e.id); load(); } },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[s.band, { paddingTop: insets.top + 12 }]}>
        <View style={s.top}>
          <Text style={s.title}>Snap Macros</Text>
          <View style={s.nav}>
            <Pressable style={s.navBtn} onPress={() => setDate(addDays(date, -1))} accessibilityLabel="Previous day">
              <Ionicons name="chevron-back" size={20} color={colors.white} />
            </Pressable>
            <Text style={s.navLabel}>{dayLabel(date)}</Text>
            <Pressable
              style={[s.navBtn, isToday && { opacity: 0.35 }]}
              disabled={isToday}
              onPress={() => setDate(addDays(date, 1))}
              accessibilityLabel="Next day"
            >
              <Ionicons name="chevron-forward" size={20} color={colors.white} />
            </Pressable>
          </View>
        </View>
        <Text style={s.kcal}>{r0(t.kcal).toLocaleString()}</Text>
        <Text style={s.kcalSub}>
          of {goals.kcal.toLocaleString()} kcal · {left >= 0 ? `${r0(left)} left` : `${r0(-left)} over`}
        </Text>
        <MacroBar label="Protein" value={t.protein} goal={goals.protein} color={colors.yellow} />
        <MacroBar label="Carbs" value={t.carbs} goal={goals.carbs} />
        <MacroBar label="Fat" value={t.fat} goal={goals.fat} />
      </View>

      <ScrollView contentContainerStyle={s.body}>
        {pending.length > 0 && (
          <Pressable style={s.pending} onPress={() => router.push({ pathname: '/photo', params: { pendingId: pending[0].id } })}>
            <Ionicons name="cloud-upload" size={22} color={colors.ink} />
            <Text style={s.pendingText}>
              {pending.length === 1 ? '1 photo is' : `${pending.length} photos are`} waiting to be analyzed. Tap when you&apos;re online.
            </Text>
          </Pressable>
        )}
        <Pressable style={s.addBtn} onPress={() => router.push({ pathname: '/add', params: { date } })}>
          <Ionicons name="add-circle" size={24} color={colors.white} />
          <Text style={s.addText}>Add food</Text>
        </Pressable>

        {entries.length === 0 ? (
          <View style={s.empty}>
            <Text style={s.emptyText}>Nothing logged {isToday ? 'yet today' : 'on this day'}.</Text>
          </View>
        ) : (
          SLOTS.map((slot) => {
            const list = entries.filter((e) => e.slot === slot);
            if (!list.length) return null;
            return (
              <View key={slot} style={{ marginBottom: 16 }}>
                <Text style={s.slot}>
                  {cap(slot)} · {r0(list.reduce((a, e) => a + e.kcal, 0))} kcal
                </Text>
                {list.map((e) => (
                  <View key={e.id} style={s.item}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.itemName}>{e.name}</Text>
                      <Text style={s.itemMeta}>
                        {r0(e.grams)} g · P {r0(e.protein)} · C {r0(e.carbs)} · F {r0(e.fat)}
                      </Text>
                    </View>
                    <Text style={s.itemKcal}>{r0(e.kcal)}</Text>
                    <Pressable onPress={() => remove(e)} hitSlop={10} accessibilityLabel={`Delete ${e.name}`}>
                      <Ionicons name="close" size={20} color={colors.mute} />
                    </Pressable>
                  </View>
                ))}
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  band: { backgroundColor: colors.red, paddingHorizontal: 18, paddingBottom: 20 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: colors.white, fontSize: 24, fontWeight: '900' },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  navBtn: { width: 40, height: 40, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  navLabel: { color: colors.white, fontWeight: '600', minWidth: 90, textAlign: 'center' },
  kcal: { color: colors.white, fontSize: 56, fontWeight: '900', marginTop: 10, fontVariant: ['tabular-nums'] },
  kcalSub: { color: colors.white, opacity: 0.9, marginBottom: 6 },
  body: { padding: 18, paddingBottom: 40 },
  addBtn: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.deep, borderRadius: 14, height: 54, marginBottom: 20 },
  addText: { color: colors.white, fontSize: 17, fontWeight: '700' },
  pending: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.yellow, borderRadius: 14, padding: 14, marginBottom: 14 },
  pendingText: { flex: 1, color: colors.ink, fontWeight: '600' },
  empty: { borderWidth: 2, borderStyle: 'dashed', borderColor: colors.line, borderRadius: 16, padding: 28, alignItems: 'center' },
  emptyText: { color: colors.mute },
  slot: { color: colors.mute, fontWeight: '600', marginBottom: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  itemName: { fontSize: 16, fontWeight: '600', color: colors.ink },
  itemMeta: { fontSize: 13, color: colors.mute, marginTop: 2 },
  itemKcal: { fontSize: 17, fontWeight: '700', color: colors.ink },
});
