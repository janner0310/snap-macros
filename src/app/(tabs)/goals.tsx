import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CheckInCard } from '@/components/CheckInCard';
import { WeightChart } from '@/components/WeightChart';
import { DEFAULT_GOALS, deleteWeighIn, getGoals, getMe, getProfile, listWeighIns, saveGoals, saveProfile, saveWeighIn, type Goals } from '@/db';
import type { CheckIn } from '@/lib/checkin';
import { loadCheckIn } from '@/lib/checkinLoad';
import { confirmDestructive } from '@/lib/confirm';
import { fromYmd, monthYear, weeksFromNow, ymd } from '@/lib/dates';
import { bmi, bmiLabel, currentPace, healthyRange, makePlan, PACES, paceForDate, weeklyTrend, type Profile, type WeighIn } from '@/lib/plan';
import { useSyncStatus } from '@/lib/sync';
import { showPace, showWeight, weightFrom, weightIn, weightUnit, type Units } from '@/lib/units';
import { colors, themed } from '@/theme';

const FIELDS: { key: keyof Goals; label: string; unit: string }[] = [
  { key: 'kcal', label: 'Calories', unit: 'kcal' },
  { key: 'protein', label: 'Protein', unit: 'g' },
  { key: 'carbs', label: 'Carbs', unit: 'g' },
  { key: 'fat', label: 'Fat', unit: 'g' },
];

const GOAL_NAME = { lose: 'Lose fat', maintain: 'Maintain weight', gain: 'Build muscle' } as const;

const notify = (msg: string) => (Platform.OS === 'web' ? undefined : Alert.alert(msg));

