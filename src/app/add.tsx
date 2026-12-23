import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { extrasText, Macros } from '@/components/Macros';
import { searchFoods, type Food } from '@/data/foods';
import { addEntry, getMeals, getRecipes, logItems, newId, recentFoods, saveMeals, type Entry } from '@/db';
import { confirmDestructive } from '@/lib/confirm';
import { mealTotals, type SavedMeal } from '@/lib/meals';
import { checkManual, kcalFromMacros, MAX_GRAMS } from '@/lib/entryCheck';
import { microsJson, scaleMicros } from '@/lib/micros';
import { recipeEntry, servingGrams, tooBig, type Recipe } from '@/lib/recipes';
import { defaultSlot, r0, r1, ymd } from '@/lib/dates';
import { cap, colors, SLOTS, type Slot, themed } from '@/theme';

const num = (v: string) => {
  const n = parseFloat(v.replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
};
/** Grams for a picked food, capped so a typo can't log a 50 kg portion. */
const gramsNum = (v: string) => Math.min(num(v), MAX_GRAMS);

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
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [recipeId, setRecipeId] = useState<string | null>(null);
  const [amount, setAmount] = useState('1');
  const [byGrams, setByGrams] = useState(false);
  const [manual, setManual] = useState(false);
  const [m, setM] = useState({ name: '', grams: '', kcal: '', protein: '', carbs: '', fat: '', fiber: '', sugar: '', sodium: '' });
  const [manualNote, setManualNote] = useState<{ text: string; warn: boolean } | null>(null);
  const list = useRef<FlatList<Food>>(null);

  // On focus, not just on opening, so a recipe made or edited on its own screen shows up here.
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      Promise.all([recentFoods(db), getMeals(db), getRecipes(db)]).then(([r, m, c]) => {
        if (!alive) return;
        setRecent(r);
        setMyMeals(m);
        setRecipes(c);
      });
      return () => {
        alive = false;
      };
    }, [db]),
  );

  const results = useMemo(() => searchFoods(q), [q]);
  const g = gramsNum(grams);
  const calc = (per100: number) => (per100 * g) / 100;

  // The recipe being logged, by servings or (when its cooked weight is known) by grams.
  const recipe = recipes.find((r) => r.id === recipeId) ?? null;
  const grammed = byGrams && !!recipe?.cookedGrams;
  const eaten = recipe ? recipeEntry(recipe, grammed ? num(amount) / servingGrams(recipe) : num(amount)) : null;
  const eatenTooBig = !!eaten && tooBig(eaten);
  const word = q.trim().toLowerCase();
  const shownRecipes = word ? recipes.filter((r) => r.name.toLowerCase().includes(word)) : recipes;

  const pickRecipe = (r: Recipe) => {
    setRecipeId(r.id);
    setAmount('1');
    setByGrams(false);
    setPicked(null);
    setManual(false);
    list.current?.scrollToOffset({ offset: 0, animated: true });
  };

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

  const manualFood = {
    grams: num(m.grams),
    kcal: num(m.kcal),
    protein: num(m.protein),
    carbs: num(m.carbs),
    fat: num(m.fat),
    fiber: m.fiber.trim() ? num(m.fiber) : null,
    sugar: m.sugar.trim() ? num(m.sugar) : null,
    sodium: m.sodium.trim() ? num(m.sodium) : null,
  };
  const manualCheck = checkManual(manualFood);

  const saveManual = () => {
    if (!m.name.trim()) return setManualNote({ text: 'Add a name for this food.', warn: false });
    if (manualCheck.errors.length) return setManualNote({ text: manualCheck.errors.join('\n'), warn: false });
    // A second look for numbers that don't add up; tapping Save again saves anyway.
    const warning = manualCheck.warnings.join('\n');
    if (warning && manualNote?.text !== warning) return setManualNote({ text: warning, warn: true });
    save({
      name: m.name.trim(),
      grams: num(m.grams),
      kcal: num(m.kcal) || kcalFromMacros(num(m.protein), num(m.carbs), num(m.fat)),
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
        <Pressable style={[s.capBtn, s.capSec]} onPress={() => { setManual(!manual); setPicked(null); setRecipeId(null); }}>
          <Ionicons name="create" size={22} color={colors.ink} />
          <Text style={[s.capText, { color: colors.ink }]}>By hand</Text>
        </Pressable>
      </View>

      {manual && (
        <View style={s.panel}>
          <TextInput placeholderTextColor={colors.mute} style={s.input} placeholder="Food name" value={m.name} onChangeText={(v) => { setM({ ...m, name: v }); setManualNote(null); }} />
          <View style={s.grid}>
            {(['grams', 'kcal', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sodium'] as const).map((k) => (
              <TextInput placeholderTextColor={colors.mute}
                key={k}
                style={[s.input, s.cell]}
                placeholder={k === 'grams' ? 'Grams' : k === 'kcal' ? 'kcal' : k === 'sodium' ? 'Sodium mg' : `${cap(k)} g`}
                keyboardType="decimal-pad"
                value={m[k]}
                onChangeText={(v) => {
                  setM({ ...m, [k]: v });
                  setManualNote(null);
                }}
                accessibilityLabel={k === 'grams' ? 'Grams' : k === 'kcal' ? 'Calories' : k === 'sodium' ? 'Sodium in milligrams' : `${cap(k)} in grams`}
              />
            ))}
          </View>
          <Text style={s.hint}>Fiber, sugar and sodium are optional. Leave calories empty to work them out from the macros.</Text>
          {manualNote && (
            <Text style={[s.manualNote, manualNote.warn && s.manualWarn]} accessibilityLiveRegion="polite">
              {manualNote.text}
            </Text>
          )}
          <Pressable style={s.save} onPress={saveManual}>
            <Text style={s.saveText}>{manualNote?.warn ? 'Save anyway' : 'Save'}</Text>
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

      {recipe && eaten && (
        <View style={s.panel}>
          <View style={s.recipeHead}>
            <Text style={[s.pickedName, { flex: 1 }]}>{recipe.name}</Text>
            <Pressable
              onPress={() => router.push({ pathname: '/recipe', params: { id: recipe.id } })}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={`Edit ${recipe.name}`}
            >
              <Text style={s.edit}>Edit</Text>
            </Pressable>
          </View>
          <View style={s.row}>
            <TextInput
              style={[s.input, { flex: 1, minWidth: 0 }]}
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
              selectTextOnFocus
              accessibilityLabel={grammed ? 'Grams' : 'Servings'}
            />
            <Text style={s.unit}>{grammed ? 'g' : num(amount) === 1 ? 'serving' : 'servings'}</Text>
            {[0.5, 1, 2].map((x) => (
              <Pressable key={x} style={s.mult} onPress={() => setAmount(String(grammed ? r0(servingGrams(recipe) * x) : x))} accessibilityLabel={`${x === 0.5 ? 'Half a' : x} ${x === 2 ? 'servings' : 'serving'}`}>
                <Text style={s.multText}>{x === 0.5 ? '½' : x}×</Text>
              </Pressable>
            ))}
          </View>
          {recipe.cookedGrams ? (
            <View style={s.unitRow}>
              <Text style={[s.hint, { marginTop: 0 }]}>1 serving = {r0(servingGrams(recipe))} g</Text>
              <Pressable
                onPress={() => {
                  setAmount(String(grammed ? 1 : r0(servingGrams(recipe))));
                  setByGrams(!grammed);
                }}
                hitSlop={10}
                accessibilityRole="button"
              >
                <Text style={s.edit}>{grammed ? 'Use servings' : 'Use grams'}</Text>
              </Pressable>
            </View>
          ) : (
            <Text style={s.hint}>The recipe makes {recipe.servings} {recipe.servings === 1 ? 'serving' : 'servings'}. Add its cooked weight to log in grams.</Text>
          )}
          <View style={s.totalsRow}>
            <Text style={s.totalsBig}>{r0(eaten.kcal).toLocaleString()} kcal</Text>
            <Macros style={s.totals} digits={1} protein={eaten.protein} carbs={eaten.carbs} fat={eaten.fat} />
          </View>
          {!!extrasText(eaten) && <Text style={s.extras}>{extrasText(eaten)}</Text>}
          {eatenTooBig && <Text style={s.manualNote}>That&apos;s too much for one entry. Check the amount.</Text>}
          <Pressable style={[s.save, (!num(amount) || eatenTooBig) && { opacity: 0.4 }]} disabled={!num(amount) || eatenTooBig} onPress={() => save(eaten)}>
            <Text style={s.saveText}>Save to {slot}</Text>
          </Pressable>
        </View>
      )}

      {(!q || shownRecipes.length > 0) && (
        <View style={{ marginBottom: 12 }}>
          <Text style={s.section}>My recipes</Text>
          {shownRecipes.map((r) => {
            const one = recipeEntry(r, 1);
            return (
              <Pressable
                key={r.id}
                style={({ pressed }) => [s.myMeal, r.id === recipeId && { borderColor: colors.accent }, pressed && { opacity: 0.6 }]}
                onPress={() => pickRecipe(r)}
                accessibilityLabel={`${r.name}, ${r0(one.kcal)} calories per serving`}
              >
                <View style={{ flex: 1 }}>
                  <Text style={s.foodName} numberOfLines={1}>
                    {r.name}
                  </Text>
                  <Text style={s.foodMeta}>
                    1 serving · {r0(one.kcal)} kcal · P {r0(one.protein)}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.mute} />
              </Pressable>
            );
          })}
          {!q && (
            <Pressable style={s.newRecipe} onPress={() => router.push('/recipe')} accessibilityRole="button">
              <Ionicons name="add" size={18} color={colors.accent} />
              <Text style={s.edit}>{recipes.length ? 'New recipe' : 'Build a recipe from what you cook'}</Text>
            </Pressable>
          )}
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
        ListFooterComponent={<Text style={[s.hint, { marginTop: 12 }]}>Values are typical averages; home and restaurant portions vary. Many Filipino dishes are worked out from a typical home recipe, so build your own under My recipes when you cook it differently. McDonald&apos;s items use McDonald&apos;s Philippines&apos; published values. Search in English or Filipino, e.g. kanin, manok, itlog.</Text>}
        renderItem={({ item }) => (
          <Pressable
            style={[s.food, picked?.name === item.name && { backgroundColor: colors.card }]}
            onPress={() => {
              setPicked(item);
              setRecipeId(null);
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
    recipeHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    edit: { color: colors.accent, fontWeight: '700', fontSize: 14 },
    unitRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 8 },
    newRecipe: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' },
    foodName: { fontSize: 16, fontWeight: '600', color: colors.ink },
    foodMeta: { fontSize: 13, color: colors.mute, marginTop: 2 },
    foodKcal: { fontSize: 16, fontWeight: '700', color: colors.ink },
    manualNote: { color: colors.ink, backgroundColor: colors.overSoft, borderRadius: 10, padding: 10, marginTop: 8, lineHeight: 20 },
    manualWarn: { backgroundColor: colors.note },
  }),
);
