// Details card for one logged food: every nutrient, where its calories come from,
// and quick actions (change the amount, move to another meal, log again, delete).
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { addEntry, deleteEntry, getEntry, newId, updateEntry, type Entry } from '@/db';
import { confirmDestructive } from '@/lib/confirm';
import { r0, r1, ymd } from '@/lib/dates';
import { cap, colors, SLOT_COLOR, SLOT_ICON, SLOTS, type Slot } from '@/theme';

const SOURCE: Record<string, string> = {
  database: 'from the food list',
  manual: 'added by hand',
  barcode: 'from a barcode scan',
  photo: 'from a photo',
};

const num = (v: string) => {
  const x = parseFloat(v.replace(',', '.'));
  return Number.isFinite(x) && x > 0 ? x : 0;
};

export default function EntryDetails() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [e, setE] = useState<Entry | null | undefined>(undefined); // undefined = loading, null = gone
  const [grams, setGrams] = useState('');
  const [note, setNote] = useState<string | null>(null);

  const show = (row: Entry | null) => {
    setE(row);
    if (row) setGrams(String(r0(row.grams)));
  };
  const load = useCallback(async () => show(id ? await getEntry(db, id) : null), [db, id]);

  useEffect(() => {
    let alive = true;
    (id ? getEntry(db, id) : Promise.resolve(null)).then((row) => alive && show(row));
    return () => {
      alive = false;
    };
  }, [db, id]);

  if (e === undefined) return <ActivityIndicator style={{ marginTop: 40 }} color={colors.accent} />;
  if (e === null)
    return (
      <View style={s.page}>
        <Text style={s.body}>This food is no longer in your log.</Text>
      </View>
    );

  const slot = (SLOTS.includes(e.slot as Slot) ? e.slot : 'snack') as Slot;
  const g = num(grams);
  const canScale = e.grams > 0;
  const f = canScale && g ? g / e.grams : 1;
  const changedAmount = canScale && g > 0 && Math.abs(g - e.grams) >= 0.5;

  // Calories from each macro (4 / 4 / 9 kcal per gram), as shares of their sum.
  const pk = e.protein * 4;
  const ck = e.carbs * 4;
  const fk = e.fat * 9;
  const sum = pk + ck + fk || 1;
  const share = (k: number) => Math.round((k / sum) * 100);

  const time = new Date(e.ts).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

  const saveAmount = async () => {
    if (!changedAmount) return;
    await updateEntry(db, e, { grams: g });
    setNote(`Changed to ${r0(g)} g.`);
    load();
  };

  const move = async (to: Slot) => {
    if (to === slot) return;
    await updateEntry(db, e, { slot: to });
    setNote(`Moved to ${cap(to)}.`);
    load();
  };

  const again = async () => {
    const { id: _old, ...rest } = e;
    await addEntry(db, { ...rest, id: newId(), date: ymd(new Date()), ts: Date.now() });
    setNote(`Logged again to today's ${cap(slot)}.`);
  };

  const remove = () =>
    confirmDestructive('Delete this food?', `${e.name} · ${r0(e.kcal)} kcal`, 'Delete', async () => {
      await deleteEntry(db, e.id);
      router.back();
    });

  return (
    <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
      {/* Header */}
      <View style={s.head}>
        <View style={[s.icon, { backgroundColor: SLOT_COLOR[slot].bg }]}>
          <Ionicons name={SLOT_ICON[slot]} size={22} color={SLOT_COLOR[slot].fg} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.name}>{e.name}</Text>
          <Text style={s.meta}>
            {cap(slot)} · {time} · {SOURCE[e.source] ?? e.source}
          </Text>
        </View>
      </View>

      {/* Calories and macros */}
      <View style={s.card}>
        <View style={s.kcalRow}>
          <Text style={s.kcal}>{r0(e.kcal * f).toLocaleString()}</Text>
          <Text style={s.kcalUnit}>kcal{canScale ? ` · ${r0(g || e.grams)} g` : ''}</Text>
        </View>

        <View style={s.split} accessibilityLabel={`Calories: ${share(pk)}% protein, ${share(ck)}% carbs, ${share(fk)}% fat`}>
          {pk > 0 && <View style={{ flex: pk, backgroundColor: colors.protein }} />}
          {ck > 0 && <View style={{ flex: ck, backgroundColor: colors.carbs }} />}
          {fk > 0 && <View style={{ flex: fk, backgroundColor: colors.fat }} />}
          {pk + ck + fk === 0 && <View style={{ flex: 1, backgroundColor: colors.line }} />}
        </View>

        <MacroRow label="Protein" g={e.protein * f} pct={share(pk)} color={colors.protein} />
        <MacroRow label="Carbs" g={e.carbs * f} pct={share(ck)} color={colors.carbs} />
        <MacroRow label="Fat" g={e.fat * f} pct={share(fk)} color={colors.fat} />
        <Text style={s.small}>% = share of this food&apos;s calories</Text>

        <View style={s.divider} />
        <NutrientRow label="Fiber" value={e.fiber == null ? null : `${r1(e.fiber * f)} g`} />
        <NutrientRow label="Sugar" value={e.sugar == null ? null : `${r1(e.sugar * f)} g`} />
        <NutrientRow label="Sodium" value={e.sodium == null ? null : `${r0(e.sodium * f).toLocaleString()} mg`} />
        {e.fiber == null && e.sugar == null && e.sodium == null && (
          <Text style={s.small}>Fiber, sugar and sodium weren&apos;t recorded for this food.</Text>
        )}
      </View>

      {note && (
        <View style={s.note}>
          <Ionicons name="checkmark-circle" size={18} color={colors.accent} />
          <Text style={s.noteText}>{note}</Text>
        </View>
      )}

      {/* Amount */}
      <Text style={s.section}>Amount</Text>
      {canScale ? (
        <View style={s.card}>
          <View style={s.row}>
            <TextInput
              style={[s.input, { flex: 1, minWidth: 0 }]}
              keyboardType="decimal-pad"
              value={grams}
              onChangeText={setGrams}
              accessibilityLabel="Grams"
            />
            <Text style={s.unit}>g</Text>
            {[0.5, 2].map((x) => (
              <Pressable key={x} style={s.mult} onPress={() => setGrams(String(r0(e.grams * x)))}>
                <Text style={s.multText}>{x === 0.5 ? '½' : x}×</Text>
              </Pressable>
            ))}
          </View>
          <Pressable style={[s.btn, !changedAmount && { opacity: 0.4 }]} disabled={!changedAmount} onPress={saveAmount}>
            <Text style={s.btnText}>{changedAmount ? `Save ${r0(g)} g (${r0(e.kcal * f)} kcal)` : 'Change the grams to update'}</Text>
          </Pressable>
        </View>
      ) : (
        <Text style={s.body}>No weight was saved for this food, so its amount can&apos;t be changed here. Delete it and add it again instead.</Text>
      )}

      {/* Move */}
      <Text style={s.section}>Meal</Text>
      <View style={s.slots}>
        {SLOTS.map((x) => {
          const on = x === slot;
          return (
            <Pressable
              key={x}
              onPress={() => move(x)}
              style={({ pressed }) => [s.slot, { backgroundColor: on ? SLOT_COLOR[x].fg : SLOT_COLOR[x].bg }, pressed && { transform: [{ scale: 0.96 }] }]}
              accessibilityLabel={on ? `In ${x}` : `Move to ${x}`}
              accessibilityState={{ selected: on }}
            >
              <Ionicons name={SLOT_ICON[x]} size={16} color={on ? colors.white : SLOT_COLOR[x].fg} />
              <Text style={[s.slotText, { color: on ? colors.white : colors.ink }]}>{cap(x)}</Text>
            </Pressable>
          );
        })}
      </View>

      {/* Actions */}
      <View style={s.actions}>
        <Pressable style={[s.btn, s.btnSec, { flex: 1 }]} onPress={again}>
          <Ionicons name="repeat" size={18} color={colors.accent} />
          <Text style={[s.btnText, { color: colors.accent }]}>Log again today</Text>
        </Pressable>
        <Pressable style={[s.btn, s.btnDanger, { flex: 1 }]} onPress={remove}>
          <Ionicons name="trash-outline" size={18} color={colors.over} />
          <Text style={[s.btnText, { color: colors.over }]}>Delete</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function MacroRow({ label, g, pct, color }: { label: string; g: number; pct: number; color: string }) {
  return (
    <View style={s.mRow}>
      <View style={[s.dot, { backgroundColor: color }]} />
      <Text style={s.mLabel}>{label}</Text>
      <Text style={s.mVal}>{r1(g)} g</Text>
      <Text style={s.mPct}>{pct}%</Text>
    </View>
  );
}

