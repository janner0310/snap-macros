// Manage the supplements you take: add from presets or your own, see the last 7 days.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { getSupplements, newId, saveSupplements, supplementEntries } from '@/db';
import { confirmDestructive } from '@/lib/confirm';
import { addDays, fromYmd, ymd } from '@/lib/dates';
import { doseText, PRESETS, supplementLabel, UNITS, type Preset, type Supplement, type Unit } from '@/lib/supplements';
import { colors, SLOT_COLOR, themed } from '@/theme';

const C = SLOT_COLOR.supplement;
const EMPTY = { name: '', dose: '', unit: 'g' as Unit, kcal: '', protein: '', carbs: '', fat: '' };

/** The list, plus the dates each label was taken in the last 7 days. */
async function fetchAll(db: SQLiteDatabase) {
  const today = ymd(new Date());
  const [l, rows] = await Promise.all([getSupplements(db), supplementEntries(db, addDays(today, -6), today)]);
  const map: Record<string, Set<string>> = {};
  for (const r of rows) (map[r.name] ??= new Set()).add(r.date);
  return { l, map };
}

const num = (v: string) => {
  const x = parseFloat(v.replace(',', '.'));
  return Number.isFinite(x) && x > 0 ? x : 0;
};

export default function Supplements() {
  const db = useSQLiteContext();
  const [list, setList] = useState<Supplement[]>([]);
  const [taken, setTaken] = useState<Record<string, Set<string>>>({}); // label -> dates taken
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const today = ymd(new Date());
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));

  const load = async () => {
    const { l, map } = await fetchAll(db);
    setList(l);
    setTaken(map);
  };

  useEffect(() => {
    let alive = true;
    fetchAll(db).then(({ l, map }) => {
      if (!alive) return;
      setList(l);
      setTaken(map);
    });
    return () => {
      alive = false;
    };
  }, [db]);

  const pickPreset = (p: Preset) =>
    setForm({
      name: p.name,
      dose: String(p.dose),
      unit: p.unit,
      kcal: p.kcal ? String(p.kcal) : '',
      protein: p.protein ? String(p.protein) : '',
      carbs: p.carbs ? String(p.carbs) : '',
      fat: p.fat ? String(p.fat) : '',
    });

  const add = async () => {
    const name = form.name.trim();
    if (!name) return setError('Give it a name, e.g. Creatine.');
    if (!num(form.dose)) return setError('Enter how much you take each time, e.g. 5.');
    const s: Supplement = {
      id: newId(),
      name,
      dose: num(form.dose),
      unit: form.unit,
      kcal: num(form.kcal),
      protein: num(form.protein),
      carbs: num(form.carbs),
      fat: num(form.fat),
    };
    if (list.some((x) => supplementLabel(x) === supplementLabel(s))) return setError(`${supplementLabel(s)} is already on your list.`);
    await saveSupplements(db, [...list, s]);
    setForm(EMPTY);
    setError(null);
    load();
  };

  const remove = (s: Supplement) =>
    confirmDestructive(`Remove ${s.name}?`, 'Doses you already logged stay in your history.', 'Remove', async () => {
      await saveSupplements(db, list.filter((x) => x.id !== s.id));
      load();
    });

  const onList = new Set(list.map((x) => x.name.toLowerCase()));

  return (
    <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
      {list.length > 0 && (
        <>
          <Text style={s.section}>My supplements</Text>
          <View style={s.card}>
            {list.map((x, i) => {
              const got = taken[supplementLabel(x)] ?? new Set();
              return (
                <View key={x.id} style={[s.item, i > 0 && s.itemLine]}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.name}>{x.name}</Text>
                    <Text style={s.meta}>
                      {doseText(x)}
                      {x.kcal ? ` · ${Math.round(x.kcal)} kcal` : ''}
                      {x.protein ? ` · P ${x.protein}` : ''}
                    </Text>
                    <View style={s.dots} accessibilityLabel={`Taken ${got.size} of the last 7 days`}>
                      {days.map((d) => (
                        <View key={d} style={s.dotCol}>
                          <View style={[s.dot, got.has(d) && { backgroundColor: C.fg }]} />
                          <Text style={s.dotDay}>{fromYmd(d).toLocaleDateString(undefined, { weekday: 'narrow' })}</Text>
                        </View>
                      ))}
                      <Text style={s.count}>{got.size}/7</Text>
                    </View>
                  </View>
                  <Pressable onPress={() => remove(x)} hitSlop={10} accessibilityLabel={`Remove ${x.name}`}>
                    <Ionicons name="trash-outline" size={20} color={colors.mute} />
                  </Pressable>
                </View>
              );
            })}
          </View>
        </>
      )}

      <Text style={s.section}>Add a supplement</Text>
      <View style={s.chips}>
        {PRESETS.filter((p) => !onList.has(p.name.toLowerCase())).map((p) => (
          <Pressable key={p.name} style={[s.chip, form.name === p.name && s.chipOn]} onPress={() => pickPreset(p)}>
            <Text style={[s.chipText, form.name === p.name && { color: colors.white }]}>{p.name}</Text>
          </Pressable>
        ))}
      </View>

      <View style={s.card}>
        <TextInput placeholderTextColor={colors.mute} style={s.input} placeholder="Name, e.g. Creatine" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} />
        <View style={[s.row, { marginTop: 8 }]}>
          <TextInput placeholderTextColor={colors.mute}
            style={[s.input, { width: 96 }]}
            placeholder="Amount"
            keyboardType="decimal-pad"
            value={form.dose}
            onChangeText={(v) => setForm({ ...form, dose: v })}
            accessibilityLabel="Amount per dose"
          />
          <Text style={s.per}>per dose</Text>
        </View>
        <View style={[s.chips, { marginTop: 8 }]}>
          {UNITS.map((u) => (
            <Pressable key={u} style={[s.unit, form.unit === u && s.chipOn]} onPress={() => setForm({ ...form, unit: u })}>
              <Text style={[s.chipText, form.unit === u && { color: colors.white }]}>{u}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={s.label}>Calories and macros per dose (leave blank if none)</Text>
        <View style={s.grid}>
          {(['kcal', 'protein', 'carbs', 'fat'] as const).map((k) => (
            <TextInput placeholderTextColor={colors.mute}
              key={k}
              style={[s.input, s.cell]}
              placeholder={k === 'kcal' ? 'kcal' : `${k[0].toUpperCase()}${k.slice(1)} g`}
              keyboardType="decimal-pad"
              value={form[k]}
              onChangeText={(v) => setForm({ ...form, [k]: v })}
            />
          ))}
        </View>
        {error && <Text style={s.error}>{error}</Text>}
        <Pressable style={s.btn} onPress={add}>
          <Ionicons name="add" size={20} color={colors.white} />
          <Text style={s.btnText}>Add to my list</Text>
        </Pressable>
      </View>

      <Text style={s.small}>
        Doses shown are common label amounts, not advice. Follow the product label, and check with a doctor or pharmacist if you take medicine,
        are pregnant, or have a health condition.
      </Text>
    </ScrollView>
  );
}

const s = themed(() =>
  StyleSheet.create({
    page: { padding: 16, paddingBottom: 40, backgroundColor: colors.bg, flexGrow: 1 },
    section: { fontSize: 16, fontWeight: '800', color: colors.ink, marginTop: 4, marginBottom: 8 },
    card: { backgroundColor: colors.card, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: colors.line, marginBottom: 14 },
    item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
    itemLine: { borderTopWidth: 1, borderTopColor: colors.line, marginTop: 4, paddingTop: 12 },
    name: { fontSize: 16, fontWeight: '700', color: colors.ink },
    meta: { fontSize: 13, color: colors.mute, marginTop: 1 },
    dots: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 8 },
    dotCol: { alignItems: 'center', gap: 2 },
    dot: { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.line },
    dotDay: { fontSize: 10, color: colors.mute },
    count: { fontSize: 12, color: colors.mute, fontWeight: '700', marginLeft: 4, marginBottom: 1 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
    chip: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 18, paddingHorizontal: 12, height: 36, justifyContent: 'center' },
    chipOn: { backgroundColor: C.fg, borderColor: C.fg },
    chipText: { color: colors.ink, fontWeight: '600', fontSize: 13 },
    unit: { borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 10, height: 32, justifyContent: 'center' },
    input: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.bg, borderRadius: 10, height: 46, paddingHorizontal: 12, fontSize: 16, color: colors.ink },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    per: { color: colors.mute, fontSize: 14 },
    label: { color: colors.mute, fontSize: 13, marginTop: 4, marginBottom: 6 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    cell: { flexBasis: '45%', flexGrow: 1 },
    error: { color: colors.over, marginTop: 10, fontWeight: '600' },
    btn: { flexDirection: 'row', gap: 6, backgroundColor: C.fg, borderRadius: 12, height: 48, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
    btnText: { color: colors.white, fontSize: 16, fontWeight: '700' },
    small: { color: colors.mute, fontSize: 12, lineHeight: 17 },
  }),
);
