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
import { DV, MICROS, pctDv, readMicros, scaleMicros, showMicro, type MicroKey, type MicroUnit } from '@/lib/micros';
import { cap, colors, SLOT_COLOR, SLOT_ICON, SLOTS, type Slot, themed } from '@/theme';
import { MAX_GRAMS } from '@/lib/entryCheck';

const SOURCE: Record<string, string> = {
  database: 'from the food list',
  manual: 'added by hand',
  barcode: 'from a barcode scan',
  photo: 'from a photo',
  recipe: 'from your recipe',
};

// Typed amounts, capped so a typo can't log a 50 kg portion (see lib/entryCheck).
const num = (v: string) => {
  const x = parseFloat(v.replace(',', '.'));
  return Number.isFinite(x) && x > 0 ? Math.min(x, MAX_GRAMS) : 0;
};

export default function EntryDetails() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [e, setE] = useState<Entry | null | undefined>(undefined); // undefined = loading, null = gone
  const [grams, setGrams] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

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

  // Every nutrient for the amount shown (it follows the grams box before saving, too).
  const micros = scaleMicros(readMicros(e.micros), f);
  const opt = (v: number | null | undefined) => (v == null ? null : v * f);
  const fiber = opt(e.fiber);
  const sugar = opt(e.sugar);
  const sodium = opt(e.sodium);
  const micro = (k: MicroKey) => micros[k] ?? null;
  const unit = (k: MicroKey) => MICROS.find((m) => m.key === k)!.unit;
  const dv = (k: MicroKey) => MICROS.find((m) => m.key === k)!.dv;
  const KEY_ROWS: { label: string; v: number | null; unit: MicroUnit; dv?: number; color: string }[] = [
    { label: 'Saturated fat', v: micro('satFat'), unit: 'g', dv: dv('satFat'), color: colors.fat },
    { label: 'Dietary fiber', v: fiber, unit: 'g', dv: DV.fiber, color: colors.fiber },
    { label: 'Total sugars', v: sugar, unit: 'g', color: colors.sugar },
    { label: 'Cholesterol', v: micro('cholesterol'), unit: 'mg', dv: dv('cholesterol'), color: colors.over },
    { label: 'Sodium', v: sodium, unit: 'mg', dv: DV.sodium, color: colors.sodium },
    { label: 'Potassium', v: micro('potassium'), unit: 'mg', dv: dv('potassium'), color: colors.protein },
    { label: 'Calcium', v: micro('calcium'), unit: 'mg', dv: dv('calcium'), color: colors.accent },
    { label: 'Iron', v: micro('iron'), unit: 'mg', dv: dv('iron'), color: colors.carbs },
  ];
  const knownCount = KEY_ROWS.filter((r) => r.v != null).length + Object.keys(micros).length;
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
    <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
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

      </View>

      {/* Key nutrients */}
      <Text style={s.section}>Key nutrients</Text>
      <View style={s.card}>
        <View style={s.keyGrid}>
          {KEY_ROWS.map((r) => (
            <KeyTile key={r.label} {...r} />
          ))}
        </View>
        {knownCount === 0 ? (
          <Text style={s.small}>Nutrient details weren&apos;t recorded for this food. Foods you log from now on keep them when they&apos;re known.</Text>
        ) : (
          <Text style={s.small}>% of the Daily Value for a 2,000 kcal diet. – means not known for this food.</Text>
        )}
      </View>

      {/* All nutrients, like a nutrition label */}
      <Pressable
        style={({ pressed }) => [s.allHead, pressed && { opacity: 0.7 }]}
        onPress={() => setShowAll((x) => !x)}
        accessibilityRole="button"
        accessibilityState={{ expanded: showAll }}
      >
        <Text style={[s.section, { marginTop: 0, marginBottom: 0, flex: 1 }]}>All nutrients</Text>
        <Text style={s.allToggle}>{showAll ? 'Hide' : 'Show'}</Text>
        <Ionicons name={showAll ? 'chevron-up' : 'chevron-down'} size={18} color={colors.accent} />
      </Pressable>
      {showAll && (
        <View style={s.card}>
          <LabelRow label="Calories" value={`${r0(e.kcal * f).toLocaleString()} kcal`} bold />
          <LabelRow label="Total carbohydrate" value={`${r1(e.carbs * f)} g`} pct={pctDv(e.carbs * f, DV.carbs)} bold />
          <LabelRow label="Dietary fiber" value={fiber == null ? null : showMicro(fiber, 'g')} pct={fiber == null ? null : pctDv(fiber, DV.fiber)} sub />
          <LabelRow label="Total sugars" value={sugar == null ? null : showMicro(sugar, 'g')} sub />
          <LabelRow label="Protein" value={`${r1(e.protein * f)} g`} pct={pctDv(e.protein * f, DV.protein)} bold />
          <LabelRow label="Total fat" value={`${r1(e.fat * f)} g`} pct={pctDv(e.fat * f, DV.fat)} bold />
          {(['satFat', 'transFat', 'polyFat', 'monoFat'] as const).map((k) => (
            <MicroRow key={k} k={k} v={micro(k)} sub />
          ))}
          <MicroRow k="cholesterol" v={micro('cholesterol')} bold />

          <Text style={s.group}>Minerals</Text>
          <LabelRow label="Sodium" value={sodium == null ? null : showMicro(sodium, 'mg')} pct={sodium == null ? null : pctDv(sodium, DV.sodium)} />
          {MICROS.filter((m) => m.group === 'mineral').map((m) => (
            <MicroRow key={m.key} k={m.key} v={micro(m.key)} />
          ))}

          <Text style={s.group}>Vitamins</Text>
          {MICROS.filter((m) => m.group === 'vitamin').map((m) => (
            <MicroRow key={m.key} k={m.key} v={micro(m.key)} />
          ))}
          <Text style={[s.small, { marginTop: 10 }]}>
            {e.source === 'database'
              ? 'Built-in foods list the key nutrients above. Scanned products show everything their label lists.'
              : e.source === 'barcode'
                ? 'From the product\'s nutrition label on Open Food Facts. Labels often list only some vitamins and minerals.'
                : e.source === 'photo'
                  ? 'Estimated by AI from the photo or description, so treat these as a rough guide.'
                  : e.source === 'recipe'
                    ? 'Added up from the ingredients in your recipe. Ingredients that don\'t list a nutrient aren\'t counted in it.'
                    : 'Only what was entered for this food is known.'}{' '}
            – means not known. Unit: {unit('vitA')} = micrograms.
          </Text>
        </View>
      )}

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
            <TextInput placeholderTextColor={colors.mute}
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

