// "What fits my macros?": foods and portions that match what's left of today's targets.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Macros } from '@/components/Macros';
import { avoidLabel } from '@/data/contains';
import { logItems, saveHiddenFits } from '@/db';
import { r0 } from '@/lib/dates';
import { DONE_KCAL, findFits, fitNotes, LIGHT, lightFits, macroList, MEAL_SLOTS, mealNeed, mealsAfter, nextMeal, reached, reachedText, type Fit, type Idea, type MealSlot } from '@/lib/fits';
import { loadFits, type FitsData } from '@/lib/fitsLoad';
import { cap, colors, SLOT_COLOR, SLOT_ICON, themed } from '@/theme';

const PAGE = 6;
const FIT_LABEL: Record<Fit, string> = { great: 'Great fit', good: 'Good fit', close: 'Close' };
/** "your snack and dinner" */
const listMeals = (m: string[]) => `your ${m.length > 1 ? `${m.slice(0, -1).join(', ')} and ${m[m.length - 1]}` : m[0]}`;

export default function WhatFits() {
  const db = useSQLiteContext();
  const [data, setData] = useState<FitsData | null>(null);
  const [picked, setPicked] = useState<MealSlot | null>(null);
  const [everything, setEverything] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [saving, setSaving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      loadFits(db).then((d) => alive && setData(d));
      return () => {
        alive = false;
      };
    }, [db]),
  );

  const slot = data ? (picked ?? nextMeal(data.now, data.logged)) : 'lunch';
  const done = !!data && data.left.kcal < DONE_KCAL;
  // With an eating disorder, no cheering for a number and no list of "light" foods.
  const gentle = !!data?.care?.includes('eating_disorder');
  const plan = useMemo(() => {
    if (!data) return null;
    if (done) return { need: { ...LIGHT, capped: false }, ideas: gentle ? [] : lightFits(data) };
    const need = mealNeed(data.left, data.goals.kcal, slot, data.logged, everything);
    return { need, ideas: findFits({ ...data, need, slot }) };
  }, [data, done, gentle, slot, everything]);

  if (!data || !plan) return <ActivityIndicator style={{ marginTop: 40 }} color={colors.accent} />;

  const { need, ideas } = plan;
  const { left } = data;
  // A macro is already reached: the ideas below fill the others.
  const reach = done ? null : reached(left, data.goals);
  const later = mealsAfter(slot, data.logged);
  const choose = (m: MealSlot) => {
    setPicked(m);
    setEverything(false);
    setShown(PAGE);
  };
  const log = async (i: Idea) => {
    if (saving) return;
    setSaving(true);
    try {
      await logItems(db, i.parts.map((p) => p.item), data.date, slot);
      router.back();
    } finally {
      setSaving(false);
    }
  };
  const setHidden = async (hidden: string[]) => {
    setData({ ...data, hidden });
    await saveHiddenFits(db, hidden);
  };

  return (
    <ScrollView contentContainerStyle={s.page}>
      <View style={s.left}>
        <Left label="kcal" value={left.kcal} color={colors.ink} />
        <Left label="protein" value={left.protein} unit="g" color={colors.protein} />
        <Left label="carbs" value={left.carbs} unit="g" color={colors.carbs} />
        <Left label="fat" value={left.fat} unit="g" color={colors.fat} />
      </View>

      <View style={s.slots}>
        {MEAL_SLOTS.map((m) => {
          const on = m === slot;
          return (
            <Pressable
              key={m}
              style={[s.slot, on && { backgroundColor: SLOT_COLOR[m].bg, borderColor: SLOT_COLOR[m].fg }]}
              onPress={() => choose(m)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
            >
              <Ionicons name={SLOT_ICON[m]} size={18} color={on ? SLOT_COLOR[m].fg : colors.mute} />
              <Text style={[s.slotText, on && { color: colors.ink }]}>{cap(m)}</Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable style={({ pressed }) => [s.avoid, pressed && { opacity: 0.7 }]} onPress={() => router.push('/avoid')} accessibilityRole="button">
        <Ionicons name={data.avoid.length ? 'funnel' : 'funnel-outline'} size={16} color={colors.accent} />
        <Text style={s.avoidText}>{data.avoid.length ? `Leaving out: ${data.avoid.map(avoidLabel).join(', ')}` : 'No pork? Allergies? Set foods to leave out'}</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.mute} />
      </Pressable>

      {done ? (
        <View style={s.note}>
          <Text style={s.noteTitle}>{gentle ? 'You’ve had what you planned today' : 'You’ve had today’s calories 👏'}</Text>
          <Text style={s.noteText}>
            {gentle
              ? 'If you’re still hungry, eat something you enjoy. Your body needs the fuel.'
              : 'Still hungry? Eat something. These are light, and one day over won’t undo your progress.'}
          </Text>
        </View>
      ) : (
        <View style={{ marginBottom: 14 }}>
          {reach && (
            <View style={s.note}>
              <Text style={s.noteTitle}>{gentle ? `These add ${macroList(reach.missing)}` : reachedText(reach, left).title}</Text>
              <Text style={s.noteText}>
                {gentle ? 'Pick what you feel like eating.' : `These ideas add the ${macroList(reach.missing)} you still need.`}
                {/* Extra protein isn't fine for everyone, with kidney disease for example. */}
                {reach.done.includes('protein') && !gentle && !data.care?.includes('condition') ? ' A bit more protein is fine too.' : ''}
              </Text>
            </View>
          )}
          <Text style={s.need}>
            About {r0(need.kcal).toLocaleString()} kcal{need.protein >= 5 ? ` and ${r0(need.protein)} g protein` : ''} for {slot}
          </Text>
          <Text style={s.small}>
            {need.capped
              ? 'You have a lot left, so this is sized as one big meal. Keep the rest for another one.'
              : everything
                ? 'Using everything you have left today.'
                : later.length
                  ? `Leaves room for ${listMeals(later)}.`
                  : 'That’s everything you have left today.'}
          </Text>
          {later.length > 0 && (
            <Pressable
              onPress={() => {
                setEverything(!everything);
                setShown(PAGE);
              }}
              hitSlop={8}
              style={s.link}
              accessibilityRole="button"
            >
              <Text style={s.linkText}>{everything ? `Leave room for ${listMeals(later)}` : 'Use everything I have left'}</Text>
            </Pressable>
          )}
        </View>
      )}

      {ideas.slice(0, shown).map((i) => (
        <View key={i.id} style={s.card}>
          <View style={s.cardTop}>
            {!done && (
              <View style={[s.tag, i.fit === 'great' && { backgroundColor: colors.accentSoft }]}>
                <Text style={[s.tagText, i.fit === 'great' && { color: colors.accent }]}>{FIT_LABEL[i.fit]}</Text>
              </View>
            )}
            {i.mine && <Text style={s.mine}>{i.group === 'recipe' ? 'Your recipe' : i.group === 'saved meal' ? 'Your saved meal' : 'You eat this'}</Text>}
            <View style={{ flex: 1 }} />
            <Pressable onPress={() => setHidden([...data.hidden, i.main])} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Don't suggest ${i.main}`}>
              <Text style={s.hide}>Not for me</Text>
            </Pressable>
          </View>
          {i.title && <Text style={s.title}>{i.title}</Text>}
          {i.parts.map((p, n) => (
            <View key={n} style={s.part}>
              <Text style={[s.partName, !!i.title && { fontWeight: '500' }]}>{p.name}</Text>
              <Text style={s.partAmount}>
                {p.amount}
                {p.item.grams > 0 && !/\d g\b/.test(p.amount) ? ` · ${r0(p.item.grams)} g` : ''}
              </Text>
            </View>
          ))}
          <View style={s.totals}>
            <Text style={s.kcal}>{r0(i.total.kcal).toLocaleString()} kcal</Text>
            <Macros style={s.macros} protein={i.total.protein} carbs={i.total.carbs} fat={i.total.fat} />
          </View>
          {i.unsure && <Text style={s.unsure}>We don&apos;t know everything in this. Check it for {data.avoid.map(avoidLabel).join(', ')}.</Text>}
          {!done &&
            fitNotes(i, need, left, data.sodiumToday, reach).map((t) => (
              <Text key={t} style={s.small}>
                {t}
              </Text>
            ))}
          <Pressable
            style={({ pressed }) => [s.log, (pressed || saving) && { opacity: 0.6 }]}
            onPress={() => log(i)}
            disabled={saving}
            accessibilityRole="button"
            accessibilityLabel={`Log ${i.title ?? i.parts.map((p) => p.name).join(' and ')} to ${slot}`}
          >
            <Ionicons name="add" size={18} color={colors.accent} />
            <Text style={s.logText}>Log to {slot}</Text>
          </Pressable>
        </View>
      ))}

      {!ideas.length && !done && <Text style={s.small}>Nothing in the list fits this meal{data.avoid.length ? ' and your filters' : ''}. Try another meal, or search for a food.</Text>}
      {ideas.length > shown && (
        <Pressable style={s.more} onPress={() => setShown(shown + PAGE)} accessibilityRole="button">
          <Text style={s.linkText}>Show more ideas</Text>
        </Pressable>
      )}
      <Pressable style={s.more} onPress={() => router.push({ pathname: '/add', params: { date: data.date, slot } })} accessibilityRole="button">
        <Text style={s.linkText}>Search all foods</Text>
      </Pressable>

      <Text style={s.foot}>
        These go by calories, protein, carbs and fat, using typical portions and recipes.{data.avoid.length ? ' If you have an allergy, always check the label or ask the cook.' : ''}
        {data.care?.includes('condition') || data.care?.includes('pregnant') ? ' Follow what your doctor or dietitian told you first.' : ''}
      </Text>
      {data.hidden.length > 0 && (
        <Pressable onPress={() => setHidden([])} hitSlop={8} style={s.link} accessibilityRole="button">
          <Text style={s.linkText}>Suggest the {data.hidden.length === 1 ? 'food' : `${data.hidden.length} foods`} I hid again</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

/** One number of what's left today. Below zero it says how much over. */
function Left({ label, value, unit, color }: { label: string; value: number; unit?: string; color: string }) {
  const v = r0(value);
  return (
    <View style={s.leftItem}>
      <Text style={[s.leftNum, { color }]}>
        {Math.abs(v).toLocaleString()}
        {unit ? <Text style={s.leftUnit}> {unit}</Text> : null}
      </Text>
      <Text style={s.leftLabel}>
        {label} {v < 0 ? 'over' : 'left'}
      </Text>
    </View>
  );
}

const s = themed(() =>
  StyleSheet.create({
    page: { padding: 16, paddingBottom: 40 },
    left: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, paddingVertical: 14, paddingHorizontal: 6, marginBottom: 14 },
    leftItem: { flex: 1, alignItems: 'center' },
    leftNum: { fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
    leftUnit: { fontSize: 13, fontWeight: '600' },
    leftLabel: { fontSize: 12, color: colors.mute, marginTop: 2 },
    slots: { flexDirection: 'row', gap: 8, marginBottom: 14 },
    slot: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 54, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
    slotText: { fontSize: 12, fontWeight: '600', color: colors.mute },
    avoid: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 14 },
    avoidText: { flex: 1, fontSize: 14, fontWeight: '600', color: colors.ink },
    unsure: { fontSize: 13, color: colors.ink, backgroundColor: colors.note, borderRadius: 10, padding: 10, marginTop: 8, lineHeight: 18 },
    need: { fontSize: 17, fontWeight: '700', color: colors.ink },
    small: { fontSize: 13, color: colors.mute, marginTop: 4, lineHeight: 18 },
    link: { alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center' },
    linkText: { color: colors.accent, fontWeight: '700', fontSize: 14 },
    note: { backgroundColor: colors.accentSoft, borderRadius: 16, padding: 14, marginBottom: 14 },
    noteTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
    noteText: { fontSize: 14, color: colors.ink, marginTop: 4, lineHeight: 20 },
    card: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 14, marginBottom: 12 },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
    tag: { backgroundColor: colors.bg, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
    tagText: { fontSize: 12, fontWeight: '700', color: colors.mute },
    mine: { fontSize: 12, fontWeight: '600', color: colors.mute },
    hide: { fontSize: 13, color: colors.mute },
    title: { fontSize: 17, fontWeight: '700', color: colors.ink, marginBottom: 2 },
    part: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, paddingVertical: 3 },
    partName: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.ink },
    partAmount: { fontSize: 13, color: colors.mute, flexShrink: 1, maxWidth: '50%', textAlign: 'right' },
    totals: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 12, marginTop: 8 },
    kcal: { fontSize: 18, fontWeight: '800', color: colors.ink },
    macros: { fontSize: 14, color: colors.ink },
    log: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 44, borderRadius: 12, backgroundColor: colors.accentSoft, marginTop: 12 },
    logText: { color: colors.accent, fontWeight: '700', fontSize: 15 },
    more: { minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: colors.line, marginBottom: 10 },
    foot: { fontSize: 13, color: colors.mute, lineHeight: 18, marginTop: 6 },
  }),
);
