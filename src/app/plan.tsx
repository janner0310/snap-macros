// Goal setup: body profile in, daily calorie and macro targets out.
// Also where the welcome flow's answers (day job, gym days, eating style, health check) can be changed later.
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { getMe, getProfile, listWeighIns, saveGoals, saveProfile, saveWeighIn } from '@/db';
import Ionicons from '@expo/vector-icons/Ionicons';
import { endOfMonthAfter, monthsBetween, monthYear, r0, weeksFromNow, ymd } from '@/lib/dates';
import {
  activityFor,
  CARE,
  careLimits,
  checkProfile,
  JOBS,
  jobDaysFor,
  MACRO_STYLES,
  carryOver,
  makePlan,
  maxPace,
  PACES,
  paceForDate,
  type Care,
  type GoalType,
  type Job,
  type MacroStyle,
  type Profile,
  type Sex,
} from '@/lib/plan';
import { cmToFtIn, ftInToCm, showPace, showWeight, weightFrom, weightIn, weightUnit, type Units } from '@/lib/units';
import { colors, themed } from '@/theme';

type Form = {
  sex: Sex;
  age: string;
  cm: string;
  ft: string;
  inch: string;
  /** Weights are typed in the person's unit (kg or lb). */
  weight: string;
  job: Job;
  gymDays: number;
  goal: GoalType;
  goalWeight: string;
  pace: number;
  /** Reach the goal by a chosen month instead of at a chosen pace. */
  byDate: boolean;
  /** The target month, counted from this month (1 = next month). */
  months: number;
  style: MacroStyle;
  care: Care[];
};

const MAX_MONTHS = 60;

const num = (v: string) => {
  const x = parseFloat(v.replace(',', '.'));
  return Number.isFinite(x) ? x : 0;
};

