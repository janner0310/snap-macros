// First-open welcome: a few friendly questions, one per screen, then a plan made for you.
// Shown once to new users (no plan yet). "Maybe later" leaves a small card on Today instead.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getMe, saveGoals, saveMe, saveProfile, saveWeighIn, setWelcome } from '@/db';
import { endOfMonthAfter, monthYear, r0, r1, weeksFromNow, ymd } from '@/lib/dates';
import { DEFAULT_ME, firstName, whyPhrase, WHYS, type Me } from '@/lib/me';
import {
  activityFor,
  bmi,
  CARE,
  careLimits,
  checkProfile,
  healthyRange,
  JOBS,
  MACRO_STYLES,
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

type Step = 'hello' | 'name' | 'body' | 'day' | 'care' | 'goal' | 'why' | 'style' | 'plan' | 'young';
const FLOW: Step[] = ['name', 'body', 'day', 'care', 'goal', 'why', 'style', 'plan'];
const MAX_MONTHS = 60;

type Form = {
  sex: Sex;
  age: string;
  cm: string;
  ft: string;
  inch: string;
  /** In the person's own unit (kg or lb). */
  weight: string;
  job: Job;
  gymDays: number;
  care: Care[];
  goal: GoalType;
  goalWeight: string;
  pace: number;
  byDate: boolean;
  months: number;
  style: MacroStyle;
};

const num = (v: string) => {
  const x = parseFloat(v.replace(',', '.'));
  return Number.isFinite(x) ? x : 0;
};

const GYM_NOTE = [
  "Not yet, and that's totally fine",
  'Once a week is a great start',
  'Twice a week, nice',
  '3 days a week, a solid routine',
  '4 days a week, consistent 💪',
  '5 days a week, serious',
  '6 days a week, beast mode',
  'Every day! Remember rest helps you grow',
];

export default function Welcome() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<Step>('hello');
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [me, setMe] = useState<Me>(DEFAULT_ME);
  const [f, setF] = useState<Form>({
    sex: 'male',
    age: '',
    cm: '',
    ft: '',
    inch: '',
    weight: '',
    job: 'sitting',
    gymDays: 3,
    care: [],
    goal: 'lose',
    goalWeight: '',
    pace: 0.5,
    byDate: false,
    months: 6,
    style: 'balanced',
  });
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    let alive = true;
    setWelcome(db, 'seen');
    getMe(db).then((m) => alive && setMe(m));
    return () => {
      alive = false;
    };
  }, [db]);

  const index = FLOW.indexOf(step);
  const back = () => {
    setTried(false);
    if (step === 'young') setStep('body');
    else if (index > 0) setStep(FLOW[index - 1]);
    else setStep('hello');
  };

  // Android back button steps back through the questions instead of closing them.
  useEffect(() => {
    if (step === 'hello') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => sub.remove();
  });

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  // --- Numbers from the form (stored in kg and cm) ---
  const u = me.units;
  const name = firstName(me.name);
  const age = Math.round(num(f.age));
  const heightCm = u === 'metric' ? num(f.cm) : ftInToCm(num(f.ft), num(f.inch));
  const weightKg = weightFrom(num(f.weight), u);
  const goalKg = weightFrom(num(f.goalWeight), u);
  const limits = careLimits(f.care);
  const goal: GoalType = limits.goals.includes(f.goal) ? f.goal : 'maintain';
  const today = ymd(new Date());
  const targetDate = endOfMonthAfter(today, f.months);
  const useDate = f.byDate && goal !== 'maintain';
  const target = useDate && goalKg > 0 && weightKg > 0 ? paceForDate(goal, weightKg, goalKg, targetDate, today) : null;
  const safeMax = target ? Math.min(target.max, limits.pace) : 0;
  const pace = goal === 'maintain' ? 0 : useDate ? Math.min(target?.pace ?? maxPace(goal, weightKg), limits.pace) : Math.min(f.pace, limits.pace);
  const profile: Profile = {
    sex: f.sex,
    age,
    heightCm: Math.round(heightCm * 10) / 10,
    weightKg: Math.round(weightKg * 100) / 100,
    activity: activityFor(f.job, f.gymDays),
    goal,
    goalWeightKg: goal === 'maintain' ? Math.round(weightKg * 100) / 100 : Math.round(goalKg * 100) / 100,
    paceKgPerWeek: pace,
    ...(useDate ? { targetDate } : {}),
    macroStyle: f.style,
    job: f.job,
    gymDays: f.gymDays,
    care: f.care,
  };

  const setUnits = (next: Units) => {
    if (next === u) return;
    // Keep anything already typed, converted to the new unit.
    setF((x) => {
      const w = num(x.weight) ? String(weightIn(weightFrom(num(x.weight), u), next)) : x.weight;
      const g = num(x.goalWeight) ? String(weightIn(weightFrom(num(x.goalWeight), u), next)) : x.goalWeight;
      const cm = u === 'metric' ? num(x.cm) : ftInToCm(num(x.ft), num(x.inch));
      const h = cm ? cmToFtIn(cm) : null;
      return { ...x, weight: w, goalWeight: g, cm: cm ? String(Math.round(cm)) : x.cm, ft: h ? String(h.ft) : x.ft, inch: h ? String(h.in) : x.inch };
    });
    setMe((m) => ({ ...m, units: next }));
  };

  // --- What's missing on each step, in friendly words ---
  const problems = (): string[] => {
    const out: string[] = [];
    if (step === 'body') {
      if (!age) out.push('Please add your age.');
      else if (age < 13) out.push('Snap Macros is made for ages 13 and up. Thanks so much for checking it out!');
      else if (age > 90) out.push('Please enter an age up to 90.');
      if (!(heightCm >= 130 && heightCm <= 230))
        out.push(u === 'metric' ? 'Please add your height, between 130 and 230 cm.' : 'Please add your height, between 4 ft 3 in and 7 ft 6 in.');
      if (!(weightKg >= 35 && weightKg <= 300))
        out.push(u === 'metric' ? 'Please add your weight, between 35 and 300 kg.' : 'Please add your weight, between 77 and 660 lb.');
    }
    if (step === 'goal' && goal !== 'maintain') {
      const range = healthyRange(heightCm);
      if (!(goalKg >= 35 && goalKg <= 300)) out.push(`What weight would you like to reach? Type it in ${weightUnit(u)}.`);
      else if (goal === 'lose' && goalKg >= weightKg) out.push(`To lose fat, pick a goal below your current ${showWeight(weightKg, u)}.`);
      else if (goal === 'gain' && goalKg <= weightKg) out.push(`To build muscle, pick a goal above your current ${showWeight(weightKg, u)}.`);
      else if (goal === 'lose' && bmi(goalKg, heightCm) < 18.5)
        out.push(`That's below the healthy range for your height. Around ${showWeight(Math.ceil(range.min), u)} or more keeps you strong.`);
      if (useDate && !target && goalKg > 0) out.push('Pick a date at least a month away.');
    }
    if (step === 'plan') out.push(...checkProfile(profile));
    return out;
  };
  const issues = problems();

  const next = () => {
    setTried(true);
    if (issues.length) return;
    setTried(false);
    if (step === 'hello') return setStep('name');
    if (step === 'body' && age < 18) return setStep('young');
    // Male users never see the pregnancy option; drop it if the answer changed.
    if (step === 'body' && f.sex === 'male' && f.care.includes('pregnant')) set('care', f.care.filter((c) => c !== 'pregnant'));
    setStep(FLOW[index + 1]);
  };

  const plan = step === 'plan' && issues.length === 0 ? makePlan(profile) : null;

  const finish = async (then?: '/supplements') => {
    if (saving) return;
    setSaving(true);
    try {
      await saveMe(db, { ...me, name: me.name.trim() });
      if (step === 'plan' && plan) {
        await saveProfile(db, { ...profile, startedOn: today });
        await saveGoals(db, plan.goals);
        await saveWeighIn(db, today, profile.weightKg);
      }
      await setWelcome(db, 'done');
      if (then) router.replace(then);
      else close();
    } finally {
      setSaving(false);
    }
  };

  const toggleCare = (c: Care) => set('care', f.care.includes(c) ? f.care.filter((x) => x !== c) : [...f.care, c]);

  // --- Screens ---
  let body: React.ReactNode = null;
  let cta = 'Next';

  if (step === 'hello') {
    body = (
      <View style={s.hello}>
        <View style={s.logo}>
          <Ionicons name="nutrition" size={44} color={colors.accent} />
        </View>
        <Text style={s.helloTitle}>Hey there 👋</Text>
        <Text style={s.helloSub}>Welcome to Snap Macros</Text>
        <Text style={s.helloText}>
          Let&apos;s set things up so your calories and macros fit <Text style={{ fontWeight: '800' }}>you</Text>. It only takes about a minute.
        </Text>
        <View style={s.perks}>
          <Perk icon="camera" text="Snap a photo of your meal to log it" />
          <Perk icon="barbell" text="Protein, carbs and fat that match your goal" />
          <Perk icon="sparkles" text="A friendly coach whenever you need one" />
        </View>
      </View>
    );
    cta = "Let's go";
  } else if (step === 'name') {
    body = (
      <>
        <Title title="First, what should we call you?" sub="Just your first name or a nickname is fine." />
        <TextInput
          style={s.bigInput}
          value={me.name}
          onChangeText={(v) => setMe((m) => ({ ...m, name: v }))}
          placeholder="Your name"
          placeholderTextColor={colors.mute}
          autoCapitalize="words"
          autoComplete="given-name"
          maxLength={40}
          returnKeyType="next"
          onSubmitEditing={next}
          accessibilityLabel="Your name"
        />
        <Text style={s.q}>Which units do you use?</Text>
        <Choice on={u === 'metric'} title="Kilograms and centimeters" detail="kg · cm" onPress={() => setUnits('metric')} />
        <Choice on={u === 'imperial'} title="Pounds and feet" detail="lb · ft and in" onPress={() => setUnits('imperial')} />
        <Text style={s.hint}>Food is always weighed in grams. You can change this later.</Text>
      </>
    );
    cta = me.name.trim() ? `Nice to meet you, ${firstName(me.name)}!` : 'Next';
  } else if (step === 'body') {
    body = (
      <>
        <Title title={name ? `A little about you, ${name}` : 'A little about you'} sub="This helps us work out how much energy your body uses each day. It stays on your phone." />
        <Text style={s.q}>Sex</Text>
        <Seg
          options={[
            ['male', 'Male'],
            ['female', 'Female'],
          ]}
          value={f.sex}
          onChange={(v) => set('sex', v)}
        />
        <Text style={s.hint}>Bodies burn energy a little differently, so the formula asks for this.</Text>
        <View style={s.row}>
          <Field label="Age" unit="years" value={f.age} onChange={(v) => set('age', v)} />
          <Field label="Weight" unit={weightUnit(u)} value={f.weight} onChange={(v) => set('weight', v)} decimal />
        </View>
        {u === 'metric' ? (
          <View style={s.row}>
            <Field label="Height" unit="cm" value={f.cm} onChange={(v) => set('cm', v)} />
          </View>
        ) : (
          <View style={s.row}>
            <Field label="Height" unit="ft" value={f.ft} onChange={(v) => set('ft', v)} />
            <Field label=" " unit="in" value={f.inch} onChange={(v) => set('inch', v)} a11y="Height, inches" />
          </View>
        )}
      </>
    );
  } else if (step === 'young') {
    body = (
      <View style={s.hello}>
        <Text style={s.helloTitle}>Thanks for being honest 💚</Text>
        <Text style={s.helloText}>
          Your body is still growing, so we won&apos;t set a calorie cut or a weight goal for you. Growing bodies need plenty of fuel.
        </Text>
        <Text style={s.helloText}>
          You can still log your food, see your protein, carbs and fat, and chat with the coach. If you&apos;d like a plan, a doctor, nutritionist or school nurse
          can make one that&apos;s right for you.
        </Text>
      </View>
    );
    cta = "Got it, let's start";
  } else if (step === 'day') {
    body = (
      <>
        <Title title="What does a normal day look like?" sub="Everyday movement counts too, not just the gym." />
        <Text style={s.q}>Your day job or school</Text>
        {JOBS.map((j) => (
          <Choice key={j.key} on={f.job === j.key} title={j.label} detail={j.detail} onPress={() => set('job', j.key)} />
        ))}
        <Text style={s.q}>How many days a week do you work out?</Text>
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
        <Text style={s.hint}>{GYM_NOTE[f.gymDays]}</Text>
      </>
    );
  } else if (step === 'care') {
    const options = CARE.filter((c) => c.key !== 'pregnant' || f.sex === 'female');
    body = (
      <>
        <Title title="A quick health check" sub="So we only suggest what's safe for you. Tick any that are true, or none." />
        {options.map((c) => (
          <Choice key={c.key} on={f.care.includes(c.key)} title={c.label} detail={c.detail} onPress={() => toggleCare(c.key)} check />
        ))}
        {f.care.length > 0 && (
          <Text style={s.soft}>
            Thank you for sharing. We&apos;ll keep your plan gentle, and it&apos;s a good idea to check it with your doctor.
          </Text>
        )}
      </>
    );
    cta = f.care.length ? 'Next' : 'None of these';
  } else if (step === 'goal') {
    const paces = goal === 'maintain' ? [] : PACES[goal].filter((p) => p.kg <= limits.pace);
    body = (
      <>
        <Title title={name ? `What are you working toward, ${name}?` : 'What are you working toward?'} sub="Pick one. You can change it anytime." />
        <View style={{ gap: 8 }}>
          {(
            [
              ['lose', 'Lose fat', 'Get leaner, keep your muscle', 'trending-down'],
              ['maintain', 'Stay where I am', 'Keep my weight, eat well', 'remove'],
              ['gain', 'Build muscle', 'Add size and strength', 'trending-up'],
            ] as const
          ).map(([k, title, detail, icon]) => {
            const allowed = limits.goals.includes(k);
            return (
              <Choice
                key={k}
                on={goal === k}
                title={title}
                detail={allowed ? detail : 'Not suggested with your health check'}
                icon={icon}
                disabled={!allowed}
                onPress={() => set('goal', k)}
              />
            );
          })}
        </View>
        {goal !== 'maintain' && (
          <>
            <View style={s.row}>
              <Field label="Goal weight" unit={weightUnit(u)} value={f.goalWeight} onChange={(v) => set('goalWeight', v)} decimal />
              <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: 12 }}>
                <Text style={s.hint}>Now: {showWeight(weightKg, u)}</Text>
              </View>
            </View>
            <Text style={s.q}>How fast?</Text>
            {paces.map((p) => (
              <Choice
                key={p.kg}
                on={!f.byDate && pace === p.kg}
                title={`${p.label.split(' · ')[0]} · ${showPace(p.kg, u)}`}
                onPress={() => setF((x) => ({ ...x, pace: p.kg, byDate: false }))}
              />
            ))}
            <Choice on={f.byDate} title="By a date I choose" detail="e.g. in time for a wedding or summer" onPress={() => set('byDate', true)} />
            {f.byDate && (
              <View style={s.dateCard}>
                <Text style={s.hint}>Reach {goalKg > 0 ? showWeight(goalKg, u) : 'my goal'} by</Text>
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
                  <Text style={[s.hint, target.required > safeMax + 0.005 && { color: colors.over }]}>
                    {target.required > safeMax + 0.005
                      ? `That needs ${showPace(target.required, u)}, faster than is safe for you (${showPace(safeMax, u)}). We'll go at the safe pace, so pick a later month to arrive on time.`
                      : `About ${showPace(target.required, u)} over ${Math.round(target.weeks)} weeks. Healthy and doable 👍`}
                  </Text>
                )}
              </View>
            )}
          </>
        )}
      </>
    );
  } else if (step === 'why') {
    body = (
      <>
        <Title title="What's driving you?" sub="We'll remind you of it on the tough days." />
        {WHYS.map((w) => (
          <Choice
            key={w.key}
            on={me.why === w.key}
            title={`${w.emoji}  ${w.label}`}
            onPress={() => setMe((m) => ({ ...m, why: m.why === w.key ? undefined : w.key }))}
          />
        ))}
        {me.why === 'event' && (
          <TextInput
            style={s.bigInput}
            value={me.whyNote ?? ''}
            onChangeText={(v) => setMe((m) => ({ ...m, whyNote: v }))}
            placeholder="What's the event? e.g. my wedding, beach trip"
            placeholderTextColor={colors.mute}
            maxLength={40}
            accessibilityLabel="What's the event?"
          />
        )}
      </>
    );
    cta = me.why ? 'Next' : 'Skip for now';
  } else if (step === 'style') {
    body = (
      <>
        <Title title="How do you like to eat?" sub="Same calories, different mix. Pick what feels easiest to stick with." />
        {MACRO_STYLES.map((m) => (
          <Choice key={m.key} on={f.style === m.key} title={m.label} detail={m.detail} onPress={() => set('style', m.key)} />
        ))}
      </>
    );
    cta = 'Show my plan';
  } else if (step === 'plan') {
    const goalDate = plan?.weeksToGoal != null ? weeksFromNow(plan.weeksToGoal, 'long') : null;
    const why = whyPhrase(me);
    body = plan ? (
      <>
        <Title title={name ? `Here's your plan, ${name} 🎉` : "Here's your plan 🎉"} sub="Made from your answers. You can change it anytime in Goals." />
        <View style={s.result}>
          <Text style={s.resultLabel}>Eat about</Text>
          <Text style={s.resultKcal}>{plan.goals.kcal.toLocaleString()} kcal</Text>
          <Text style={s.resultLabel}>a day</Text>
          <View style={s.macros}>
            <Macro label="Protein" g={plan.goals.protein} color={colors.protein} />
            <Macro label="Carbs" g={plan.goals.carbs} color={colors.carbs} />
            <Macro label="Fat" g={plan.goals.fat} color={colors.fat} />
          </View>
        </View>
        <Text style={s.soft}>
          Your body burns about {r0(plan.maintenance).toLocaleString()} kcal a day.
          {plan.dailyChange < -5 ? ` Eating ${r0(-plan.dailyChange)} less than that helps you lose fat steadily.` : ''}
          {plan.dailyChange > 5 ? ` Eating ${r0(plan.dailyChange)} more than that helps you build muscle with little fat.` : ''}
          {goal !== 'maintain' && goalDate ? ` You could reach ${showWeight(profile.goalWeightKg, u)} around ${goalDate}.` : ''}
        </Text>
        {plan.floored && (
          <Text style={s.soft}>We kept your calories at {plan.goals.kcal.toLocaleString()}, the safe minimum. Slow and steady still gets you there.</Text>
        )}
        {f.care.includes('pregnant') && (
          <Text style={s.soft}>We&apos;ve set calories to keep you steady. Your doctor or midwife can tell you exactly how much you and your baby need.</Text>
        )}
        {f.care.includes('eating_disorder') && (
          <Text style={s.soft}>
            This is a fueling target, not a limit. If tracking ever feels stressful, it&apos;s okay to take a break, and talking to someone you trust or a professional
            really helps.
          </Text>
        )}
        {f.care.includes('condition') && <Text style={s.soft}>We kept things gentle because of your health condition. Please check these numbers with your doctor.</Text>}
        {why && <Text style={s.why}>Every meal you log brings you closer to {why}. You&apos;ve got this 💪</Text>}
        <Pressable onPress={() => finish('/supplements')} style={s.link} disabled={saving}>
          <Ionicons name="flask-outline" size={18} color={colors.accent} />
          <Text style={s.linkText}>Take creatine, vitamins or other supplements? Set them up</Text>
        </Pressable>
      </>
    ) : (
      <Title title="Almost there" sub="Something above needs a quick fix." />
    );
    cta = 'Start tracking';
  }

  const onCta = step === 'plan' || step === 'young' ? () => finish() : next;

  return (
    <KeyboardAvoidingView style={[s.screen, { paddingTop: insets.top }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {step !== 'hello' && (
        <View style={s.top}>
          <Pressable onPress={back} hitSlop={10} style={s.backBtn} accessibilityLabel="Back">
            <Ionicons name="chevron-back" size={24} color={colors.ink} />
          </Pressable>
          {index >= 0 && (
            <View style={s.track} accessibilityLabel={`Step ${index + 1} of ${FLOW.length}`}>
              <View style={[s.fill, { width: `${((index + 1) / FLOW.length) * 100}%` }]} />
            </View>
          )}
        </View>
      )}
      <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
        {body}
        {tried &&
          issues.map((p) => (
            <Text key={p} style={s.warn}>
              {p}
            </Text>
          ))}
      </ScrollView>
      <View style={[s.bottom, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Pressable style={({ pressed }) => [s.cta, (pressed || saving) && { opacity: 0.8 }]} onPress={onCta} disabled={saving}>
          <Text style={s.ctaText}>{cta}</Text>
        </Pressable>
        {step === 'hello' && (
          <View style={s.helloLinks}>
            <Pressable
              onPress={() => router.navigate('/account')}
              hitSlop={8}
              accessibilityLabel="I already have an account"
            >
              <Text style={s.linkText}>I already have an account</Text>
            </Pressable>
            <Pressable onPress={close} hitSlop={8}>
              <Text style={s.later}>Maybe later</Text>
            </Pressable>
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

function Title({ title, sub }: { title: string; sub: string }) {
  return (
    <View style={{ marginBottom: 8 }}>
      <Text style={s.title}>{title}</Text>
      <Text style={s.sub}>{sub}</Text>
    </View>
  );
}

function Perk({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  return (
    <View style={s.perk}>
      <View style={s.perkIcon}>
        <Ionicons name={icon} size={18} color={colors.accent} />
      </View>
      <Text style={s.perkText}>{text}</Text>
    </View>
  );
}

function Choice({
  on,
  title,
  detail,
  onPress,
  check,
  icon,
  disabled,
}: {
  on: boolean;
  title: string;
  detail?: string;
  onPress: () => void;
  check?: boolean;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  disabled?: boolean;
}) {
  return (
    <Pressable
      style={({ pressed }) => [s.choice, on && s.choiceOn, disabled && { opacity: 0.45 }, pressed && { opacity: 0.8 }]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={check ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: on, disabled }}
    >
      {icon ? (
        <View style={[s.choiceIcon, on && { backgroundColor: colors.accent }]}>
          <Ionicons name={icon} size={18} color={on ? colors.white : colors.accent} />
        </View>
      ) : (
        <View style={[check ? s.box : s.radio, on && s.markOn]}>{on && <Ionicons name="checkmark" size={14} color={colors.white} />}</View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={s.choiceTitle}>{title}</Text>
        {detail ? <Text style={s.choiceDetail}>{detail}</Text> : null}
      </View>
    </Pressable>
  );
}

function Seg<T extends string>({ options, value, onChange }: { options: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={s.seg}>
      {options.map(([k, label]) => (
        <Pressable key={k} style={[s.segBtn, value === k && s.segOn]} onPress={() => onChange(k)} accessibilityState={{ selected: value === k }}>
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
      <Text style={s.q}>{label}</Text>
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
      <Text style={s.macroG}>{r1(g)} g</Text>
      <Text style={s.macroLabel}>{label}</Text>
    </View>
  );
}

const s = themed(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4 },
    backBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
    track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' },
    fill: { height: 6, borderRadius: 3, backgroundColor: colors.accent },
    page: { padding: 20, paddingBottom: 32, gap: 10 },
    hello: { alignItems: 'center', gap: 10, paddingTop: 40 },
    logo: { width: 88, height: 88, borderRadius: 28, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
    helloTitle: { fontSize: 30, fontWeight: '800', color: colors.ink, textAlign: 'center' },
    helloSub: { fontSize: 18, fontWeight: '700', color: colors.accent },
    helloText: { fontSize: 16, color: colors.mute, textAlign: 'center', lineHeight: 23, maxWidth: 340 },
    perks: { alignSelf: 'stretch', gap: 10, marginTop: 20 },
    perk: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: colors.line },
    perkIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
    perkText: { flex: 1, fontSize: 15, color: colors.ink, fontWeight: '600' },
    title: { fontSize: 25, fontWeight: '800', color: colors.ink, lineHeight: 31 },
    sub: { fontSize: 15, color: colors.mute, marginTop: 6, lineHeight: 21 },
    q: { color: colors.ink, fontWeight: '700', fontSize: 14, marginTop: 8, marginBottom: 2 },
    hint: { color: colors.mute, fontSize: 13, lineHeight: 18 },
    soft: { color: colors.ink, backgroundColor: colors.accentSoft, borderRadius: 12, padding: 12, fontSize: 14, lineHeight: 20 },
    why: { color: colors.ink, backgroundColor: colors.note, borderRadius: 12, padding: 12, fontSize: 14, lineHeight: 20, fontWeight: '600' },
    warn: { color: colors.over, backgroundColor: colors.overSoft, borderRadius: 10, padding: 10, fontSize: 14 },
    bigInput: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.line,
      borderRadius: 12,
      height: 52,
      paddingHorizontal: 14,
      fontSize: 17,
      color: colors.ink,
    },
    row: { flexDirection: 'row', gap: 10 },
    inputRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 12, paddingRight: 12 },
    input: { flex: 1, height: 50, paddingHorizontal: 12, fontSize: 17, color: colors.ink, minWidth: 0 },
    unit: { color: colors.mute, fontSize: 14 },
    seg: { flexDirection: 'row', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 4 },
    segBtn: { flex: 1, height: 40, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
    segOn: { backgroundColor: colors.accent },
    segText: { color: colors.mute, fontWeight: '700', fontSize: 15 },
    choice: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line, borderRadius: 14, padding: 14 },
    choiceOn: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
    choiceIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
    choiceTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
    choiceDetail: { fontSize: 13, color: colors.mute, marginTop: 2 },
    radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
    box: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
    markOn: { backgroundColor: colors.accent, borderColor: colors.accent },
    days: { flexDirection: 'row', gap: 6 },
    day: { flex: 1, height: 44, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
    dayOn: { backgroundColor: colors.accent, borderColor: colors.accent },
    dayText: { fontSize: 16, fontWeight: '700', color: colors.ink },
    dateCard: { backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.line, padding: 12, gap: 8 },
    stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    step: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
    month: { fontSize: 18, fontWeight: '800', color: colors.ink },
    quickRow: { flexDirection: 'row', gap: 8 },
    quick: { flex: 1, height: 34, borderRadius: 10, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
    quickOn: { backgroundColor: colors.accent },
    quickText: { color: colors.accent, fontWeight: '700', fontSize: 13 },
    result: { backgroundColor: colors.card, borderRadius: 18, borderWidth: 1, borderColor: colors.line, padding: 18, alignItems: 'center' },
    resultLabel: { color: colors.mute, fontSize: 14, fontWeight: '600' },
    resultKcal: { fontSize: 38, fontWeight: '800', color: colors.accent, marginVertical: 2 },
    macros: { flexDirection: 'row', gap: 10, marginTop: 14, alignSelf: 'stretch' },
    macro: { flex: 1, alignItems: 'center', backgroundColor: colors.bg, borderRadius: 12, paddingVertical: 10, gap: 2 },
    dot: { width: 10, height: 10, borderRadius: 5 },
    macroG: { fontSize: 18, fontWeight: '800', color: colors.ink },
    macroLabel: { fontSize: 12, color: colors.mute },
    link: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
    linkText: { color: colors.accent, fontWeight: '700', fontSize: 14, flexShrink: 1 },
    bottom: { paddingHorizontal: 20, paddingTop: 10, gap: 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bg },
    cta: { backgroundColor: colors.accent, borderRadius: 14, height: 54, alignItems: 'center', justifyContent: 'center' },
    ctaText: { color: colors.white, fontSize: 17, fontWeight: '800' },
    helloLinks: { alignItems: 'center', gap: 12 },
    later: { color: colors.mute, fontWeight: '600', fontSize: 14 },
  }),
);