function KeyTile({ label, v, unit, dv, color }: { label: string; v: number | null; unit: MicroUnit; dv?: number; color: string }) {
  const pct = v == null ? null : pctDv(v, dv);
  return (
    <View style={s.tile} accessibilityLabel={`${label}: ${v == null ? 'not known' : showMicro(v, unit)}${pct != null ? `, ${pct}% of daily value` : ''}`}>
      <Text style={s.tileLabel} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[s.tileVal, v == null && { color: colors.mute }]}>{v == null ? '–' : showMicro(v, unit)}</Text>
      <View style={s.tileTrack}>
        {pct != null && <View style={[s.tileFill, { width: `${Math.min(100, Math.max(pct, 2))}%`, backgroundColor: color }]} />}
      </View>
      <Text style={s.tilePct}>{pct != null ? `${pct}% DV` : v == null ? ' ' : 'No DV'}</Text>
    </View>
  );
}

function LabelRow({ label, value, pct, bold, sub }: { label: string; value: string | null; pct?: number | null; bold?: boolean; sub?: boolean }) {
  return (
    <View style={[s.lRow, sub && { paddingLeft: 16 }]}>
      <Text style={[s.lLabel, bold && { fontWeight: '800' }]}>{label}</Text>
      <Text style={[s.lVal, value == null && { color: colors.mute, fontWeight: '500' }]}>{value ?? '–'}</Text>
      <Text style={s.lPct}>{pct != null ? `${pct}%` : ''}</Text>
    </View>
  );
}

function MicroRow({ k, v, bold, sub }: { k: MicroKey; v: number | null; bold?: boolean; sub?: boolean }) {
  const m = MICROS.find((x) => x.key === k)!;
  return <LabelRow label={m.label} value={v == null ? null : showMicro(v, m.unit)} pct={v == null ? null : pctDv(v, m.dv)} bold={bold} sub={sub} />;
}

const s = themed(() =>
  StyleSheet.create({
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
    keyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
    tile: { width: '48%', flexGrow: 1, backgroundColor: colors.bg, borderRadius: 12, padding: 10 },
    tileLabel: { fontSize: 12, color: colors.mute, fontWeight: '600' },
    tileVal: { fontSize: 17, fontWeight: '800', color: colors.ink, marginTop: 2, fontVariant: ['tabular-nums'] },
    tileTrack: { height: 5, borderRadius: 3, backgroundColor: colors.line, marginTop: 6, overflow: 'hidden' },
    tileFill: { height: 5, borderRadius: 3 },
    tilePct: { fontSize: 11, color: colors.mute, marginTop: 3 },
    allHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, marginBottom: 8 },
    allToggle: { color: colors.accent, fontWeight: '700', fontSize: 14 },
    lRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: colors.line },
    lLabel: { flex: 1, fontSize: 14, color: colors.ink },
    lVal: { fontSize: 14, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
    lPct: { width: 46, textAlign: 'right', fontSize: 13, color: colors.mute, fontVariant: ['tabular-nums'] },
    group: { fontSize: 13, fontWeight: '800', color: colors.accent, marginTop: 14, marginBottom: 2, textTransform: 'uppercase', letterSpacing: 0.5 },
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
  }),
);
