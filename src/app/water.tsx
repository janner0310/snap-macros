// Water goal (automatic from body weight, or your own) and how much one tap adds.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { getMe, getProfile, getWaterPrefs, saveWaterPrefs } from '@/db';
import type { Units } from '@/lib/units';
import { glassLabel, glassSizes, showWater, WATER_MAX, WATER_MIN, WATER_STEP, waterGoalFor, type WaterPrefs } from '@/lib/water';
import { colors, themed } from '@/theme';

export default function WaterSettings() {
  const db = useSQLiteContext();
  const [prefs, setPrefs] = useState<WaterPrefs | null>(null);
  const [units, setUnits] = useState<Units>('metric');
  const [weight, setWeight] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([getProfile(db), getMe(db)]).then(async ([p, me]) => {
      const w = await getWaterPrefs(db, p?.weightKg);
      if (!alive) return;
      setWeight(p?.weightKg ?? null);
      setUnits(me.units);
      setPrefs(w);
    });
    return () => {
      alive = false;
    };
  }, [db]);

  if (!prefs) return <ActivityIndicator style={{ marginTop: 40 }} color={colors.accent} />;

  const auto = waterGoalFor(weight);
  const step = (d: number) => setPrefs({ ...prefs, auto: false, goalMl: Math.min(WATER_MAX, Math.max(WATER_MIN, prefs.goalMl + d)) });
  const save = async () => {
    await saveWaterPrefs(db, prefs.auto ? { ...prefs, goalMl: auto } : prefs);
    router.back();
  };

  return (
    <ScrollView contentContainerStyle={s.page}>
      <Text style={s.section}>Daily goal</Text>
      <View style={s.card}>
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>Set it from my weight</Text>
            <Text style={s.small}>
              {weight ? `About 35 ml per kg: ${showWater(auto, units)} a day` : `No weight yet, so ${showWater(auto, units)} a day`}
            </Text>
          </View>
          <Switch
            value={prefs.auto}
            onValueChange={(v) => setPrefs({ ...prefs, auto: v, goalMl: v ? auto : prefs.goalMl })}
            trackColor={{ true: colors.protein, false: colors.line }}
            thumbColor={colors.white}
            accessibilityLabel="Set the water goal from my weight"
          />
        </View>
        <View style={s.stepper}>
          <Pressable style={s.stepBtn} onPress={() => step(-WATER_STEP)} accessibilityLabel="Lower the goal">
            <Ionicons name="remove" size={22} color={colors.protein} />
          </Pressable>
          <Text style={s.goal}>{showWater(prefs.auto ? auto : prefs.goalMl, units)}</Text>
          <Pressable style={s.stepBtn} onPress={() => step(WATER_STEP)} accessibilityLabel="Raise the goal">
            <Ionicons name="add" size={22} color={colors.protein} />
          </Pressable>
        </View>
        <Text style={s.small}>Drink more on hot days and when you train hard. Your doctor may advise a different amount for some health conditions.</Text>
      </View>

      <Text style={s.section}>One tap adds</Text>
      <View style={s.chips}>
        {glassSizes(units).map((ml) => {
          const on = prefs.glassMl === ml;
          return (
            <Pressable key={ml} style={[s.chip, on && s.chipOn]} onPress={() => setPrefs({ ...prefs, glassMl: ml })} accessibilityState={{ selected: on }}>
              <Text style={[s.chipText, on && { color: colors.white }]}>{glassLabel(ml, units)}</Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable style={({ pressed }) => [s.btn, pressed && { opacity: 0.85 }]} onPress={save} accessibilityRole="button">
        <Text style={s.btnText}>Save</Text>
      </Pressable>
    </ScrollView>
  );
}

const s = themed(() =>
  StyleSheet.create({
    page: { padding: 16, paddingBottom: 40, backgroundColor: colors.bg, flexGrow: 1 },
    section: { fontSize: 16, fontWeight: '800', color: colors.ink, marginTop: 6, marginBottom: 8 },
    card: { backgroundColor: colors.card, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: colors.line, marginBottom: 14 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    label: { fontSize: 15, fontWeight: '700', color: colors.ink },
    small: { fontSize: 12.5, color: colors.mute, marginTop: 2, lineHeight: 18 },
    stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18, marginVertical: 14 },
    stepBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.proteinSoft, alignItems: 'center', justifyContent: 'center' },
    goal: { fontSize: 28, fontWeight: '800', color: colors.ink, minWidth: 110, textAlign: 'center', fontVariant: ['tabular-nums'] },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
    chip: { paddingHorizontal: 16, height: 40, borderRadius: 20, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' },
    chipOn: { backgroundColor: colors.protein, borderColor: colors.protein },
    chipText: { fontWeight: '700', color: colors.ink },
    btn: { backgroundColor: colors.accent, borderRadius: 14, height: 50, alignItems: 'center', justifyContent: 'center' },
    btnText: { color: colors.white, fontSize: 16, fontWeight: '800' },
  }),
);
