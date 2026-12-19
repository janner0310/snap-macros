// Goal setup: body profile in, daily calorie and macro targets out.
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { getProfile, listWeighIns, saveGoals, saveProfile, saveWeighIn } from '@/db';
import { r0, weeksFromNow, ymd } from '@/lib/dates';
import { ACTIVITIES, checkProfile, makePlan, PACES, type Activity, type GoalType, type Profile, type Sex } from '@/lib/plan';
import { colors } from '@/theme';

type Form = { sex: Sex; age: string; height: string; weight: string; activity: Activity; goal: GoalType; goalWeight: string; pace: number };

const num = (v: string) => {
  const x = parseFloat(v.replace(',', '.'));
  return Number.isFinite(x) ? x : 0;
};

export default function PlanSetup() {
  const db = useSQLiteContext();
  const [f, setF] = useState<Form>({ sex: 'male', age: '', height: '', weight: '', activity: 'moderate', goal: 'lose', goalWeight: '', pace: 0.5 });
  const [tried, setTried] = useState(false);
  // Weight already on record when the screen opened; only a changed weight is logged as a new weigh-in.
  const [recorded, setRecorded] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [p, weights] = await Promise.all([getProfile(db), listWeighIns(db)]);
      const latest = weights[weights.length - 1]?.kg;
      if (latest) setRecorded(String(latest));
      if (p) {
        setF({
          sex: p.sex,
          age: String(p.age),
          height: String(p.heightCm),
          weight: String(latest ?? p.weightKg),
          activity: p.activity,
          goal: p.goal,
          goalWeight: p.goal === 'maintain' ? '' : String(p.goalWeightKg),
          pace: p.paceKgPerWeek || 0.5,
        });
      } else if (latest) setF((x) => ({ ...x, weight: String(latest) }));
    })();
  }, [db]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const pickGoal = (g: GoalType) =>
    setF((x) => ({ ...x, goal: g, pace: g === 'maintain' ? 0 : PACES[g].some((p) => p.kg === x.pace) ? x.pace : 0.25 }));

  const weightKg = num(f.weight);
  const profile: Profile = {
    sex: f.sex,
    age: Math.round(num(f.age)),
    heightCm: num(f.height),
    weightKg,
    activity: f.activity,
    goal: f.goal,
    goalWeightKg: f.goal === 'maintain' ? weightKg : num(f.goalWeight),
    paceKgPerWeek: f.goal === 'maintain' ? 0 : f.pace,
  };
  const problems = checkProfile(profile);
  const plan = problems.length === 0 ? makePlan(profile) : null;

  const save = async () => {
    setTried(true);
    if (!plan) return;
    await saveProfile(db, profile);
    await saveGoals(db, plan.goals);
    if (f.weight !== recorded) await saveWeighIn(db, ymd(new Date()), profile.weightKg);
    if (router.canGoBack()) router.back();
    else router.replace('/goals');
  };

  const goalDate =
    plan?.weeksToGoal != null
      ? weeksFromNow(plan.weeksToGoal, 'long')
      : null;

  return (
    <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
      <Text style={s.intro}>Answer a few questions and the app works out your daily calories and macros.</Text>

      <Text style={s.label}>Sex</Text>
      <Seg options={[['male', 'Male'], ['female', 'Female']]} value={f.sex} onChange={(v) => set('sex', v)} />

      <View style={s.three}>
        <Field label="Age" unit="yrs" value={f.age} onChange={(v) => set('age', v)} />
        <Field label="Height" unit="cm" value={f.height} onChange={(v) => set('height', v)} />
        <Field label="Weight" unit="kg" value={f.weight} onChange={(v) => set('weight', v)} decimal />
      </View>

      <Text style={s.label}>How active are you?</Text>
      {ACTIVITIES.map((a) => (
        <Pressable key={a.key} style={[s.option, f.activity === a.key && s.optionOn]} onPress={() => set('activity', a.key)}>
          <View style={[s.radio, f.activity === a.key && s.radioOn]} />
          <View style={{ flex: 1 }}>
            <Text style={s.optionTitle}>{a.label}</Text>
            <Text style={s.optionDetail}>{a.detail}</Text>
          </View>
        </Pressable>
      ))}

      <Text style={s.label}>Your goal</Text>
      <Seg
        options={[
          ['lose', 'Lose fat'],
          ['maintain', 'Maintain'],
          ['gain', 'Build muscle'],
        ]}
        value={f.goal}
        onChange={pickGoal}
      />

      {f.goal !== 'maintain' && (
        <>
          <View style={s.three}>
            <Field label="Goal weight" unit="kg" value={f.goalWeight} onChange={(v) => set('goalWeight', v)} decimal />
          </View>
          <Text style={s.label}>Pace</Text>
          {PACES[f.goal].map((p) => (
            <Pressable key={p.kg} style={[s.option, f.pace === p.kg && s.optionOn]} onPress={() => set('pace', p.kg)}>
              <View style={[s.radio, f.pace === p.kg && s.radioOn]} />
              <Text style={s.optionTitle}>{p.label}</Text>
            </Pressable>
          ))}
        </>
      )}

      {plan ? (
        <View style={s.result}>
          <Text style={s.resultLabel}>Your daily target</Text>
          <Text style={s.resultKcal}>{plan.goals.kcal.toLocaleString()} kcal</Text>
          <View style={s.macros}>
            <Macro label="Protein" g={plan.goals.protein} color={colors.protein} />
            <Macro label="Carbs" g={plan.goals.carbs} color={colors.carbs} />
            <Macro label="Fat" g={plan.goals.fat} color={colors.fat} />
          </View>
          <Text style={s.resultNote}>
            You burn about {r0(plan.maintenance).toLocaleString()} kcal a day.
            {plan.dailyChange < -5 ? ` Eating ${r0(-plan.dailyChange)} kcal less than that loses weight.` : ''}
            {plan.dailyChange > 5 ? ` Eating ${r0(plan.dailyChange)} kcal more than that builds muscle with little fat.` : ''}
            {goalDate ? ` At this pace you reach ${profile.goalWeightKg} kg around ${goalDate}.` : ''}
          </Text>
          {plan.floored && (
            <Text style={s.warn}>
              We kept your target at {plan.goals.kcal.toLocaleString()} kcal, the safe minimum, so your progress will be slower than the pace you picked.
            </Text>
          )}
        </View>
      ) : (
        tried &&
        problems.map((p) => (
          <Text key={p} style={s.warn}>
            {p}
          </Text>
        ))
      )}

      <Pressable style={s.save} onPress={save}>
        <Text style={s.saveText}>{plan ? 'Use this plan' : 'Calculate'}</Text>
      </Pressable>
      <Text style={s.small}>
        These are estimates from the Mifflin-St Jeor formula, the one most dietitians use. Weigh yourself a few times a week and adjust after 2–3 weeks.
        Not medical advice: if you&apos;re pregnant, have a medical condition, or have had an eating disorder, check with a doctor first.
      </Text>
    </ScrollView>
  );
}

