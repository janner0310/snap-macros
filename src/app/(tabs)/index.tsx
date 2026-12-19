import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ring } from '@/components/Ring';
import {
  DEFAULT_GOALS,
  deleteEntry,
  entriesForDate,
  getGoals,
  listPendingPhotos,
  loggedDates,
  type Entry,
  type Goals,
  type PendingPhoto,
} from '@/db';
import { confirmDestructive } from '@/lib/confirm';
import { addDays, fromYmd, r0, ymd } from '@/lib/dates';
import { greeting, streak, weekStart } from '@/lib/stats';
import { useSyncStatus } from '@/lib/sync';
import { cap, colors, type Slot } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];
const MEAL_ICON: Record<Slot, IconName> = {
  breakfast: 'sunny',
  lunch: 'partly-sunny',
  snack: 'nutrition',
  dinner: 'moon',
  drink: 'water',
  supplement: 'flask',
};
const MAIN_MEALS: Slot[] = ['breakfast', 'lunch', 'snack', 'dinner'];
const EXTRA_MEALS: Slot[] = ['drink', 'supplement'];

export default function Today() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ date?: string; at?: string }>();
  const today = ymd(new Date());
  const [date, setDate] = useState(params.date ?? today);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [goals, setGoals] = useState<Goals>(DEFAULT_GOALS);
  const [pending, setPending] = useState<PendingPhoto[]>([]);
  const [logged, setLogged] = useState<string[]>([]);
  const { dataVersion } = useSyncStatus(); // reload when a sync brings in changes

  // Opening Today from the Progress screen jumps to that day (`at` makes each tap count, even for the same day).
  const [jump, setJump] = useState(params.at);
  if (params.at !== jump) {
    setJump(params.at);
    if (params.date) setDate(params.date);
  }

  const load = useCallback(async () => {
    const [e, g, p, l] = await Promise.all([entriesForDate(db, date), getGoals(db), listPendingPhotos(db), loggedDates(db)]);
    setEntries(e);
    setGoals(g);
    setPending(p);
    setLogged(l);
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
  const isToday = date === today;
  const loggedSet = new Set(logged);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart(date), i));
  const streakDays = streak(logged, today);
  const dateTitle = fromYmd(date).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });

  const remove = (e: Entry) =>
    confirmDestructive('Delete entry?', `${e.name} · ${r0(e.kcal)} kcal`, 'Delete', async () => {
      await deleteEntry(db, e.id);
      load();
    });

  const add = (pathname: '/add' | '/photo' | '/scan', slot?: Slot) =>
    router.push({ pathname, params: slot ? { date, slot } : { date } });

  const meals = [...MAIN_MEALS, ...EXTRA_MEALS.filter((m) => entries.some((e) => e.slot === m))];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        {/* Header band */}
        <View style={[s.band, { paddingTop: insets.top + 14 }]}>
          <View style={s.top}>
            <View style={{ flex: 1 }}>
              <Text style={s.hello}>{isToday ? greeting() : 'Looking back'}</Text>
              <Text style={s.dateTitle}>{dateTitle}</Text>
            </View>
            {streakDays > 0 && (
              <View style={s.streak} accessibilityLabel={`${streakDays} day logging streak`}>
                <Ionicons name="flame" size={18} color={colors.carbs} />
                <Text style={s.streakText}>{streakDays}</Text>
              </View>
            )}
          </View>

          {/* Week strip */}
          <View style={s.week}>
            <Pressable onPress={() => setDate(addDays(date, -7))} hitSlop={8} accessibilityLabel="Previous week" style={s.weekArrow}>
              <Ionicons name="chevron-back" size={18} color={colors.mute} />
            </Pressable>
            {days.map((d) => {
              const sel = d === date;
              const future = d > today;
              return (
                <Pressable
                  key={d}
                  disabled={future}
                  onPress={() => setDate(d)}
                  style={[s.day, sel && s.daySel, future && { opacity: 0.4 }]}
                  accessibilityLabel={fromYmd(d).toDateString()}
                >
                  <Text style={[s.dayLetter, sel && { color: colors.white }]}>
                    {fromYmd(d).toLocaleDateString(undefined, { weekday: 'narrow' })}
                  </Text>
                  <Text style={[s.dayNum, sel && { color: colors.white }]}>{fromYmd(d).getDate()}</Text>
                  <View style={[s.dot, loggedSet.has(d) && { backgroundColor: sel ? colors.white : colors.accent }]} />
                </Pressable>
              );
            })}
            <Pressable
              onPress={() => setDate(addDays(date, 7) > today ? today : addDays(date, 7))}
              disabled={weekStart(date) === weekStart(today)}
              hitSlop={8}
              accessibilityLabel="Next week"
              style={[s.weekArrow, weekStart(date) === weekStart(today) && { opacity: 0.3 }]}
            >
              <Ionicons name="chevron-forward" size={18} color={colors.mute} />
            </Pressable>
          </View>

          <View style={s.summary}>
          {/* Calories */}
          <View style={s.ringRow}>
            <View style={s.side}>
              <Text style={s.sideNum}>{r0(t.kcal).toLocaleString()}</Text>
              <Text style={s.sideLabel}>eaten</Text>
            </View>
            <Ring size={150} stroke={14} progress={goals.kcal ? t.kcal / goals.kcal : 0} color={colors.accent} overColor={colors.over} track={colors.accentSoft}>
              <Text style={s.ringNum}>{r0(Math.abs(left)).toLocaleString()}</Text>
              <Text style={s.ringLabel}>{left >= 0 ? 'kcal left' : 'kcal over'}</Text>
            </Ring>
            <View style={s.side}>
              <Text style={s.sideNum}>{goals.kcal.toLocaleString()}</Text>
              <Text style={s.sideLabel}>goal</Text>
            </View>
          </View>

          {/* Macros */}
          <View style={s.macros}>
            <Macro label="Protein" value={t.protein} goal={goals.protein} color={colors.protein} />
            <Macro label="Carbs" value={t.carbs} goal={goals.carbs} color={colors.carbs} />
            <Macro label="Fat" value={t.fat} goal={goals.fat} color={colors.fat} />
          </View>
          </View>
        </View>

        <View style={s.body}>
          {pending.length > 0 && (
            <Pressable style={s.pending} onPress={() => router.push({ pathname: '/photo', params: { pendingId: pending[0].id } })}>
              <Ionicons name="cloud-upload" size={22} color={colors.ink} />
              <Text style={s.pendingText}>
                {pending.length === 1 ? '1 photo is' : `${pending.length} photos are`} waiting to be analyzed. Tap when you&apos;re online.
              </Text>
              <Ionicons name="chevron-forward" size={18} color={colors.ink} />
            </Pressable>
          )}

          {/* Quick add */}
          <View style={s.quick}>
            <QuickBtn icon="camera" label="Snap meal" bg={colors.accent} onPress={() => add('/photo')} />
            <QuickBtn icon="barcode-outline" label="Scan" bg={colors.card} fg={colors.ink} iconColor={colors.accent} onPress={() => add('/scan')} />
            <QuickBtn icon="search" label="Search" bg={colors.card} fg={colors.ink} iconColor={colors.accent} onPress={() => add('/add')} />
          </View>

          {/* Meals */}
          <Text style={s.section}>Meals</Text>
          {meals.map((slot) => {
            const list = entries.filter((e) => e.slot === slot);
            const kcal = list.reduce((a, e) => a + e.kcal, 0);
            return (
              <View key={slot} style={s.meal}>
                <View style={s.mealHead}>
                  <View style={s.mealIcon}>
                    <Ionicons name={MEAL_ICON[slot]} size={20} color={colors.accent} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.mealName}>{cap(slot)}</Text>
                    <Text style={s.mealMeta}>
                      {list.length ? `${r0(kcal).toLocaleString()} kcal · ${list.length} ${list.length === 1 ? 'item' : 'items'}` : 'Nothing yet'}
                    </Text>
                  </View>
                  <Pressable style={s.mealAdd} onPress={() => add('/add', slot)} hitSlop={6} accessibilityLabel={`Add to ${slot}`}>
                    <Ionicons name="add" size={22} color={colors.white} />
                  </Pressable>
                </View>
                {list.map((e) => (
                  <View key={e.id} style={s.item}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.itemName} numberOfLines={1}>
                        {e.name}
                      </Text>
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
          })}
          {!entries.length && (
            <Text style={s.hint}>{isToday ? 'Snap a photo, scan a barcode, or search to log your first food today.' : 'Nothing was logged on this day.'}</Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function Macro({ label, value, goal, color }: { label: string; value: number; goal: number; color: string }) {
  const pct = Math.min(100, goal > 0 ? (value / goal) * 100 : 0);
  const rest = goal - value;
  return (
    <View style={s.macro}>
      <Text style={s.macroLabel}>{label}</Text>
      <Text style={s.macroVal}>
        {r0(value)}
        <Text style={s.macroGoal}> / {r0(goal)} g</Text>
      </Text>
      <View style={s.macroTrack}>
        <View style={[s.macroFill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
      <Text style={s.macroLeft}>{rest >= 0 ? `${r0(rest)} g left` : `${r0(-rest)} g over`}</Text>
    </View>
  );
}

function QuickBtn({
  icon,
  label,
  bg,
  fg = colors.white,
  iconColor,
  onPress,
}: {
  icon: IconName;
  label: string;
  bg: string;
  fg?: string;
  iconColor?: string;
  onPress: () => void;
}) {
  const outlined = bg === colors.card;
  return (
    <Pressable style={({ pressed }) => [s.qBtn, { backgroundColor: bg }, outlined && s.qOutlined, pressed && { opacity: 0.85, transform: [{ scale: 0.97 }] }]} onPress={onPress}>
      <Ionicons name={icon} size={26} color={iconColor ?? fg} />
      <Text style={[s.qText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  band: { paddingHorizontal: 16, paddingBottom: 4 },
  top: { flexDirection: 'row', alignItems: 'center' },
  hello: { color: colors.mute, fontSize: 14, fontWeight: '600' },
  dateTitle: { color: colors.ink, fontSize: 24, fontWeight: '800', marginTop: 2 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, height: 36, borderRadius: 18 },
  streakText: { color: colors.ink, fontWeight: '800', fontSize: 16 },

  week: { flexDirection: 'row', alignItems: 'center', marginTop: 14, gap: 2 },
  weekArrow: { width: 22, alignItems: 'center' },
  day: { flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: 14 },
  daySel: { backgroundColor: colors.accent },
  dayLetter: { color: colors.mute, fontSize: 12, fontWeight: '600' },
  dayNum: { color: colors.ink, fontSize: 16, fontWeight: '800', marginTop: 2 },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 3, backgroundColor: 'transparent' },

  summary: { backgroundColor: colors.card, borderRadius: 20, padding: 14, marginTop: 14, borderWidth: 1, borderColor: colors.line },
  ringRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  side: { flex: 1, alignItems: 'center' },
  sideNum: { color: colors.ink, fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  sideLabel: { color: colors.mute, fontSize: 13 },
  ringNum: { color: colors.ink, fontSize: 32, fontWeight: '800', fontVariant: ['tabular-nums'] },
  ringLabel: { color: colors.mute, fontSize: 13, fontWeight: '600' },

  macros: { flexDirection: 'row', gap: 8, marginTop: 16 },
  macro: { flex: 1, backgroundColor: colors.bg, borderRadius: 14, padding: 10 },
  macroLabel: { color: colors.mute, fontSize: 12, fontWeight: '700' },
  macroVal: { color: colors.ink, fontSize: 18, fontWeight: '800', marginTop: 2 },
  macroGoal: { fontSize: 12, fontWeight: '600', color: colors.mute },
  macroTrack: { height: 6, borderRadius: 3, backgroundColor: colors.line, marginTop: 6, overflow: 'hidden' },
  macroFill: { height: '100%', borderRadius: 3 },
  macroLeft: { color: colors.mute, fontSize: 11, marginTop: 4 },

  body: { padding: 16 },
  pending: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.note, borderRadius: 14, padding: 14, marginBottom: 14 },
  pendingText: { flex: 1, color: colors.ink, fontWeight: '600' },

  quick: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  qBtn: { flex: 1, height: 84, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 6 },
  qOutlined: { borderWidth: 1, borderColor: colors.line },
  qText: { fontWeight: '700', fontSize: 14 },

  section: { fontSize: 18, fontWeight: '800', color: colors.ink, marginBottom: 10 },
  meal: { backgroundColor: colors.card, borderRadius: 18, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: colors.line },
  mealHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mealIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  mealName: { fontSize: 16, fontWeight: '800', color: colors.ink },
  mealMeta: { fontSize: 13, color: colors.mute, marginTop: 1 },
  mealAdd: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, marginTop: 6, borderTopWidth: 1, borderTopColor: colors.line },
  itemName: { fontSize: 15, fontWeight: '600', color: colors.ink },
  itemMeta: { fontSize: 12, color: colors.mute, marginTop: 2 },
  itemKcal: { fontSize: 16, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
  hint: { color: colors.mute, textAlign: 'center', marginTop: 6, paddingHorizontal: 20 },
});