export default function PlanSetup() {
  const db = useSQLiteContext();
  const [units, setUnits] = useState<Units>('metric');
  const [f, setF] = useState<Form>({
    sex: 'male',
    age: '',
    cm: '',
    ft: '',
    inch: '',
    weight: '',
    job: 'sitting',
    gymDays: 3,
    goal: 'lose',
    goalWeight: '',
    pace: 0.5,
    byDate: false,
    months: 6,
    style: 'balanced',
    care: [],
  });
  const [tried, setTried] = useState(false);
  // Weight already on record when the screen opened; only a changed weight is logged as a new weigh-in.
  const [recorded, setRecorded] = useState<string | null>(null);
  // The plan being edited, so what the app learned from real progress isn't lost.
  const [prev, setPrev] = useState<Profile | null>(null);

  useEffect(() => {
    (async () => {
      const [p, weights, me] = await Promise.all([getProfile(db), listWeighIns(db), getMe(db)]);
      const u = me.units;
      setUnits(u);
      const w = (kg: number) => String(weightIn(kg, u));
      const latest = weights[weights.length - 1]?.kg;
      if (latest) setRecorded(w(latest));
      setPrev(p);
      if (p) {
        const h = cmToFtIn(p.heightCm);
        const jd = p.job != null && p.gymDays != null ? { job: p.job, gymDays: p.gymDays } : jobDaysFor(p.activity);
        setF({
          sex: p.sex,
          age: String(p.age),
          cm: String(Math.round(p.heightCm)),
          ft: String(h.ft),
          inch: String(h.in),
          weight: w(latest ?? p.weightKg),
          ...jd,
          goal: p.goal,
          goalWeight: p.goal === 'maintain' ? '' : w(p.goalWeightKg),
          pace: p.paceKgPerWeek || 0.5,
          byDate: !!p.targetDate,
          months: p.targetDate ? Math.min(MAX_MONTHS, Math.max(1, monthsBetween(ymd(new Date()), p.targetDate))) : 6,
          style: p.macroStyle ?? 'balanced',
          care: p.care ?? [],
        });
      } else if (latest) setF((x) => ({ ...x, weight: w(latest) }));
    })();
  }, [db]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const pickGoal = (g: GoalType) =>
    setF((x) => ({ ...x, goal: g, pace: g === 'maintain' ? 0 : PACES[g].some((p) => p.kg === x.pace) ? x.pace : 0.25 }));
  const toggleCare = (c: Care) => set('care', f.care.includes(c) ? f.care.filter((x) => x !== c) : [...f.care, c]);

  const today = ymd(new Date());
  const targetDate = endOfMonthAfter(today, f.months);
  const heightCm = units === 'metric' ? num(f.cm) : ftInToCm(num(f.ft), num(f.inch));
  const weightKg = Math.round(weightFrom(num(f.weight), units) * 100) / 100;
  const goalKg = Math.round(weightFrom(num(f.goalWeight), units) * 100) / 100;
  const care = f.sex === 'male' ? f.care.filter((c) => c !== 'pregnant') : f.care;
  const limits = careLimits(care);
  const goal: GoalType = limits.goals.includes(f.goal) ? f.goal : 'maintain';
  const useDate = f.byDate && goal !== 'maintain';
  const target = useDate && goalKg > 0 ? paceForDate(goal, weightKg, goalKg, targetDate, today) : null;
  const safeMax = target ? Math.min(target.max, limits.pace) : 0;
  const answers: Profile = {
    sex: f.sex,
    age: Math.round(num(f.age)),
    heightCm: Math.round(heightCm * 10) / 10,
    weightKg,
    activity: activityFor(f.job, f.gymDays),
    goal,
    goalWeightKg: goal === 'maintain' ? weightKg : goalKg,
    paceKgPerWeek: goal === 'maintain' ? 0 : Math.min(useDate ? (target?.pace ?? maxPace(goal, weightKg)) : f.pace, limits.pace),
    ...(useDate ? { targetDate } : {}),
    macroStyle: f.style,
    job: f.job,
    gymDays: f.gymDays,
    care,
  };
  const profile = carryOver(prev, answers, today);
  const problems = checkProfile(profile, units);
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

  const goalDate = plan?.weeksToGoal != null ? weeksFromNow(plan.weeksToGoal, 'long') : null;
  const wu = weightUnit(units);
  const paces = goal === 'maintain' ? [] : PACES[goal].filter((p) => p.kg <= limits.pace);

  return (
    <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
      <Text style={s.intro}>Answer a few questions and the app works out your daily calories and macros.</Text>

      <Text style={s.label}>Sex</Text>
      <Seg options={[['male', 'Male'], ['female', 'Female']]} value={f.sex} onChange={(v) => set('sex', v)} />

      <View style={s.three}>
        <Field label="Age" unit="yrs" value={f.age} onChange={(v) => set('age', v)} />
        <Field label="Weight" unit={wu} value={f.weight} onChange={(v) => set('weight', v)} decimal />
      </View>
      <View style={s.three}>
        {units === 'metric' ? (
          <Field label="Height" unit="cm" value={f.cm} onChange={(v) => set('cm', v)} />
        ) : (
          <>
            <Field label="Height" unit="ft" value={f.ft} onChange={(v) => set('ft', v)} />
            <Field label=" " unit="in" value={f.inch} onChange={(v) => set('inch', v)} a11y="Height, inches" />
          </>
        )}
      </View>

      <Text style={s.label}>Your day job or school</Text>
      {JOBS.map((j) => (
        <Pressable key={j.key} style={[s.option, f.job === j.key && s.optionOn]} onPress={() => set('job', j.key)}>
          <View style={[s.radio, f.job === j.key && s.radioOn]} />
          <View style={{ flex: 1 }}>
            <Text style={s.optionTitle}>{j.label}</Text>
            <Text style={s.optionDetail}>{j.detail}</Text>
          </View>
        </Pressable>
      ))}

      <Text style={s.label}>Workout days a week</Text>
      <View style={s.days}>
        {Array.from({ length: 8 }, (_, d) => (
          <Pressable
            key={d}
            style={[s.day, f.gymDays === d && s.dayOn]}
            onPress={() => set('gymDays', d)}
            accessibilityLabel={`${d} days a week`}
            accessibilityState={{ selected: f.gymDays === d }}
          >
            <Text style={[s.dayText, f.gymDays === d && { color: colors.white }]}>{d}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={s.label}>Health check</Text>
      {CARE.filter((c) => c.key !== 'pregnant' || f.sex === 'female').map((c) => {
        const on = care.includes(c.key);
        return (
          <Pressable key={c.key} style={[s.option, on && s.optionOn]} onPress={() => toggleCare(c.key)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
            <View style={[s.box, on && s.radioOn]}>{on && <Ionicons name="checkmark" size={13} color={colors.white} />}</View>
            <View style={{ flex: 1 }}>
              <Text style={s.optionTitle}>{c.label}</Text>
              <Text style={s.optionDetail}>{c.detail}</Text>
            </View>
          </Pressable>
        );
      })}

      <Text style={s.label}>Your goal</Text>
      <Seg
        options={(
          [
            ['lose', 'Lose fat'],
            ['maintain', 'Maintain'],
            ['gain', 'Build muscle'],
          ] as [GoalType, string][]
        ).filter(([k]) => limits.goals.includes(k))}
        value={goal}
        onChange={pickGoal}
      />
      {limits.goals.length < 3 && <Text style={s.optionDetail}>Losing weight isn&apos;t suggested with your health check, so it&apos;s hidden.</Text>}

      {goal !== 'maintain' && (
        <>
          <View style={s.three}>
            <Field label="Goal weight" unit={wu} value={f.goalWeight} onChange={(v) => set('goalWeight', v)} decimal />
          </View>
          <Text style={s.label}>Pace</Text>
          {paces.map((p) => {
            const on = !f.byDate && profile.paceKgPerWeek === p.kg;
            return (
              <Pressable key={p.kg} style={[s.option, on && s.optionOn]} onPress={() => setF((x) => ({ ...x, pace: p.kg, byDate: false }))}>
                <View style={[s.radio, on && s.radioOn]} />
                <Text style={s.optionTitle}>
                  {p.label.split(' · ')[0]} · {showPace(p.kg, units)}
                </Text>
              </Pressable>
            );
          })}
          <Pressable style={[s.option, f.byDate && s.optionOn]} onPress={() => set('byDate', true)}>
            <View style={[s.radio, f.byDate && s.radioOn]} />
            <View style={{ flex: 1 }}>
              <Text style={s.optionTitle}>By a date I choose</Text>
              <Text style={s.optionDetail}>e.g. reach your goal by June</Text>
            </View>
          </Pressable>

          {f.byDate && (
            <View style={s.dateCard}>
              <Text style={s.dateLabel}>Reach {goalKg > 0 ? showWeight(goalKg, units) : 'my goal'} by</Text>
              <View style={s.stepper}>
                <Pressable
                  style={[s.step, f.months <= 1 && { opacity: 0.3 }]}
                  disabled={f.months <= 1}
                  onPress={() => set('months', f.months - 1)}
                  hitSlop={8}
                  accessibilityLabel="Earlier month"
                >
                  <Ionicons name="chevron-back" size={22} color={colors.accent} />
                </Pressable>
                <Text style={s.month}>{monthYear(targetDate)}</Text>
                <Pressable
                  style={[s.step, f.months >= MAX_MONTHS && { opacity: 0.3 }]}
                  disabled={f.months >= MAX_MONTHS}
                  onPress={() => set('months', f.months + 1)}
                  hitSlop={8}
                  accessibilityLabel="Later month"
                >
                  <Ionicons name="chevron-forward" size={22} color={colors.accent} />
                </Pressable>
              </View>
              <View style={s.quickRow}>
                {[3, 6, 12].map((m) => (
                  <Pressable key={m} style={[s.quick, f.months === m && s.quickOn]} onPress={() => set('months', m)}>
                    <Text style={[s.quickText, f.months === m && { color: colors.white }]}>{m === 12 ? '1 year' : `${m} months`}</Text>
                  </Pressable>
                ))}
              </View>
              {target && (
                <Text style={[s.dateNote, target.required > safeMax + 0.005 && { color: colors.over }]}>
                  {target.required > safeMax + 0.005
                    ? `That needs ${showPace(target.required, units)}, faster than the safe maximum of ${showPace(safeMax, units)} for you. The plan uses ${showPace(safeMax, units)} instead. Pick a later month to arrive on time.`
                    : `That's about ${showPace(target.required, units)} (${Math.round(target.weeks)} weeks). A healthy, doable pace 👍`}
                </Text>
              )}
            </View>
          )}
        </>
      )}

      <Text style={s.label}>Eating style</Text>
      {MACRO_STYLES.map((m) => (
        <Pressable key={m.key} style={[s.option, f.style === m.key && s.optionOn]} onPress={() => set('style', m.key)}>
          <View style={[s.radio, f.style === m.key && s.radioOn]} />
          <View style={{ flex: 1 }}>
            <Text style={s.optionTitle}>{m.label}</Text>
            <Text style={s.optionDetail}>{m.detail}</Text>
          </View>
        </Pressable>
      ))}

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
            You burn about {r0(plan.maintenance).toLocaleString()} kcal a day{profile.kcalAdjust ? ', based on your own progress' : ''}.
            {plan.dailyChange < -5 ? ` Eating ${r0(-plan.dailyChange)} kcal less than that loses weight.` : ''}
            {plan.dailyChange > 5 ? ` Eating ${r0(plan.dailyChange)} kcal more than that builds muscle with little fat.` : ''}
            {useDate && target && target.required <= safeMax + 0.005 && !plan.floored
              ? ` You're on course to reach ${showWeight(profile.goalWeightKg, units)} by ${monthYear(targetDate)}.`
              : goalDate
                ? ` At this pace you reach ${showWeight(profile.goalWeightKg, units)} around ${goalDate}.`
                : ''}
          </Text>
          {plan.floored && (
            <Text style={s.warn}>
              We kept your target at {plan.goals.kcal.toLocaleString()} kcal, the safe minimum, so your progress will be slower than the pace you picked.
            </Text>
          )}
          {care.length > 0 && <Text style={s.warn}>Your health check keeps this plan gentle. Please check it with your doctor.</Text>}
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

function Field({
  label,
  unit,
  value,
  onChange,
  decimal,
  a11y,
}: {
  label: string;
  unit: string;
  value: string;
  onChange: (v: string) => void;
  decimal?: boolean;
  a11y?: string;
}) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.label}>{label}</Text>
      <View style={s.inputRow}>
        <TextInput placeholderTextColor={colors.mute}
          style={s.input}
          keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
          value={value}
          onChangeText={onChange}
          accessibilityLabel={a11y ?? label}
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

const s = themed(() =>
  StyleSheet.create({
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
    box: { width: 18, height: 18, borderRadius: 5, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
    days: { flexDirection: 'row', gap: 6 },
    day: { flex: 1, height: 42, borderRadius: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
    dayOn: { backgroundColor: colors.accent, borderColor: colors.accent },
    dayText: { fontSize: 15, fontWeight: '700', color: colors.ink },
    optionTitle: { color: colors.ink, fontWeight: '700', fontSize: 15 },
    optionDetail: { color: colors.mute, fontSize: 13, marginTop: 1 },
    dateCard: { backgroundColor: colors.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: colors.line, marginTop: 2, marginBottom: 8 },
    dateLabel: { color: colors.mute, fontWeight: '600', textAlign: 'center' },
    stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
    step: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
    month: { fontSize: 22, fontWeight: '800', color: colors.ink },
    quickRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
    quick: { flex: 1, height: 38, borderRadius: 19, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
    quickOn: { backgroundColor: colors.accent, borderColor: colors.accent },
    quickText: { color: colors.ink, fontWeight: '600', fontSize: 13 },
    dateNote: { color: colors.accent, fontSize: 14, marginTop: 12, lineHeight: 20, fontWeight: '600' },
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
  }),
);