function Seg<T extends string>({ options, value, onChange }: { options: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={s.seg}>
      {options.map(([k, label]) => (
        <Pressable key={k} style={[s.segBtn, value === k && s.segOn]} onPress={() => onChange(k)}>
          <Text style={[s.segText, value === k && { color: colors.white }]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Field({ label, unit, value, onChange, decimal }: { label: string; unit: string; value: string; onChange: (v: string) => void; decimal?: boolean }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.label}>{label}</Text>
      <View style={s.inputRow}>
        <TextInput
          style={s.input}
          keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
          value={value}
          onChangeText={onChange}
          accessibilityLabel={label}
          maxLength={5}
        />
        <Text style={s.unit}>{unit}</Text>
      </View>
    </View>
  );
}

function Macro({ label, g, color }: { label: string; g: number; color: string }) {
  return (
    <View style={s.macro}>
      <View style={[s.dot, { backgroundColor: color }]} />
      <Text style={s.macroG}>{g} g</Text>
      <Text style={s.macroLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  page: { padding: 16, paddingBottom: 48, gap: 8 },
  intro: { color: colors.mute, fontSize: 15, marginBottom: 4 },
  label: { color: colors.ink, fontWeight: '700', fontSize: 14, marginTop: 10, marginBottom: 2 },
  three: { flexDirection: 'row', gap: 10 },
  inputRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingRight: 10 },
  input: { flex: 1, height: 46, paddingHorizontal: 12, fontSize: 16, color: colors.ink, minWidth: 0 },
  unit: { color: colors.mute, fontSize: 13 },
  seg: { flexDirection: 'row', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 4 },
  segBtn: { flex: 1, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: colors.accent },
  segText: { color: colors.mute, fontWeight: '700', fontSize: 14 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 12 },
  optionOn: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.line },
  radioOn: { borderColor: colors.accent, backgroundColor: colors.accent },
  optionTitle: { color: colors.ink, fontWeight: '700', fontSize: 15 },
  optionDetail: { color: colors.mute, fontSize: 13, marginTop: 1 },
  result: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 18, padding: 16, marginTop: 14, gap: 6 },
  resultLabel: { color: colors.mute, fontWeight: '600' },
  resultKcal: { color: colors.ink, fontSize: 30, fontWeight: '800' },
  macros: { flexDirection: 'row', gap: 8, marginVertical: 4 },
  macro: { flex: 1, backgroundColor: colors.bg, borderRadius: 12, padding: 10, gap: 2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  macroG: { color: colors.ink, fontSize: 18, fontWeight: '800' },
  macroLabel: { color: colors.mute, fontSize: 12 },
  resultNote: { color: colors.ink, fontSize: 14, lineHeight: 20 },
  warn: { color: colors.ink, backgroundColor: colors.note, borderRadius: 10, padding: 10, marginTop: 6 },
  save: { backgroundColor: colors.accent, borderRadius: 12, height: 50, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  saveText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  small: { color: colors.mute, fontSize: 12, lineHeight: 17, marginTop: 6 },
});