function NutrientRow({ label, value }: { label: string; value: string | null }) {
  return (
    <View style={s.mRow}>
      <Text style={[s.mLabel, { marginLeft: 0 }]}>{label}</Text>
      <Text style={[s.mVal, value == null && { color: colors.mute, fontWeight: '500' }]}>{value ?? 'Not known'}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, backgroundColor: colors.bg, flexGrow: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 20, fontWeight: '800', color: colors.ink },
  meta: { fontSize: 13, color: colors.mute, marginTop: 2 },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: colors.line, marginBottom: 12 },
  kcalRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  kcal: { fontSize: 34, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
  kcalUnit: { fontSize: 15, color: colors.mute, fontWeight: '600' },
  split: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', marginTop: 10, marginBottom: 6, gap: 2 },
  mRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  mLabel: { flex: 1, marginLeft: 10, fontSize: 15, color: colors.ink },
  mVal: { fontSize: 15, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
  mPct: { width: 48, textAlign: 'right', fontSize: 13, color: colors.mute, fontVariant: ['tabular-nums'] },
  small: { fontSize: 12, color: colors.mute, marginTop: 2 },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 8 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.accentSoft, borderRadius: 12, padding: 12, marginBottom: 12 },
  noteText: { color: colors.accent, fontWeight: '600', flex: 1 },
  section: { fontSize: 16, fontWeight: '800', color: colors.ink, marginTop: 6, marginBottom: 8 },
  body: { color: colors.mute, fontSize: 14, lineHeight: 20, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.bg, borderRadius: 10, height: 46, paddingHorizontal: 12, fontSize: 16, color: colors.ink },
  unit: { color: colors.mute, fontSize: 16 },
  mult: { width: 46, height: 46, borderRadius: 10, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  multText: { fontWeight: '700', color: colors.ink },
  btn: { flexDirection: 'row', gap: 6, backgroundColor: colors.accent, borderRadius: 12, height: 48, alignItems: 'center', justifyContent: 'center', marginTop: 10, paddingHorizontal: 12 },
  btnSec: { backgroundColor: colors.accentSoft },
  btnDanger: { backgroundColor: colors.overSoft },
  btnText: { color: colors.white, fontSize: 15, fontWeight: '700' },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
  slot: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 38, borderRadius: 19 },
  slotText: { fontWeight: '600', fontSize: 14 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 8 },
});
