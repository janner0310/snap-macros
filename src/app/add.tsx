import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { extrasText, Macros } from '@/components/Macros';
import { searchFoods, type Food } from '@/data/foods';
import { addEntry, getMeals, logItems, newId, recentFoods, saveMeals, type Entry } from '@/db';
import { confirmDestructive } from '@/lib/confirm';
import { mealTotals, type SavedMeal } from '@/lib/meals';
import { microsJson, scaleMicros } from '@/lib/micros';
import { defaultSlot, r0, r1, ymd } from '@/lib/dates';
import { cap, colors, SLOTS, type Slot, themed } from '@/theme';

const num = (v: string) => {
  const n = parseFloat(v.replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export default function AddFood() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ date?: string; slot?: string }>();
  const date = params.date ?? ymd(new Date());
  const [slot, setSlot] = useState<Slot>(SLOTS.includes(params.slot as Slot) ? (params.slot as Slot) : defaultSlot());
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Food | null>(null);
  const [grams, setGrams] = useState('');
  const [recent, setRecent] = useState<Entry[]>([]);
  const [myMeals, setMyMeals] = useState<SavedMeal[]>([]);
  const [manual, setManual] = useState(false);
  const [m, setM] = useState({ name: '', grams: '', kcal: '', protein: '', carbs: '', fat: '', fiber: '', sugar: '', sodium: '' });
  const list = useRef<FlatList<Food>>(null);

  useEffect(() => {
    recentFoods(db).then(setRecent);
    getMeals(db).then(setMyMeals);
  }, [db]);

  const results = useMemo(() => searchFoods(q), [q]);
  const g = num(grams);
  const calc = (per100: number) => (per100 * g) / 100;

  const save = async (e: Omit<Entry, 'id' | 'date' | 'ts' | 'slot'>) => {
    await addEntry(db, { ...e, id: newId(), date, ts: Date.now(), slot });
    router.back();
  };

  const saveFood = () => {
    if (!picked || !g) return;
    save({
      name: picked.name,
      grams: g,
      kcal: r1(calc(picked.kcal)),
      protein: r1(calc(picked.protein)),
      carbs: r1(calc(picked.carbs)),
      fat: r1(calc(picked.fat)),
      fiber: picked.fiber == null ? null : r1(calc(picked.fiber)),
      sugar: picked.sugar == null ? null : r1(calc(picked.sugar)),
      sodium: picked.sodium == null ? null : r0(calc(picked.sodium)),
      micros: microsJson(scaleMicros(picked.micros ?? {}, g / 100)),
      source: 'database',
    });
  };

  const saveManual = () => {
    if (!m.name.trim()) return Alert.alert('Add a name for this food');
    save({
      name: m.name.trim(),
      grams: num(m.grams),
      kcal: num(m.kcal),
      protein: num(m.protein),
      carbs: num(m.carbs),
      fat: num(m.fat),
      // Optional: left blank means unknown, not zero.
      fiber: m.fiber.trim() ? num(m.fiber) : null,
      sugar: m.sugar.trim() ? num(m.sugar) : null,
      sodium: m.sodium.trim() ? num(m.sodium) : null,
      source: 'manual',
    });
  };


  const header = (
    <View>
      <View style={s.chips}>
        {SLOTS.map((x) => (
          <Pressable key={x} style={[s.chip, slot === x && s.chipOn]} onPress={() => setSlot(x)}>
            <Text style={[s.chipText, slot === x && { color: colors.white }]}>{cap(x)}</Text>
          </Pressable>
        ))}
      </View>

      <View style={s.capture}>
        <Pressable style={[s.capBtn, { backgroundColor: colors.accent }]} onPress={() => router.push({ pathname: '/photo', params: { date, slot } })}>
          <Ionicons name="camera" size={22} color={colors.white} />
          <Text style={s.capText}>Photo</Text>
        </Pressable>
        <Pressable style={[s.capBtn, { backgroundColor: colors.accent }]} onPress={() => router.push({ pathname: '/scan', params: { date, slot } })}>
          <Ionicons name="barcode" size={22} color={colors.white} />
          <Text style={s.capText}>Barcode</Text>
        </Pressable>
        <Pressable style={[s.capBtn, s.capSec]} onPress={() => { setManual(!manual); setPicked(null); }}>
          <Ionicons name="create" size={22} color={colors.ink} />
          <Text style={[s.capText, { color: colors.ink }]}>By hand</Text>
        </Pressable>
      </View>

      {manual && (
        <View style={s.panel}>
          <TextInput placeholderTextColor={colors.mute} style={s.input} placeholder="Food name" value={m.name} onChangeText={(v) => setM({ ...m, name: v })} />
          <View style={s.grid}>
            {(['grams', 'kcal', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sodium'] as const).map((k) => (
              <TextInput placeholderTextColor={colors.mute}
                key={k}
                style={[s.input, s.cell]}
                placeholder={k === 'grams' ? 'Grams' : k === 'kcal' ? 'kcal' : k === 'sodium' ? 'Sodium mg' : `${cap(k)} g`}
                keyboardType="decimal-pad"
                value={m[k]}
                onChangeText={(v) => setM({ ...m, [k]: v })}
              />
            ))}
          </View>
          <Text style={s.hint}>Fiber, sugar and sodium are optional.</Text>
          <Pressable style={s.save} onPress={saveManual}>
            <Text style={s.saveText}>Save</Text>
          </Pressable>
        </View>
      )}

      {picked && (
        <View style={s.panel}>
          <Text style={s.pickedName}>{picked.name}</Text>
          <View style={s.row}>
            <TextInput placeholderTextColor={colors.mute} style={[s.input, { flex: 1, minWidth: 0 }]} keyboardType="decimal-pad" value={grams} onChangeText={setGrams} accessibilityLabel="Grams" />
            <Text style={s.unit}>g</Text>
            {[0.5, 1, 2].map((x) => (
              <Pressable key={x} style={s.mult} onPress={() => setGrams(String(r0(picked.serving * x)))}>
                <Text style={s.multText}>{x === 0.5 ? '½' : x}×</Text>
              </Pressable>
            ))}
          </View>
          <Text style={s.hint}>1× = {picked.servingLabel} ({picked.serving} g)</Text>
          <View style={s.totalsRow}>
            <Text style={s.totalsBig}>{r0(calc(picked.kcal))} kcal</Text>
            <Macros style={s.totals} digits={1} protein={calc(picked.protein)} carbs={calc(picked.carbs)} fat={calc(picked.fat)} />
          </View>
          {!!extrasText(picked) && (
            <Text style={s.extras}>
              {extrasText({
                fiber: picked.fiber == null ? null : calc(picked.fiber),
                sugar: picked.sugar == null ? null : calc(picked.sugar),
                sodium: picked.sodium == null ? null : calc(picked.sodium),
              })}
            </Text>
          )}
          <Pressable style={[s.save, !g && { opacity: 0.4 }]} disabled={!g} onPress={saveFood}>
            <Text style={s.saveText}>Save to {slot}</Text>
          </Pressable>
        </View>
      )}

      {myMeals.length > 0 && !q && (
        <View style={{ marginBottom: 12 }}>
          <Text style={s.section}>My meals</Text>
          {myMeals.map((m) => {
            const t = mealTotals(m.items);
            return (
              <View key={m.id} style={s.myMeal}>
                <Pressable
                  style={({ pressed }) => [{ flex: 1 }, pressed && { opacity: 0.6 }]}
                  onPress={async () => {
                    await logItems(db, m.items, date, slot);
                    router.back();
                  }}
                  accessibilityLabel={`Log ${m.name} to ${slot}`}
                >
                  <Text style={s.foodName} numberOfLines={1}>
                    {m.name}
                  </Text>
                  <Text style={s.foodMeta}>
                    {m.items.length} {m.items.length === 1 ? 'food' : 'foods'} · {r0(t.kcal)} kcal · P {r0(t.protein)}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    confirmDestructive(`Remove ${m.name}?`, 'It is removed from My meals. Foods you already logged stay.', 'Remove', async () => {
                      const next = myMeals.filter((x) => x.id !== m.id);
                      await saveMeals(db, next);
                      setMyMeals(next);
                    })
                  }
                  hitSlop={10}
                  accessibilityLabel={`Remove ${m.name} from My meals`}
                >
                  <Ionicons name="close" size={20} color={colors.mute} />
                </Pressable>
              </View>
            );
          })}
        </View>
      )}

      {recent.length > 0 && !q && (
        <View style={{ marginBottom: 8 }}>
          <Text style={s.section}>Log again</Text>
          <View style={s.chips}>
            {recent.map((e) => (
              <Pressable
                key={e.id}
                style={s.chip}
                onPress={() =>
                  save({
                    name: e.name,
                    grams: e.grams,
                    kcal: e.kcal,
                    protein: e.protein,
                    carbs: e.carbs,
                    fat: e.fat,
                    fiber: e.fiber,
                    sugar: e.sugar,
                    sodium: e.sodium,
                    micros: e.micros ?? null,
                    source: e.source,
                  })
                }
              >
                <Text style={s.chipText}>
                  {e.name} · {r0(e.kcal)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      <TextInput placeholderTextColor={colors.mute} style={s.search} placeholder="Search foods, e.g. adobo, kanin, Big Mac" value={q} onChangeText={setQ} clearButtonMode="while-editing" autoCorrect={false} />
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <FlatList
        ref={list}
        data={results}
        keyExtractor={(f) => f.name}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        ListEmptyComponent={<Text style={s.hint}>No match. Try another word, or add it by hand.</Text>}
        ListFooterComponent={<Text style={[s.hint, { marginTop: 12 }]}>Values are typical averages; home and restaurant portions vary. McDonald&apos;s items use McDonald&apos;s Philippines&apos; published values. Search in English or Filipino, e.g. kanin, manok, itlog.</Text>}
        renderItem={({ item }) => (
          <Pressable
            style={[s.food, picked?.name === item.name && { backgroundColor: colors.card }]}
            onPress={() => {
              setPicked(item);
              setGrams(String(item.serving));
              setManual(false);
              list.current?.scrollToOffset({ offset: 0, animated: true });
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={s.foodName}>{item.name}</Text>
              <Macros
                style={s.foodMeta}
                digits={1}
                prefix={item.servingLabel}
                protein={(item.protein * item.serving) / 100}
                carbs={(item.carbs * item.serving) / 100}
                fat={(item.fat * item.serving) / 100}
              />
            </View>
            <Text style={s.foodKcal}>{r0((item.kcal * item.serving) / 100)}</Text>
          </Pressable>
        )}
      />
    </KeyboardAvoidingView>
  );
}

const s = themed(() =>
  StyleSheet.create({
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
    chip: { borderWidth: 1, borderColor: colors.line, borderRadius: 20, paddingHorizontal: 14, minHeight: 38, justifyContent: 'center' },
    chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
    chipText: { color: colors.ink, fontWeight: '600' },
    capture: { flexDirection: 'row', gap: 10, marginBottom: 14 },
    capBtn: { flex: 1, height: 64, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 2 },
    capSec: { borderWidth: 1, borderColor: colors.line },
    capText: { color: colors.white, fontWeight: '700', fontSize: 13 },
    panel: { backgroundColor: colors.card, borderRadius: 16, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: colors.line },
    input: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.bg, borderRadius: 10, height: 46, paddingHorizontal: 12, fontSize: 16, color: colors.ink },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
    cell: { flexBasis: '30%', flexGrow: 1 },
    save: { backgroundColor: colors.accent, borderRadius: 12, height: 50, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
    saveText: { color: colors.white, fontSize: 16, fontWeight: '700' },
    pickedName: { fontSize: 18, fontWeight: '700', color: colors.ink, marginBottom: 10 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    unit: { color: colors.mute, fontSize: 16 },
    mult: { width: 46, height: 46, borderRadius: 10, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
    multText: { fontWeight: '700', color: colors.ink },
    hint: { color: colors.mute, fontSize: 13, marginTop: 6 },
    totalsRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 12, marginTop: 12 },
    totals: { color: colors.ink, fontSize: 14 },
    totalsBig: { fontSize: 22, fontWeight: '800', color: colors.ink },
    extras: { color: colors.mute, fontSize: 13, marginTop: 4 },
    section: { color: colors.mute, fontWeight: '600', marginBottom: 6 },
    search: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 14, height: 50, paddingHorizontal: 16, fontSize: 16, marginBottom: 6, color: colors.ink },
    food: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: colors.line, borderRadius: 12 },
    myMeal: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.line, padding: 12, marginBottom: 8 },
    foodName: { fontSize: 16, fontWeight: '600', color: colors.ink },
    foodMeta: { fontSize: 13, color: colors.mute, marginTop: 2 },
    foodKcal: { fontSize: 16, fontWeight: '700', color: colors.ink },
  }),
);
