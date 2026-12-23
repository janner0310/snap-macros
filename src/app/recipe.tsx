// Build or edit a recipe: the ingredients of the whole pot, how many servings it makes,
// and what one serving comes to.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { extrasText, Macros } from '@/components/Macros';
import { searchIngredients, type Food } from '@/data/foods';
import { getProducts, getRecipes, newId, saveRecipes } from '@/db';
import { confirmDestructive } from '@/lib/confirm';
import { r0, r1 } from '@/lib/dates';
import { checkManual, kcalFromMacros } from '@/lib/entryCheck';
import { fromFood, fromHand, MAX_INGREDIENTS, productFood, recipeProblem, recipeTotals, servingGrams, type Ingredient } from '@/lib/recipes';
import { colors, themed } from '@/theme';

const num = (v: string) => {
  const x = parseFloat(v.replace(',', '.'));
  return Number.isFinite(x) && x > 0 ? x : 0;
};

/** One ingredient on screen; the grams stay as typed so the box can be cleared and retyped. */
type Row = { key: string; item: Ingredient; grams: string };
const toRow = (item: Ingredient): Row => ({ key: newId(), item, grams: String(r1(item.grams)) });

const HAND = { name: '', grams: '', kcal: '', protein: '', carbs: '', fat: '', sodium: '' };
const RESULTS = 8;