export default function GoalsScreen() {
  const db = useSQLiteContext();
  const [form, setForm] = useState<Record<keyof Goals, string>>({ kcal: '', protein: '', carbs: '', fat: '' });
  const [profile, setProfile] = useState<Profile | null>(null);
  const [weights, setWeights] = useState<WeighIn[]>([]);
  const [kgText, setKgText] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [checkIn, setCheckIn] = useState<CheckIn | null>(null);
  const [checkInNote, setCheckInNote] = useState<string | null>(null);
  const [units, setUnits] = useState<Units>('metric');
  const W = (kg: number) => showWeight(kg, units);
  const P = (kgPerWeek: number) => showPace(kgPerWeek, units);

  const { dataVersion } = useSyncStatus(); // reload when a sync brings in changes

  const load = useCallback(async () => {
    const [g, p, w, me, ci] = await Promise.all([getGoals(db), getProfile(db), listWeighIns(db), getMe(db), loadCheckIn(db)]);
    setCheckIn(ci);
    setUnits(me.units);
    setForm({ kcal: String(g.kcal), protein: String(g.protein), carbs: String(g.carbs), fat: String(g.fat) });
    setProfile(p);
    setWeights(w);
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load, dataVersion]), // eslint-disable-line react-hooks/exhaustive-deps
  );

  const save = async () => {
    const n = (k: keyof Goals) => {
      const v = parseFloat(form[k]);
      return Number.isFinite(v) && v > 0 ? Math.round(v) : DEFAULT_GOALS[k];
    };
    await saveGoals(db, { kcal: n('kcal'), protein: n('protein'), carbs: n('carbs'), fat: n('fat') });
    setNote('Daily targets saved.');
    notify('Goals saved');
    load();
  };

  const logWeight = async () => {
    const typed = parseFloat(kgText.replace(',', '.'));
    const kg = Math.round(weightFrom(typed, units) * 100) / 100;
    if (!Number.isFinite(kg) || kg < 30 || kg > 300) {
      setNote(units === 'imperial' ? 'Enter your weight in lb, for example 160.' : 'Enter your weight in kg, for example 72.5.');
      return;
    }
    await saveWeighIn(db, ymd(new Date()), kg);
    setKgText('');
    setNote(`Saved ${W(kg)} for today.`);
    load();
  };

  const removeWeight = (w: WeighIn) =>
    confirmDestructive('Delete weigh-in?', `${W(w.kg)} on ${fmtDay(w.date)}`, 'Delete', async () => {
      await deleteWeighIn(db, w.date);
      load();
    });

  const latest = weights[weights.length - 1];
  const current = latest?.kg ?? profile?.weightKg ?? null;
  const trend = weeklyTrend(weights, ymd(new Date()));

  // Re-plan from the latest weight so the goal date and targets stay current.
  const today = ymd(new Date());
  const liveProfile: Profile | null =
    profile && current != null
      ? { ...profile, weightKg: current, goalWeightKg: profile.goal === 'maintain' ? current : profile.goalWeightKg }
      : null;
  if (liveProfile) liveProfile.paceKgPerWeek = currentPace(liveProfile, today);
  const livePlan = liveProfile ? makePlan(liveProfile) : null;
  const outdated = profile != null && current != null && Math.abs(current - profile.weightKg) >= 1;
  const reached =
    profile != null &&
    current != null &&
    ((profile.goal === 'lose' && current <= profile.goalWeightKg) || (profile.goal === 'gain' && current >= profile.goalWeightKg));

  const updateTargets = async () => {
    if (!profile || current == null || !livePlan) return;
    await saveProfile(db, liveProfile ?? { ...profile, weightKg: current });
    await saveGoals(db, livePlan.goals);
    setNote(`Targets updated for ${W(current)}: ${livePlan.goals.kcal.toLocaleString()} kcal a day.`);
    load();
  };

  const macroKcal = (parseFloat(form.protein) || 0) * 4 + (parseFloat(form.carbs) || 0) * 4 + (parseFloat(form.fat) || 0) * 9;
  const paceLabel =
    profile && profile.goal !== 'maintain'
      ? profile.targetDate
        ? `Reach by ${monthYear(profile.targetDate)} · ${P(liveProfile?.paceKgPerWeek ?? profile.paceKgPerWeek)}`
        : ((l) => (l ? `${l.label.split(' · ')[0]} · ${P(l.kg)}` : P(profile.paceKgPerWeek)))(PACES[profile.goal].find((p) => p.kg === profile.paceKgPerWeek))
      : null;
  const target =
    profile?.targetDate && current != null && profile.goal !== 'maintain'
      ? paceForDate(profile.goal, current, profile.goalWeightKg, profile.targetDate, today)
      : null;
  const daysLeft = profile?.targetDate ? Math.ceil((Date.parse(profile.targetDate + 'T00:00:00') - Date.parse(today + 'T00:00:00')) / 86400000) : null;
  // Moving toward the goal at 85% or more of the needed pace counts as on track.
  const onTrack =
    target && trend != null ? (profile!.goal === 'lose' ? -trend : trend) >= target.required * 0.85 : null;
  const range = profile ? healthyRange(profile.heightCm) : null;
  const toGo = profile && current != null && profile.goal !== 'maintain' ? Math.abs(profile.goalWeightKg - current) : null;
  const goalDate =
    livePlan?.weeksToGoal != null && !reached
      ? weeksFromNow(livePlan.weeksToGoal, 'long')
      : null;
  const heading = profile && trend != null && (profile.goal === 'lose' ? trend < -0.05 : profile.goal === 'gain' ? trend > 0.05 : true);

  return (
    <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
      {/* Plan */}
      {!profile ? (
        <View style={[s.card, s.center]}>
          <Ionicons name="sparkles-outline" size={32} color={colors.accent} />
          <Text style={s.cardTitle}>Get a plan made for you</Text>
          <Text style={[s.body, { textAlign: 'center' }]}>
            Tell us your age, height, weight, activity and goal weight, and we&apos;ll work out your daily calories and macros.
          </Text>
          <Pressable style={[s.btn, { alignSelf: 'stretch' }]} onPress={() => router.push('/plan')}>
            <Text style={s.btnText}>Set up my plan</Text>
          </Pressable>
        </View>
      ) : (
        <View style={s.card}>
          <View style={s.head}>
            <View style={{ flex: 1 }}>
              <Text style={s.cardTitle}>{GOAL_NAME[profile.goal]}</Text>
              {paceLabel && <Text style={s.body}>{paceLabel}</Text>}
            </View>
            <Pressable style={s.edit} onPress={() => router.push('/plan')} accessibilityLabel="Edit plan">
              <Ionicons name="create-outline" size={18} color={colors.accent} />
              <Text style={s.editText}>Edit</Text>
            </Pressable>
          </View>

          {reached && (
            <View style={s.win}>
              <Ionicons name="trophy" size={20} color={colors.accent} />
              <Text style={s.winText}>You reached your goal weight! Edit your plan to maintain it or set a new goal.</Text>
            </View>
          )}

          <View style={s.stats}>
            <Stat label="Now" value={current != null ? W(current) : '–'} />
            {profile.goal !== 'maintain' && <Stat label="Goal" value={W(profile.goalWeightKg)} />}
            {toGo != null && !reached && <Stat label="To go" value={W(toGo)} />}
          </View>

          {profile.targetDate && !reached && daysLeft != null && (
            <View style={s.target}>
              <View style={s.targetHead}>
                <Ionicons name="flag" size={18} color={colors.accent} />
                <Text style={s.targetTitle}>
                  {daysLeft > 0
                    ? `${daysLeft.toLocaleString()} ${daysLeft === 1 ? 'day' : 'days'} to ${monthYear(profile.targetDate)}`
                    : `Target date ${monthYear(profile.targetDate)} has passed`}
                </Text>
              </View>
              <Text style={s.targetText}>
                {daysLeft <= 0 || !target
                  ? 'Edit your plan to choose a new date. Your targets keep you moving at a safe pace meanwhile.'
                  : target.capped
                    ? `To arrive on time you'd need ${P(target.required)}, faster than is safe for you. At a safe ${P(target.max)} you'd get there around ${goalDate ?? 'later'}. Consider a later date.`
                    : onTrack == null
                      ? `You need about ${P(target.required)}. Weigh in a few times a week to see if you're on track.`
                      : onTrack
                        ? `On track 👍 You're at ${P(Math.abs(trend!))}; you need ${P(target.required)}.`
                        : `A bit behind: you need about ${P(target.required)} and you're at ${P(profile.goal === 'lose' ? -trend! : trend!)}. Stick to your calories and it will catch up.`}
              </Text>
            </View>
          )}

          {goalDate && !(target && !target.capped) && (
            <Text style={s.lead}>
              At this pace you&apos;ll reach {W(profile.goalWeightKg)} around {goalDate}.
            </Text>
          )}

          {current != null && range && (
            <Text style={s.body}>
              BMI {bmi(current, profile.heightCm).toFixed(1)} · {bmiLabel(bmi(current, profile.heightCm))}. A healthy weight for your height is{' '}
              {Math.round(weightIn(range.min, units))}–{Math.round(weightIn(range.max, units))} {weightUnit(units)}.
            </Text>
          )}
          {trend != null && (
            <Text style={s.body}>
              Last 4 weeks: {trend > 0 ? '+' : ''}
              {P(trend)}.{' '}
              {profile.goal === 'maintain' ? '' : heading ? "You're heading the right way." : 'Give it a week or two before changing anything.'}
            </Text>
          )}

          {outdated && livePlan && (
            <Pressable style={[s.btn, s.btnSec]} onPress={updateTargets}>
              <Text style={[s.btnText, { color: colors.accent, fontSize: 15 }]}>
                Update targets for {W(current!)} ({livePlan.goals.kcal.toLocaleString()} kcal)
              </Text>
            </Pressable>
          )}
        </View>
      )}

      {/* Calorie check-in */}
      {checkInNote && (
        <View style={s.win}>
          <Ionicons name="checkmark-circle" size={20} color={colors.accent} />
          <Text style={s.winText}>{checkInNote}</Text>
        </View>
      )}
      {checkIn && (
        <CheckInCard
          checkIn={checkIn}
          units={units}
          onAnswered={(message) => {
            setCheckInNote(message);
            load();
          }}
        />
      )}

      {/* Weight */}
      <View style={s.card}>
        <Text style={s.cardTitle}>Weight</Text>
        <View style={s.logRow}>
          <TextInput
            style={[s.input, { flex: 1 }]}
            keyboardType="decimal-pad"
            placeholder="Today's weight"
            placeholderTextColor={colors.mute}
            value={kgText}
            onChangeText={setKgText}
            accessibilityLabel={`Today's weight in ${weightUnit(units)}`}
            maxLength={5}
          />
          <Text style={s.unit}>{weightUnit(units)}</Text>
          <Pressable style={[s.btn, s.logBtn]} onPress={logWeight}>
            <Text style={s.btnText}>Log</Text>
          </Pressable>
        </View>
        {note && <Text style={s.note}>{note}</Text>}
        {weights.length > 0 ? (
          <>
            <WeightChart list={weights.slice(-60)} goalKg={profile && profile.goal !== 'maintain' ? profile.goalWeightKg : null} />
            {[...weights]
              .reverse()
              .slice(0, 5)
              .map((w, i, arr) => {
                const prev = weights[weights.length - 2 - i];
                const diff = prev ? w.kg - prev.kg : null;
                return (
                  <View key={w.date} style={[s.wRow, i === arr.length - 1 && { borderBottomWidth: 0 }]}>
                    <Text style={s.wDate}>{fmtDay(w.date)}</Text>
                    {diff != null && Math.abs(diff) >= 0.05 && (
                      <Text style={s.wDiff}>
                        {diff > 0 ? '+' : ''}
                        {weightIn(diff, units)}
                      </Text>
                    )}
                    <Text style={s.wKg}>{W(w.kg)}</Text>
                    <Pressable onPress={() => removeWeight(w)} hitSlop={10} accessibilityLabel={`Delete weigh-in for ${fmtDay(w.date)}`}>
                      <Ionicons name="close" size={18} color={colors.mute} />
                    </Pressable>
                  </View>
                );
              })}
            <Text style={s.small}>Weigh yourself in the morning, before eating, a few times a week. Daily ups and downs are normal; watch the trend.</Text>
          </>
        ) : (
          <Text style={s.body}>Log your weight to see your progress on a chart.</Text>
        )}
      </View>

      {/* Daily targets */}
      <View style={s.card}>
        <Text style={s.cardTitle}>Daily targets</Text>
        <Text style={s.body}>{profile ? 'Set by your plan. You can still change them by hand.' : 'Type your own targets, or set up a plan above.'}</Text>
        {FIELDS.map((f) => (
          <View key={f.key} style={s.field}>
            <Text style={s.label}>{f.label}</Text>
            <View style={s.row}>
              <TextInput placeholderTextColor={colors.mute}
                style={[s.input, { flex: 1 }]}
                keyboardType="number-pad"
                value={form[f.key]}
                onChangeText={(v) => setForm({ ...form, [f.key]: v })}
                accessibilityLabel={f.label}
              />
              <Text style={s.unit}>{f.unit}</Text>
            </View>
          </View>
        ))}
        <Text style={s.small}>Your macros add up to about {Math.round(macroKcal).toLocaleString()} kcal (protein and carbs 4 kcal/g, fat 9 kcal/g).</Text>
        <Pressable style={s.btn} onPress={save}>
          <Text style={s.btnText}>Save targets</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const fmtDay = (d: string) => {
  if (d === ymd(new Date())) return 'Today';
  return fromYmd(d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
};

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.stat}>
      <Text style={s.statLabel}>{label}</Text>
      <Text style={s.statValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const s = themed(() =>
  StyleSheet.create({
    page: { padding: 16, paddingBottom: 40, gap: 12 },
    card: { backgroundColor: colors.card, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: colors.line, gap: 10 },
    center: { alignItems: 'center' },
    head: { flexDirection: 'row', alignItems: 'center' },
    cardTitle: { fontSize: 18, fontWeight: '800', color: colors.ink },
    body: { color: colors.mute, fontSize: 14, lineHeight: 20 },
    lead: { color: colors.ink, fontSize: 15, lineHeight: 21, fontWeight: '600' },
    small: { color: colors.mute, fontSize: 12, lineHeight: 17 },
    edit: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 34, borderRadius: 10, backgroundColor: colors.accentSoft },
    editText: { color: colors.accent, fontWeight: '700' },
    win: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.accentSoft, borderRadius: 12, padding: 12 },
    target: { backgroundColor: colors.accentSoft, borderRadius: 14, padding: 12, marginTop: 12 },
    targetHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    targetTitle: { color: colors.accent, fontWeight: '800', fontSize: 15, flex: 1 },
    targetText: { color: colors.ink, fontSize: 14, marginTop: 6, lineHeight: 20 },
    winText: { flex: 1, color: colors.ink, fontWeight: '600' },
    stats: { flexDirection: 'row', gap: 8 },
    stat: { flex: 1, backgroundColor: colors.bg, borderRadius: 12, padding: 10 },
    statLabel: { color: colors.mute, fontSize: 12, fontWeight: '600' },
    statValue: { color: colors.ink, fontSize: 16, fontWeight: '800', marginTop: 2 },
    logRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    logBtn: { height: 48, paddingHorizontal: 20 },
    note: { color: colors.ink, backgroundColor: colors.note, borderRadius: 10, padding: 10 },
    wRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
    wDate: { flex: 1, color: colors.ink, fontSize: 15 },
    wDiff: { color: colors.mute, fontSize: 13, fontVariant: ['tabular-nums'] },
    wKg: { color: colors.ink, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
    field: { gap: 6 },
    label: { fontWeight: '600', color: colors.ink },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    input: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, height: 48, paddingHorizontal: 12, fontSize: 16, color: colors.ink, backgroundColor: colors.card },
    unit: { width: 34, color: colors.mute },
    btn: { backgroundColor: colors.accent, borderRadius: 12, height: 50, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
    btnSec: { backgroundColor: colors.accentSoft },
    btnText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  }),
);