export default function RecipeScreen() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [ready, setReady] = useState(false);
  const [name, setName] = useState('');
  const [servings, setServings] = useState('4');
  const [cooked, setCooked] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [scanned, setScanned] = useState<Food[]>([]);
  const [q, setQ] = useState('');
  const [hand, setHand] = useState<typeof HAND | null>(null);
  const [handNote, setHandNote] = useState<{ text: string; warn: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [changed, setChanged] = useState(false);

  // A long recipe shouldn't vanish because of one swipe or a tap on Back.
  const allowLeaving = usePreventRemove(changed, ({ repeat }) =>
    confirmDestructive('Discard your changes?', 'This recipe hasn’t been saved.', 'Discard', () => {
      setChanged(false);
      repeat();
    }),
  );
  const leave = () => {
    setChanged(false);
    allowLeaving();
    router.back();
  };

  useEffect(() => {
    let alive = true;
    Promise.all([getRecipes(db), getProducts(db)]).then(([all, products]) => {
      if (!alive) return;
      const r = id ? all.find((x) => x.id === id) : undefined;
      if (r) {
        setName(r.name);
        setServings(String(r1(r.servings)));
        setCooked(r.cookedGrams ? String(r0(r.cookedGrams)) : '');
        setRows(r.items.map(toRow));
      }
      setScanned(products.map(productFood));
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [db, id]);

  const results = useMemo(() => (q.trim() ? searchIngredients(q, scanned).slice(0, RESULTS) : []), [q, scanned]);

  // An untouched amount keeps its exact saved grams; the box shows it rounded.
  const items = rows.map(({ item, grams }) => ({ ...item, grams: grams === String(r1(item.grams)) ? item.grams : num(grams) }));
  const draft = { name: name.trim(), servings: num(servings), cookedGrams: num(cooked) || null, items };
  const totals = recipeTotals(items);
  const n = draft.servings || 1;
  const per = (v: number | null) => (v == null ? null : v / n);

  const touch = () => {
    setError(null);
    setChanged(true);
  };

  const addItem = (item: Ingredient) => {
    if (rows.length >= MAX_INGREDIENTS) return setError(`A recipe can have up to ${MAX_INGREDIENTS} ingredients.`);
    setRows([...rows, toRow(item)]);
    setQ('');
    touch();
  };

  const addHand = () => {
    if (!hand) return;
    const h = {
      name: hand.name.trim().slice(0, 100),
      grams: num(hand.grams),
      kcal: num(hand.kcal) || kcalFromMacros(num(hand.protein), num(hand.carbs), num(hand.fat)),
      protein: num(hand.protein),
      carbs: num(hand.carbs),
      fat: num(hand.fat),
      sodium: hand.sodium.trim() ? num(hand.sodium) : null,
    };
    if (!h.name) return setHandNote({ text: 'Add a name for this ingredient.', warn: false });
    if (!h.grams) return setHandNote({ text: 'Enter the grams you used.', warn: false });
    const check = checkManual(h);
    if (check.errors.length) return setHandNote({ text: check.errors.join('\n'), warn: false });
    // Numbers that don't add up get one warning; tapping again adds it anyway.
    const warning = check.warnings.join('\n');
    if (warning && handNote?.text !== warning) return setHandNote({ text: warning, warn: true });
    addItem(fromHand(h));
    setHand(null);
    setHandNote(null);
  };

  const save = async () => {
    const problem = recipeProblem(draft);
    if (problem) return setError(problem);
    setSaving(true);
    try {
      const all = await getRecipes(db);
      const next = { ...draft, id: id ?? newId() };
      await saveRecipes(db, all.some((x) => x.id === next.id) ? all.map((x) => (x.id === next.id ? next : x)) : [next, ...all]);
      leave();
    } catch {
      setError('Could not save the recipe. Try again.');
      setSaving(false);
    }
  };

  const remove = () =>
    confirmDestructive(`Delete ${name.trim() || 'this recipe'}?`, 'Servings you already logged stay in your history.', 'Delete', async () => {
      await saveRecipes(db, (await getRecipes(db)).filter((x) => x.id !== id));
      leave();
    });

  if (!ready) return <ActivityIndicator style={{ marginTop: 40 }} color={colors.accent} />;

  return (
    <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: id ? 'Edit recipe' : 'New recipe' }} />

      <TextInput
        placeholderTextColor={colors.mute}
        style={[s.input, s.nameInput]}
        placeholder="Recipe name, e.g. Mama's adobo"
        value={name}
        onChangeText={(v) => {
          setName(v);
          touch();
        }}
        maxLength={60}
        accessibilityLabel="Recipe name"
      />

      <Text style={s.section}>Ingredients for the whole pot</Text>
      {rows.length > 0 && (
        <View style={s.card}>
          {rows.map((r, i) => (
            <View key={r.key} style={[s.item, i > 0 && s.itemLine]}>
              <View style={{ flex: 1 }}>
                <Text style={s.name} numberOfLines={2}>
                  {r.item.name}
                </Text>
                <Text style={s.meta}>{r0((items[i].kcal * items[i].grams) / 100).toLocaleString()} kcal</Text>
              </View>
              <TextInput
                style={[s.input, s.grams]}
                keyboardType="decimal-pad"
                value={r.grams}
                onChangeText={(v) => {
                  setRows(rows.map((x) => (x.key === r.key ? { ...x, grams: v } : x)));
                  touch();
                }}
                selectTextOnFocus
                accessibilityLabel={`Grams of ${r.item.name}`}
              />
              <Text style={s.meta}>g</Text>
              <Pressable accessibilityRole="button" onPress={() => { setRows(rows.filter((x) => x.key !== r.key)); touch(); }} hitSlop={10} accessibilityLabel={`Remove ${r.item.name}`}>
                <Ionicons name="close" size={20} color={colors.mute} />
              </Pressable>
            </View>
          ))}
        </View>
      )}

      <TextInput
        placeholderTextColor={colors.mute}
        style={s.search}
        placeholder="Add an ingredient, e.g. manok, toyo, suka"
        value={q}
        onChangeText={setQ}
        clearButtonMode="while-editing"
        autoCorrect={false}
        accessibilityLabel="Search ingredients"
      />
      {!!q.trim() && (
        <View style={s.results}>
          {results.map((f, i) => (
            <Pressable
              accessibilityRole="button"
              key={`${f.name}-${i}`}
              style={({ pressed }) => [s.result, i > 0 && s.itemLine, pressed && { opacity: 0.6 }]}
              onPress={() => addItem(fromFood(f))}
              accessibilityLabel={`Add ${f.name}`}
            >
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{f.name}</Text>
                <Text style={s.meta}>
                  {f.servingLabel} · {r1(f.serving)} g · {r0((f.kcal * f.serving) / 100)} kcal
                </Text>
              </View>
              <Ionicons name="add-circle" size={24} color={colors.accent} />
            </Pressable>
          ))}
          {!results.length && <Text style={[s.hint, { padding: 12 }]}>No match. Try another word, or add it by hand.</Text>}
        </View>
      )}

      {hand ? (
        <View style={s.card}>
          <TextInput
            placeholderTextColor={colors.mute}
            style={s.input}
            placeholder="Ingredient name"
            value={hand.name}
            onChangeText={(v) => {
              setHand({ ...hand, name: v });
              setHandNote(null);
            }}
          />
          <View style={s.grid}>
            {(['grams', 'kcal', 'protein', 'carbs', 'fat', 'sodium'] as const).map((k) => (
              <TextInput
                key={k}
                placeholderTextColor={colors.mute}
                style={[s.input, s.cell]}
                placeholder={k === 'grams' ? 'Grams used' : k === 'kcal' ? 'kcal' : k === 'sodium' ? 'Sodium mg' : `${k[0].toUpperCase()}${k.slice(1)} g`}
                keyboardType="decimal-pad"
                value={hand[k]}
                onChangeText={(v) => {
                  setHand({ ...hand, [k]: v });
                  setHandNote(null);
                }}
                accessibilityLabel={k === 'grams' ? 'Grams used' : k === 'kcal' ? 'Calories' : k === 'sodium' ? 'Sodium in milligrams' : `${k} in grams`}
              />
            ))}
          </View>
          <Text style={s.hint}>Enter the numbers for the amount you used, not per 100 g. Sodium is optional.</Text>
          {handNote && (
            <Text style={[s.note, handNote.warn && s.warn]} accessibilityLiveRegion="polite">
              {handNote.text}
            </Text>
          )}
          <View style={s.two}>
            <Pressable accessibilityRole="button" style={[s.btn, s.btnSec, { flex: 1 }]} onPress={() => { setHand(null); setHandNote(null); }}>
              <Text style={[s.btnText, { color: colors.accent }]}>Cancel</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={[s.btn, { flex: 1 }]} onPress={addHand}>
              <Text style={s.btnText}>{handNote?.warn ? 'Add anyway' : 'Add'}</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable accessibilityRole="button" style={s.link} onPress={() => setHand({ ...HAND, name: results.length ? '' : q.trim() })}>
          <Ionicons name="create-outline" size={18} color={colors.accent} />
          <Text style={s.linkText}>Add an ingredient by hand</Text>
        </Pressable>
      )}
      <Text style={[s.hint, { marginBottom: 14 }]}>Products you scanned before show up in the search too. Weigh meat without the bones when you can.</Text>

      <Text style={s.section}>Servings</Text>
      <View style={s.card}>
        <View style={s.line}>
          <Text style={s.label}>Makes how many servings?</Text>
          <TextInput
            style={[s.input, s.grams]}
            keyboardType="decimal-pad"
            value={servings}
            onChangeText={(v) => {
              setServings(v);
              touch();
            }}
            selectTextOnFocus
            accessibilityLabel="Number of servings"
          />
        </View>
        <View style={[s.line, { marginTop: 10 }]}>
          <Text style={s.label}>Weight when cooked (optional)</Text>
          <TextInput
            placeholderTextColor={colors.mute}
            style={[s.input, s.grams]}
            placeholder="g"
            keyboardType="decimal-pad"
            value={cooked}
            onChangeText={(v) => {
              setCooked(v);
              touch();
            }}
            accessibilityLabel="Weight when cooked, in grams"
          />
        </View>
        <Text style={s.hint}>Weigh the finished dish without the pot if you want to log your portion in grams.</Text>
      </View>

      {items.length > 0 && (
        <View style={s.card} accessibilityLiveRegion="polite">
          <Text style={s.meta}>One serving{totals.grams > 0 && draft.cookedGrams ? ` · about ${r0(servingGrams({ ...draft, servings: n }))} g` : ''}</Text>
          <Text style={s.big}>{r0(totals.kcal / n).toLocaleString()} kcal</Text>
          <Macros style={s.macros} digits={1} protein={totals.protein / n} carbs={totals.carbs / n} fat={totals.fat / n} />
          {!!extrasText(totals) && <Text style={s.hint}>{extrasText({ fiber: per(totals.fiber), sugar: per(totals.sugar), sodium: per(totals.sodium) })}</Text>}
          {totals.partial.length > 0 && <Text style={s.hint}>Some ingredients don&apos;t list {listText(totals.partial)}, so the real amount is higher.</Text>}
          <Text style={[s.hint, s.whole]}>Whole pot: {r0(totals.kcal).toLocaleString()} kcal, {r0(totals.protein)} g protein</Text>
        </View>
      )}

      {error && (
        <Text style={s.note} accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
      <Pressable accessibilityRole="button" style={[s.btn, saving && { opacity: 0.5 }]} disabled={saving} onPress={save}>
        <Text style={s.btnText}>Save recipe</Text>
      </Pressable>
      {!!id && (
        <Pressable accessibilityRole="button" style={[s.link, { alignSelf: 'center', marginTop: 8 }]} onPress={remove}>
          <Ionicons name="trash-outline" size={18} color={colors.over} />
          <Text style={[s.linkText, { color: colors.over }]}>Delete recipe</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

/** "fiber", "fiber and sugar", "fiber, sugar and sodium". */
const listText = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);

const s = themed(() =>
  StyleSheet.create({
    page: { padding: 16, paddingBottom: 40, backgroundColor: colors.bg, flexGrow: 1 },
    section: { fontSize: 16, fontWeight: '800', color: colors.ink, marginTop: 4, marginBottom: 8 },
    card: { backgroundColor: colors.card, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: colors.line, marginBottom: 14 },
    item: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
    itemLine: { borderTopWidth: 1, borderTopColor: colors.line },
    name: { fontSize: 15, fontWeight: '600', color: colors.ink },
    meta: { fontSize: 13, color: colors.mute, marginTop: 1 },
    input: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.bg, borderRadius: 10, height: 46, paddingHorizontal: 12, fontSize: 16, color: colors.ink },
    nameInput: { backgroundColor: colors.card, fontWeight: '600', marginBottom: 14 },
    grams: { width: 84, textAlign: 'right' },
    search: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 14, height: 50, paddingHorizontal: 16, fontSize: 16, color: colors.ink, marginBottom: 8 },
    results: { backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.line, marginBottom: 8 },
    result: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12, minHeight: 48 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
    cell: { flexBasis: '30%', flexGrow: 1 },
    hint: { color: colors.mute, fontSize: 13, lineHeight: 18, marginTop: 6 },
    note: { color: colors.ink, backgroundColor: colors.overSoft, borderRadius: 10, padding: 10, marginTop: 8, lineHeight: 20 },
    warn: { backgroundColor: colors.note },
    two: { flexDirection: 'row', gap: 10 },
    line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    label: { flex: 1, fontSize: 15, color: colors.ink },
    big: { fontSize: 26, fontWeight: '800', color: colors.ink, marginTop: 2 },
    macros: { color: colors.ink, fontSize: 15, marginTop: 4 },
    whole: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8, marginTop: 10 },
    btn: { backgroundColor: colors.accent, borderRadius: 12, height: 50, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
    btnSec: { backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line },
    btnText: { color: colors.white, fontSize: 16, fontWeight: '700' },
    link: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' },
    linkText: { color: colors.accent, fontWeight: '700', fontSize: 15 },
  }),
);
