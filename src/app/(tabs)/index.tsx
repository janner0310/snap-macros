import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState, type ComponentProps } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bar } from '@/components/Bar';
import { CheckInCard } from '@/components/CheckInCard';
import { Macros } from '@/components/Macros';
import { Ring } from '@/components/Ring';
import { WinCelebration } from '@/components/WinCelebration';
import {
  addEntry,
  DEFAULT_GOALS,
  deleteEntry,
  entriesForDate,
  getGoals,
  getGym,
  getMe,
  getMeals,
  getProfile,
  getSupplements,
  getWater,
  getWaterPrefs,
  getWelcome,
  getWinsState,
  listDayTypes,
  listPendingPhotos,
  loggedDates,
  logItems,
  newId,
  saveMeals,
  saveWinsState,
  setDayType,
  setWater,
  type Entry,
  type Goals,
  type PendingPhoto,
} from '@/db';
import type { CheckIn } from '@/lib/checkin';
import { loadCheckIn } from '@/lib/checkinLoad';
import { coachLine, fiberGoal, SODIUM_LIMIT } from '@/lib/coach';
import { confirmDestructive } from '@/lib/confirm';
import { addDays, fromYmd, r0, ymd } from '@/lib/dates';
import { DONE_KCAL, reached, reachedText } from '@/lib/fits';
import { dayGoals, dayTypeFor, type DayType, type GymPrefs } from '@/lib/gym';
import { greeting, streak, weekStart } from '@/lib/stats';
import { firstName } from '@/lib/me';
import { mealName, mealTotals, sameFoods, toItem, type SavedMeal } from '@/lib/meals';
import { doseGrams, doseText, supplementLabel, type Supplement } from '@/lib/supplements';
import { useSyncStatus } from '@/lib/sync';
import { showWeight, type Units } from '@/lib/units';
import { addWaterMl, DEFAULT_WATER, glassLabel, showWater, type WaterPrefs } from '@/lib/water';
import { rememberWins, weekLabel, type Recap, type Win } from '@/lib/wins';
import { loadWins } from '@/lib/winsLoad';
import { cap, colors, SLOT_COLOR, SLOT_ICON, type Slot, themed } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];
const MAIN_MEALS: Slot[] = ['breakfast', 'lunch', 'snack', 'dinner'];
const EXTRA_MEALS: Slot[] = ['drink']; // supplements have their own checklist card

export default function Today() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ date?: string; at?: string }>();
  const [today, setToday] = useState(() => ymd(new Date()));
  const [date, setDate] = useState(params.date ?? today);

  // If the app stays open past midnight, move from yesterday to the new day (when the
  // screen was showing today), so food isn't logged to the wrong date.
  useEffect(() => {
    let last = ymd(new Date());
    const check = () => {
      const now = ymd(new Date());
      if (now === last) return;
      const was = last;
      last = now;
      setToday(now);
      setDate((d) => (d === was ? now : d));
    };
    const sub = AppState.addEventListener('change', (st) => st === 'active' && check());
    const timer = setInterval(check, 60_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [baseGoals, setGoals] = useState<Goals>(DEFAULT_GOALS);
  const [gym, setGym] = useState<GymPrefs | null>(null);
  const [dayOverride, setDayOverride] = useState<DayType | null>(null);
  const [pending, setPending] = useState<PendingPhoto[]>([]);
  const [logged, setLogged] = useState<string[]>([]);
  const [supps, setSupps] = useState<Supplement[]>([]);
  const [toggling, setToggling] = useState(false);
  const [yesterday, setYesterday] = useState<Entry[]>([]);
  const [savedMeals, setSavedMeals] = useState<SavedMeal[]>([]);
  const [name, setName] = useState('');
  // First open: 'welcome' until the welcome flow has been opened; 'finish' while it isn't done and there's no plan.
  // With an eating disorder, reaching a number isn't cheered.
  const [gentle, setGentle] = useState(false);
  const [setup, setSetup] = useState<'welcome' | 'finish' | null>(null);
  const { dataVersion } = useSyncStatus(); // reload when a sync brings in changes
  // A newly earned win to celebrate (once), and last week's recap until it's dismissed.
  const [celebrate, setCelebrate] = useState<{ win: Win; more: number; line: string } | null>(null);
  const [water, setWaterMl] = useState(0);
  const [waterPrefs, setWaterPrefs] = useState<WaterPrefs>(DEFAULT_WATER);
  const [units, setUnits] = useState<Units>('metric');
  const [waterNote, setWaterNote] = useState<string | null>(null);
  const [recap, setRecap] = useState<(Recap & { units: Units }) | null>(null);
  // A new calorie target to suggest, and the confirmation after it's accepted.
  const [checkIn, setCheckIn] = useState<CheckIn | null>(null);
  const [checkInNote, setCheckInNote] = useState<string | null>(null);

  // Opening Today from the Progress screen jumps to that day (`at` makes each tap count, even for the same day).
  const [jump, setJump] = useState(params.at);
  if (params.at !== jump) {
    setJump(params.at);
    if (params.date) setDate(params.date);
  }

  const load = useCallback(async () => {
    const [e, g, p, l, sp, y, m, me, welcome, profile, wins, ci] = await Promise.all([
      entriesForDate(db, date),
      getGoals(db),
      listPendingPhotos(db),
      loggedDates(db),
      getSupplements(db),
      entriesForDate(db, addDays(date, -1)),
      getMeals(db),
      getMe(db),
      getWelcome(db),
      getProfile(db),
      loadWins(db),
      loadCheckIn(db),
    ]);
    setCheckIn(ci.status === 'adjust' ? ci : null);
    // Celebrate new wins once (not before the welcome flow has been opened).
    if (wins.fresh.length && welcome !== null) {
      setCelebrate({ win: wins.fresh[0], more: wins.fresh.length - 1, line: wins.line });
      await saveWinsState(db, rememberWins(wins.wins, wins.state, wins.data.today));
    }
    setRecap(wins.recap && wins.state?.recap !== wins.recap.week ? { ...wins.recap, units: wins.units } : null);
    const [wml, wp, gp, types] = await Promise.all([getWater(db, date), getWaterPrefs(db, profile?.weightKg), getGym(db, profile?.gymDays), listDayTypes(db)]);
    setGym(gp);
    setDayOverride(types[date] ?? null);
    setWaterMl(wml);
    setWaterPrefs(wp);
    setUnits(me.units);
    setName(firstName(me.name));
    setGentle(!!profile?.care?.includes('eating_disorder'));
    setSetup(profile ? null : welcome === null ? 'welcome' : welcome === 'seen' ? 'finish' : null);
    setSupps(sp);
    setYesterday(y);
    setSavedMeals(m);
    setEntries(e);
    setGoals(g);
    setPending(p);
    setLogged(l);
  }, [db, date, dataVersion]); // eslint-disable-line react-hooks/exhaustive-deps

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // A brand-new user gets the welcome flow once.
  useEffect(() => {
    if (setup === 'welcome') router.push('/welcome');
  }, [setup]);

  const t = entries.reduce(
    (a, e) => ({
      kcal: a.kcal + e.kcal,
      protein: a.protein + e.protein,
      carbs: a.carbs + e.carbs,
      fat: a.fat + e.fat,
      fiber: a.fiber + (e.fiber ?? 0),
      sugar: a.sugar + (e.sugar ?? 0),
      sodium: a.sodium + (e.sodium ?? 0),
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 },
  );
  // Supplements ticked off the checklist are entries too, but they aren't food.
  const foodEntries = entries.filter((e) => e.slot !== 'supplement');
  // Foods logged before fiber/sugar/sodium were tracked (or photo guesses without them) aren't counted.
  const unknownExtras = foodEntries.filter((e) => e.fiber == null && e.sodium == null).length;
  // Training or rest day: the targets shift a little when a training-day boost is set.
  const scheduled = gym ? dayTypeFor(date, gym) : 'rest';
  const dayType = dayOverride ?? scheduled;
  const goals = gym ? dayGoals(baseGoals, gym, dayType) : baseGoals;
  const dayShift = goals.kcal - baseGoals.kcal;
  const showDayType = !!gym && (gym.days.length > 0 || dayOverride != null);
  const flipDay = () => {
    const next: DayType = dayType === 'train' ? 'rest' : 'train';
    const ov = next === scheduled ? null : next;
    setDayOverride(ov);
    setDayType(db, date, ov);
  };

  const left = goals.kcal - t.kcal;
  const isToday = date === today;
  // Once a macro is reached, the card below points to foods that fill the others.
  const macrosLeft = { kcal: left, protein: goals.protein - t.protein, carbs: goals.carbs - t.carbs, fat: goals.fat - t.fat };
  const reach = reached(macrosLeft, goals);
  const fitsCard = reach ? reachedText(reach, macrosLeft, gentle) : null;
  const loggedSet = new Set(logged);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart(date), i));
  const streakDays = streak(logged, today);
  const coach = coachLine(t, goals, foodEntries.length, isToday, new Date().getHours());
  const fGoal = fiberGoal(goals.kcal);
  const dateTitle = fromYmd(date).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });

  const remove = (e: Entry) =>
    confirmDestructive('Delete entry?', `${e.name} · ${r0(e.kcal)} kcal`, 'Delete', async () => {
      await deleteEntry(db, e.id);
      load();
    });

  const suppEntries = entries.filter((e) => e.slot === 'supplement');
  const takenOf = (x: Supplement) => suppEntries.find((e) => e.name === supplementLabel(x));
  const suppLabels = new Set(supps.map(supplementLabel));
  const otherSupps = suppEntries.filter((e) => !suppLabels.has(e.name));
  const takenCount = supps.filter((x) => takenOf(x)).length;

  /** Tap a supplement to mark it taken (logs it) or not taken (removes that log). */
  const toggleSupp = async (x: Supplement) => {
    if (toggling) return;
    setToggling(true);
    try {
      const got = takenOf(x);
      if (got) await deleteEntry(db, got.id);
      else
        await addEntry(db, {
          id: newId(),
          date,
          ts: Date.now(),
          slot: 'supplement',
          name: supplementLabel(x),
          grams: doseGrams(x),
          kcal: x.kcal,
          protein: x.protein,
          carbs: x.carbs,
          fat: x.fat,
          source: 'manual',
        });
      await load();
    } finally {
      setToggling(false);
    }
  };

  /** Save a meal's foods to My meals (skipped if the same foods are already saved). */
  const saveMeal = async (list: Entry[]) => {
    const items = list.map(toItem);
    if (savedMeals.some((m) => sameFoods(m.items, items))) return;
    await saveMeals(db, [...savedMeals, { id: newId(), name: mealName(items), items }]);
    load();
  };

  const copyYesterday = async (slot: Slot) => {
    await logItems(db, yesterday.filter((e) => e.slot === slot).map(toItem), date, slot);
    load();
  };

  const add = (pathname: '/add' | '/photo' | '/scan', slot?: Slot) =>
    router.push({ pathname, params: slot ? { date, slot } : { date } });
  // Snap meal goes straight to the camera.
  const snap = () => router.push({ pathname: '/photo', params: { date, camera: '1' } });

  /** Add a glass (or take one back), and cheer once the goal is reached. */
  const sip = async (delta: number) => {
    const next = addWaterMl(water, delta);
    setWaterMl(next);
    const reached = water < waterPrefs.goalMl && next >= waterPrefs.goalMl;
    setWaterNote(reached ? 'Water goal reached! Nice work staying hydrated 💧' : null);
    await setWater(db, date, next);
    if (reached) load(); // a water win may be waiting to be celebrated
  };
  const glasses = Math.min(12, Math.max(1, Math.round(waterPrefs.goalMl / waterPrefs.glassMl)));
  const glassesFull = Math.min(glasses, Math.floor(water / waterPrefs.glassMl + 1e-6));

  const dismissRecap = async () => {
    if (!recap) return;
    setRecap(null);
    const st = await getWinsState(db);
    await saveWinsState(db, { earned: st?.earned ?? {}, recap: recap.week });
  };

  const meals = [...MAIN_MEALS, ...EXTRA_MEALS.filter((m) => entries.some((e) => e.slot === m))];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        {/* Header band */}
        <View style={[s.band, { paddingTop: insets.top + 14 }]}>
          <View style={s.top}>
            <View style={{ flex: 1 }}>
              <Text style={s.hello}>{isToday ? `${greeting()}${name ? `, ${name}` : ''}` : 'Looking back'}</Text>
              <Text style={s.dateTitle}>{dateTitle}</Text>
            </View>
            {streakDays > 0 && (
              <View style={s.streak} accessibilityLabel={`${streakDays} day logging streak`}>
                <Ionicons name="flame" size={18} color={colors.carbs} />
                <Text style={s.streakText}>{streakDays}</Text>
              </View>
            )}
          </View>

          <Pressable style={({ pressed }) => [s.coach, pressed && { opacity: 0.8 }]} onPress={() => router.push('/coach')} accessibilityHint="Opens the AI coach">
            <Text style={s.coachText}>{coach}</Text>
            <View style={s.coachAsk}>
              <Ionicons name="sparkles" size={14} color={colors.accent} />
              <Text style={s.coachAskText}>Ask coach</Text>
            </View>
          </Pressable>

          {/* Week strip */}
          <View style={s.week}>
            <Pressable onPress={() => setDate(addDays(date, -7))} hitSlop={8} accessibilityLabel="Previous week" style={s.weekArrow}>
              <Ionicons name="chevron-back" size={18} color={colors.mute} />
            </Pressable>
            {days.map((d) => {
              const sel = d === date;
              const future = d > today;
              return (
                <Pressable
                  key={d}
                  disabled={future}
                  onPress={() => setDate(d)}
                  style={[s.day, sel && s.daySel, future && { opacity: 0.4 }]}
                  accessibilityLabel={fromYmd(d).toDateString()}
                >
                  <Text style={[s.dayLetter, sel && { color: colors.white }]}>
                    {fromYmd(d).toLocaleDateString(undefined, { weekday: 'narrow' })}
                  </Text>
                  <Text style={[s.dayNum, sel && { color: colors.white }]}>{fromYmd(d).getDate()}</Text>
                  <View style={[s.dot, loggedSet.has(d) && { backgroundColor: sel ? colors.white : colors.accent }]} />
                </Pressable>
              );
            })}
            <Pressable
              onPress={() => setDate(addDays(date, 7) > today ? today : addDays(date, 7))}
              disabled={weekStart(date) === weekStart(today)}
              hitSlop={8}
              accessibilityLabel="Next week"
              style={[s.weekArrow, weekStart(date) === weekStart(today) && { opacity: 0.3 }]}
            >
              <Ionicons name="chevron-forward" size={18} color={colors.mute} />
            </Pressable>
          </View>

          <View style={s.summary}>
          {showDayType && (
            <Pressable
              style={({ pressed }) => [s.dayType, dayType === 'train' ? s.dayTrain : s.dayRest, pressed && { opacity: 0.75 }]}
              onPress={flipDay}
              accessibilityRole="button"
              accessibilityLabel={`${dayType === 'train' ? 'Training day' : 'Rest day'}. Tap to switch to a ${dayType === 'train' ? 'rest' : 'training'} day`}
            >
              <Ionicons name={dayType === 'train' ? 'barbell' : 'bed'} size={14} color={dayType === 'train' ? colors.accent : colors.protein} />
              <Text style={[s.dayTypeText, { color: dayType === 'train' ? colors.accent : colors.protein }]}>
                {dayType === 'train' ? 'Training day' : 'Rest day'}
                {dayShift ? ` · ${dayShift > 0 ? '+' : '−'}${Math.abs(dayShift)} kcal` : ''}
              </Text>
              <Ionicons name="swap-horizontal" size={14} color={colors.mute} />
            </Pressable>
          )}
          {/* Calories */}
          <View style={s.ringRow}>
            <View style={s.side}>
              <Text style={s.sideNum}>{r0(t.kcal).toLocaleString()}</Text>
              <Text style={s.sideLabel}>eaten</Text>
            </View>
            <Ring size={150} stroke={14} progress={goals.kcal ? t.kcal / goals.kcal : 0} color={colors.accent} overColor={colors.over} track={colors.accentSoft}>
              <Text style={s.ringNum}>{r0(Math.abs(left)).toLocaleString()}</Text>
              <Text style={s.ringLabel}>{left >= 0 ? 'kcal left' : 'kcal over'}</Text>
            </Ring>
            <View style={s.side}>
              <Text style={s.sideNum}>{goals.kcal.toLocaleString()}</Text>
              <Text style={s.sideLabel}>goal</Text>
            </View>
          </View>

          {/* Macros */}
          <View style={s.macros}>
            <Macro label="Protein" value={t.protein} goal={goals.protein} color={colors.protein} soft={colors.proteinSoft} />
            <Macro label="Carbs" value={t.carbs} goal={goals.carbs} color={colors.carbs} soft={colors.carbsSoft} />
            <Macro label="Fat" value={t.fat} goal={goals.fat} color={colors.fat} soft={colors.fatSoft} />
          </View>

          {/* Fiber, sugar, sodium */}
          <View style={s.extras}>
            <Extra label="Fiber" value={`${r0(t.fiber)} / ${fGoal} g`} pct={(t.fiber / fGoal) * 100} color={colors.fiber} />
            <Extra label="Sugar" value={`${r0(t.sugar)} g`} />
            <Extra
              label="Sodium"
              value={`${r0(t.sodium).toLocaleString()} mg`}
              pct={(t.sodium / SODIUM_LIMIT) * 100}
              color={t.sodium > SODIUM_LIMIT ? colors.over : colors.sodium}
            />
          </View>
          {unknownExtras > 0 && (
            <Text style={s.extrasNote}>
              {unknownExtras === 1 ? '1 item has' : `${unknownExtras} items have`} no fiber, sugar or sodium data.
            </Text>
          )}
          </View>
        </View>

        <View style={s.body}>
          {pending.length > 0 && (
            <Pressable style={s.pending} onPress={() => router.push({ pathname: '/photo', params: { pendingId: pending[0].id } })}>
              <Ionicons name="cloud-upload" size={22} color={colors.ink} />
              <Text style={s.pendingText}>
                {pending.length === 1 ? '1 photo is' : `${pending.length} photos are`} waiting to be analyzed. Tap when you&apos;re online.
              </Text>
              <Ionicons name="chevron-forward" size={18} color={colors.ink} />
            </Pressable>
          )}

          {/* Quick add */}
          <View style={s.quick}>
            <QuickBtn icon="camera" label="Snap meal" bg={colors.accent} onPress={snap} />
            <QuickBtn icon="barcode-outline" label="Scan" bg={colors.card} fg={colors.ink} iconColor={colors.accent} onPress={() => add('/scan')} />
            <QuickBtn icon="search" label="Search" bg={colors.card} fg={colors.ink} iconColor={colors.accent} onPress={() => add('/add')} />
          </View>

          {isToday && (
            <Pressable style={({ pressed }) => [s.fits, pressed && { opacity: 0.8 }]} onPress={() => router.push('/fits')} accessibilityRole="button">
              <View style={[s.setupIcon, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name="restaurant" size={18} color={colors.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.setupTitle}>{fitsCard?.title ?? 'What fits my macros?'}</Text>
                <Text style={s.setupText}>
                  {fitsCard
                    ? fitsCard.text
                    : left >= DONE_KCAL
                    ? `Ideas for ${r0(left).toLocaleString()} kcal${goals.protein - t.protein >= 5 ? ` and ${r0(goals.protein - t.protein)} g protein` : ''}`
                    : 'If you’re still hungry, tap here'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.mute} />
            </Pressable>
          )}

          {setup === 'finish' && (
            <Pressable style={({ pressed }) => [s.setup, pressed && { opacity: 0.8 }]} onPress={() => router.push('/welcome')} accessibilityRole="button">
              <View style={s.setupIcon}>
                <Ionicons name="rocket-outline" size={20} color={colors.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.setupTitle}>Finish setting up</Text>
                <Text style={s.setupText}>Answer a few quick questions and get calories and macros made for you.</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.accent} />
            </Pressable>
          )}

          {checkIn && isToday && (
            <View style={{ marginBottom: 14 }}>
              <CheckInCard
                checkIn={checkIn}
                units={units}
                onAnswered={(message) => {
                  setCheckInNote(message);
                  load();
                }}
              />
            </View>
          )}
          {checkInNote && (
            <Pressable style={s.checkInNote} onPress={() => setCheckInNote(null)} accessibilityRole="button" accessibilityHint="Hides this message">
              <Ionicons name="checkmark-circle" size={20} color={colors.accent} />
              <Text style={s.checkInNoteText}>{checkInNote}</Text>
              <Ionicons name="close" size={18} color={colors.mute} />
            </Pressable>
          )}

          {recap && (
            <View style={s.recap}>
              <View style={s.recapHead}>
                <Text style={s.recapEmoji}>🗓️</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.recapTitle}>Your week in review</Text>
                  <Text style={s.recapSub}>{weekLabel(recap.week, recap.to)}</Text>
                </View>
              </View>
              <View style={s.recapStats}>
                <RecapStat value={`${recap.logged}/7`} label="days logged" />
                <RecapStat value={String(recap.proteinHit)} label={recap.proteinHit === 1 ? 'protein day' : 'protein days'} />
                <RecapStat value={String(recap.onTarget)} label="on target" />
                {recap.weight != null && (
                  <RecapStat
                    value={`${recap.weight > 0 ? '+' : recap.weight < 0 ? '−' : ''}${showWeight(Math.abs(recap.weight), recap.units)}`}
                    label="weight"
                  />
                )}
              </View>
              <Text style={s.recapCheer}>
                {recapLine(recap.cheer, name, recap.logged >= 4 ? 'small steps like these add up.' : 'a fresh week starts now.')}
              </Text>
              <View style={s.recapBtns}>
                <Pressable style={[s.recapBtn, s.recapBtnMain]} onPress={dismissRecap} accessibilityRole="button">
                  <Text style={[s.recapBtnText, { color: colors.white }]}>Got it</Text>
                </Pressable>
                <Pressable style={s.recapBtn} onPress={() => router.navigate('/history')} accessibilityRole="button">
                  <Text style={s.recapBtnText}>See Progress</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* Meals */}
          <Text style={s.section}>Meals</Text>
          {meals.map((slot) => {
            const list = entries.filter((e) => e.slot === slot);
            const kcal = list.reduce((a, e) => a + e.kcal, 0);
            return (
              <View key={slot} style={s.meal}>
                <View style={s.mealHead}>
                  <View style={[s.mealIcon, { backgroundColor: SLOT_COLOR[slot].bg }]}>
                    <Ionicons name={SLOT_ICON[slot]} size={20} color={SLOT_COLOR[slot].fg} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.mealName}>{cap(slot)}</Text>
                    <Text style={s.mealMeta}>
                      {list.length ? `${r0(kcal).toLocaleString()} kcal · ${list.length} ${list.length === 1 ? 'item' : 'items'}` : 'Nothing yet'}
                    </Text>
                  </View>
                  {list.length > 0 && (() => {
                    const saved = savedMeals.some((m) => sameFoods(m.items, list.map(toItem)));
                    return (
                      <Pressable
                        style={({ pressed }) => [s.mealSave, pressed && s.pressed]}
                        onPress={() => saveMeal(list)}
                        disabled={saved}
                        hitSlop={6}
                        accessibilityLabel={saved ? `${cap(slot)} is saved in My meals` : `Save ${slot} to My meals`}
                      >
                        <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={18} color={saved ? SLOT_COLOR[slot].fg : colors.mute} />
                      </Pressable>
                    );
                  })()}
                  <Pressable
                    style={({ pressed }) => [s.mealAdd, { backgroundColor: SLOT_COLOR[slot].bg }, pressed && s.pressed]}
                    onPress={() => add('/add', slot)}
                    hitSlop={6}
                    accessibilityLabel={`Add to ${slot}`}
                  >
                    <Ionicons name="add" size={22} color={SLOT_COLOR[slot].fg} />
                  </Pressable>
                </View>
                {list.length === 0 &&
                  (() => {
                    const prev = yesterday.filter((e) => e.slot === slot);
                    if (!prev.length) return null;
                    const tot = mealTotals(prev.map(toItem));
                    return (
                      <Pressable
                        style={({ pressed }) => [s.repeat, { borderColor: SLOT_COLOR[slot].bg }, pressed && { opacity: 0.7 }]}
                        onPress={() => copyYesterday(slot)}
                        accessibilityLabel={`Log the same ${slot} as yesterday: ${mealName(prev)}, ${r0(tot.kcal)} kcal`}
                      >
                        <Ionicons name="repeat" size={18} color={SLOT_COLOR[slot].fg} />
                        <View style={{ flex: 1 }}>
                          <Text style={s.repeatTitle}>Same as yesterday</Text>
                          <Text style={s.itemMeta} numberOfLines={1}>
                            {mealName(prev)} · {r0(tot.kcal)} kcal
                          </Text>
                        </View>
                        <Ionicons name="add-circle" size={22} color={SLOT_COLOR[slot].fg} />
                      </Pressable>
                    );
                  })()}
                {list.map((e) => (
                  <View key={e.id} style={s.item}>
                    <Pressable
                      style={({ pressed }) => [s.itemTap, pressed && { opacity: 0.6 }]}
                      onPress={() => router.push({ pathname: '/entry', params: { id: e.id } })}
                      accessibilityLabel={`${e.name}, ${r0(e.kcal)} kcal. Show details`}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={s.itemName} numberOfLines={1}>
                          {e.name}
                        </Text>
                        <Macros style={s.itemMeta} prefix={e.grams > 0 ? `${r0(e.grams)} g` : undefined} protein={e.protein} carbs={e.carbs} fat={e.fat} />
                      </View>
                      <Text style={s.itemKcal}>{r0(e.kcal)}</Text>
                      <Ionicons name="chevron-forward" size={16} color={colors.line} />
                    </Pressable>
                    <Pressable onPress={() => remove(e)} hitSlop={10} accessibilityLabel={`Delete ${e.name}`}>
                      <Ionicons name="close" size={20} color={colors.mute} />
                    </Pressable>
                  </View>
                ))}
              </View>
            );
          })}
          {/* Water */}
          <View style={s.meal}>
            <View style={s.mealHead}>
              <View style={[s.mealIcon, { backgroundColor: colors.proteinSoft }]}>
                <Ionicons name="water" size={20} color={colors.protein} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.mealName}>Water</Text>
                <Text style={s.mealMeta}>
                  {showWater(water, units)} of {showWater(waterPrefs.goalMl, units)}
                  {water >= waterPrefs.goalMl ? ' ✓' : ''}
                </Text>
              </View>
              <Pressable style={({ pressed }) => [s.manage, { backgroundColor: colors.proteinSoft }, pressed && s.pressed]} onPress={() => router.push('/water')} accessibilityLabel="Water goal and glass size">
                <Text style={[s.manageText, { color: colors.protein }]}>Goal</Text>
              </Pressable>
            </View>
            <View style={s.glasses} accessibilityLabel={`${glassesFull} of ${glasses} glasses`}>
              {Array.from({ length: glasses }, (_, i) => (
                <Ionicons key={i} name={i < glassesFull ? 'water' : 'water-outline'} size={22} color={i < glassesFull ? colors.protein : colors.line} />
              ))}
            </View>
            <View style={s.track}>
              <View style={[s.trackFill, { width: `${Math.min(100, (water / waterPrefs.goalMl) * 100)}%` }]} />
            </View>
            {waterNote && <Text style={s.waterNote}>{waterNote}</Text>}
            <View style={s.waterBtns}>
              <Pressable
                style={({ pressed }) => [s.waterMinus, water <= 0 && { opacity: 0.4 }, pressed && s.pressed]}
                disabled={water <= 0}
                onPress={() => sip(-waterPrefs.glassMl)}
                accessibilityLabel="Remove a glass"
              >
                <Ionicons name="remove" size={20} color={colors.protein} />
              </Pressable>
              <Pressable style={({ pressed }) => [s.waterAdd, pressed && s.pressed]} onPress={() => sip(waterPrefs.glassMl)} accessibilityRole="button">
                <Ionicons name="add" size={20} color={colors.white} />
                <Text style={s.waterAddText}>{glassLabel(waterPrefs.glassMl, units)}</Text>
              </Pressable>
            </View>
          </View>

          {/* Supplements checklist */}
          <View style={s.meal}>
            <View style={s.mealHead}>
              <View style={[s.mealIcon, { backgroundColor: SLOT_COLOR.supplement.bg }]}>
                <Ionicons name="flask" size={20} color={SLOT_COLOR.supplement.fg} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.mealName}>Supplements</Text>
                <Text style={s.mealMeta}>
                  {supps.length
                    ? takenCount === supps.length
                      ? `All ${supps.length} taken ✓`
                      : `${takenCount} of ${supps.length} taken`
                    : 'Track creatine, fish oil, vitamins and more'}
                </Text>
              </View>
              <Pressable
                style={({ pressed }) => [s.manage, pressed && s.pressed]}
                onPress={() => router.push('/supplements')}
                accessibilityLabel={supps.length ? 'Manage supplements' : 'Set up supplements'}
              >
                <Text style={s.manageText}>{supps.length ? 'Manage' : 'Set up'}</Text>
              </Pressable>
            </View>
            {supps.map((x) => {
              const got = takenOf(x);
              return (
                <Pressable
                  key={x.id}
                  style={({ pressed }) => [s.item, pressed && { opacity: 0.6 }]}
                  onPress={() => toggleSupp(x)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: !!got }}
                  accessibilityLabel={`${x.name} ${doseText(x)}`}
                >
                  <Ionicons
                    name={got ? 'checkmark-circle' : 'ellipse-outline'}
                    size={26}
                    color={got ? SLOT_COLOR.supplement.fg : colors.line}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[s.itemName, got && { color: colors.mute }]}>{x.name}</Text>
                    <Text style={s.itemMeta}>
                      {doseText(x)}
                      {got ? ` · taken ${new Date(got.ts).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}` : ''}
                    </Text>
                  </View>
                  {x.kcal > 0 && <Text style={s.itemMeta}>{Math.round(x.kcal)} kcal</Text>}
                </Pressable>
              );
            })}
            {otherSupps.map((e) => (
              <Pressable key={e.id} style={s.item} onPress={() => router.push({ pathname: '/entry', params: { id: e.id } })}>
                <Ionicons name="checkmark-circle" size={26} color={SLOT_COLOR.supplement.fg} />
                <View style={{ flex: 1 }}>
                  <Text style={s.itemName} numberOfLines={1}>
                    {e.name}
                  </Text>
                  <Text style={s.itemMeta}>Logged {new Date(e.ts).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</Text>
                </View>
                <Text style={s.itemKcal}>{r0(e.kcal)}</Text>
              </Pressable>
            ))}
          </View>

          {!foodEntries.length && (
            <View style={s.empty}>
              <Text style={s.emptyEmoji}>{isToday ? '🍽️' : '📅'}</Text>
              <Text style={s.hint}>{isToday ? 'Snap a photo, scan a barcode, or search to log your first food today.' : 'Nothing was logged on this day.'}</Text>
            </View>
          )}
        </View>
      </ScrollView>
      {celebrate && (
        <WinCelebration
          win={celebrate.win}
          more={celebrate.more}
          line={celebrate.line}
          onClose={() => setCelebrate(null)}
          onSeeAll={() => {
            setCelebrate(null);
            router.push('/wins');
          }}
        />
      )}
    </View>
  );
}

/** "Solid week! Ana, small steps like these add up." or, with no name, "Solid week! Small steps…" */
const recapLine = (cheer: string, name: string, rest: string) => `${cheer} ${name ? `${name}, ${rest}` : rest[0].toUpperCase() + rest.slice(1)}`;

function RecapStat({ value, label }: { value: string; label: string }) {
  return (
    <View style={s.recapStat}>
      <Text style={s.recapNum}>{value}</Text>
      <Text style={s.recapLabel}>{label}</Text>
    </View>
  );
}

function Macro({ label, value, goal, color, soft }: { label: string; value: number; goal: number; color: string; soft: string }) {
  const pct = Math.min(100, goal > 0 ? (value / goal) * 100 : 0);
  const rest = goal - value;
  const hit = goal > 0 && rest <= 0 && rest > -goal * 0.1;
  return (
    <View style={[s.macro, { backgroundColor: soft }]}>
      <View style={s.macroTop}>
        <Text style={[s.macroLabel, { color }]}>{label}</Text>
        {hit && <Ionicons name="checkmark-circle" size={16} color={color} />}
      </View>
      <Text style={s.macroVal}>
        {r0(value)}
        <Text style={s.macroGoal}> / {r0(goal)} g</Text>
      </Text>
      <Bar pct={pct} color={color} track={colors.track} style={{ marginTop: 6 }} />
      <Text style={s.macroLeft}>{rest >= 0 ? `${r0(rest)} g left` : `${r0(-rest)} g over`}</Text>
    </View>
  );
}

function Extra({ label, value, pct, color }: { label: string; value: string; pct?: number; color?: string }) {
  return (
    <View style={s.extra}>
      <Text style={s.extraLabel}>{label}</Text>
      <Text style={s.extraVal}>{value}</Text>
      {pct != null && color ? <Bar pct={pct} color={color} track={colors.line} height={4} style={{ marginTop: 5 }} /> : <View style={{ height: 9 }} />}
    </View>
  );
}

function QuickBtn({
  icon,
  label,
  bg,
  fg = colors.white,
  iconColor,
  onPress,
}: {
  icon: IconName;
  label: string;
  bg: string;
  fg?: string;
  iconColor?: string;
  onPress: () => void;
}) {
  const outlined = bg === colors.card;
  return (
    <Pressable style={({ pressed }) => [s.qBtn, { backgroundColor: bg }, outlined && s.qOutlined, pressed && { opacity: 0.85, transform: [{ scale: 0.97 }] }]} onPress={onPress}>
      <Ionicons name={icon} size={26} color={iconColor ?? fg} />
      <Text style={[s.qText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

const s = themed(() =>
  StyleSheet.create({
    glasses: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 10 },
    track: { height: 6, borderRadius: 3, backgroundColor: colors.proteinSoft, marginTop: 10, overflow: 'hidden' },
    trackFill: { height: 6, borderRadius: 3, backgroundColor: colors.protein },
    waterNote: { color: colors.protein, fontWeight: '700', fontSize: 13, marginTop: 8 },
    waterBtns: { flexDirection: 'row', gap: 8, marginTop: 12 },
    waterMinus: { width: 48, height: 44, borderRadius: 12, backgroundColor: colors.proteinSoft, alignItems: 'center', justifyContent: 'center' },
    waterAdd: { flex: 1, height: 44, borderRadius: 12, backgroundColor: colors.protein, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
    waterAddText: { color: colors.white, fontWeight: '800', fontSize: 15 },
    recap: { backgroundColor: colors.card, borderRadius: 18, borderWidth: 1, borderColor: colors.line, padding: 14, marginBottom: 14 },
    checkInNote: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.accentSoft, borderRadius: 16, padding: 14, marginBottom: 14 },
    checkInNoteText: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '600', color: colors.ink },
    recapHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    recapEmoji: { fontSize: 28 },
    recapTitle: { fontSize: 16, fontWeight: '800', color: colors.ink },
    recapSub: { fontSize: 13, color: colors.mute, marginTop: 1 },
    recapStats: { flexDirection: 'row', gap: 8, marginTop: 12 },
    recapStat: { flex: 1, backgroundColor: colors.bg, borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
    recapNum: { fontSize: 17, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
    recapLabel: { fontSize: 11, color: colors.mute, marginTop: 2, textAlign: 'center' },
    recapCheer: { fontSize: 14, color: colors.ink, marginTop: 12, lineHeight: 20 },
    recapBtns: { flexDirection: 'row', gap: 8, marginTop: 12 },
    recapBtn: { flex: 1, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft },
    recapBtnMain: { backgroundColor: colors.accent },
    recapBtnText: { fontSize: 14, fontWeight: '700', color: colors.accent },
    band: { paddingHorizontal: 16, paddingBottom: 4 },
    top: { flexDirection: 'row', alignItems: 'center' },
    hello: { color: colors.mute, fontSize: 14, fontWeight: '600' },
    dateTitle: { color: colors.ink, fontSize: 24, fontWeight: '800', marginTop: 2 },
    streak: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, height: 36, borderRadius: 18 },
    streakText: { color: colors.ink, fontWeight: '800', fontSize: 16 },
    coach: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.accentSoft, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 14, marginTop: 12 },
    coachAsk: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.card, borderRadius: 12, paddingHorizontal: 8, height: 26 },
    coachAskText: { color: colors.accent, fontWeight: '700', fontSize: 12 },
    coachText: { flex: 1, color: colors.accent, fontSize: 14, fontWeight: '600', lineHeight: 20 },

    week: { flexDirection: 'row', alignItems: 'center', marginTop: 14, gap: 2 },
    weekArrow: { width: 22, alignItems: 'center' },
    day: { flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: 14 },
    daySel: { backgroundColor: colors.accent },
    dayLetter: { color: colors.mute, fontSize: 12, fontWeight: '600' },
    dayNum: { color: colors.ink, fontSize: 16, fontWeight: '800', marginTop: 2 },
    dot: { width: 5, height: 5, borderRadius: 3, marginTop: 3, backgroundColor: 'transparent' },

    summary: { backgroundColor: colors.card, borderRadius: 20, padding: 14, marginTop: 14, borderWidth: 1, borderColor: colors.line },
    ringRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    side: { flex: 1, alignItems: 'center' },
    sideNum: { color: colors.ink, fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
    sideLabel: { color: colors.mute, fontSize: 13 },
    ringNum: { color: colors.ink, fontSize: 32, fontWeight: '800', fontVariant: ['tabular-nums'] },
    ringLabel: { color: colors.mute, fontSize: 13, fontWeight: '600' },

    macros: { flexDirection: 'row', gap: 8, marginTop: 16 },
    macro: { flex: 1, backgroundColor: colors.bg, borderRadius: 14, padding: 10 },
    macroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    macroLabel: { color: colors.mute, fontSize: 12, fontWeight: '700' },
    macroVal: { color: colors.ink, fontSize: 18, fontWeight: '800', marginTop: 2 },
    macroGoal: { fontSize: 12, fontWeight: '600', color: colors.mute },
    macroLeft: { color: colors.mute, fontSize: 11, marginTop: 4 },
    extras: { flexDirection: 'row', gap: 8, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line },
    extra: { flex: 1, paddingHorizontal: 4 },
    extraLabel: { color: colors.mute, fontSize: 11, fontWeight: '700' },
    extraVal: { color: colors.ink, fontSize: 14, fontWeight: '700', marginTop: 1, fontVariant: ['tabular-nums'] },
    extrasNote: { color: colors.mute, fontSize: 11, marginTop: 8, textAlign: 'center' },
    pressed: { opacity: 0.8, transform: [{ scale: 0.94 }] },
    empty: { alignItems: 'center', paddingVertical: 10 },
    emptyEmoji: { fontSize: 34, marginBottom: 4 },

    body: { padding: 16 },
    pending: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.note, borderRadius: 14, padding: 14, marginBottom: 14 },
    pendingText: { flex: 1, color: colors.ink, fontWeight: '600' },

    quick: { flexDirection: 'row', gap: 10, marginBottom: 12 },
    fits: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 12, marginBottom: 20 },
    qBtn: { flex: 1, height: 84, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 6 },
    qOutlined: { borderWidth: 1, borderColor: colors.line },
    qText: { fontWeight: '700', fontSize: 14 },

    setup: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.accentSoft, borderRadius: 16, padding: 14, marginBottom: 16 },
    setupIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
    setupTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
    setupText: { fontSize: 13, color: colors.mute, marginTop: 2 },
    section: { fontSize: 18, fontWeight: '800', color: colors.ink, marginBottom: 10 },
    meal: { backgroundColor: colors.card, borderRadius: 18, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: colors.line },
    mealHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    mealIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
    mealName: { fontSize: 16, fontWeight: '800', color: colors.ink },
    mealMeta: { fontSize: 13, color: colors.mute, marginTop: 1 },
    manage: { backgroundColor: SLOT_COLOR.supplement.bg, borderRadius: 16, paddingHorizontal: 12, height: 32, justifyContent: 'center' },
    manageText: { color: SLOT_COLOR.supplement.fg, fontWeight: '700', fontSize: 13 },
    mealSave: { width: 32, height: 36, alignItems: 'center', justifyContent: 'center' },
    repeat: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, borderWidth: 1, borderStyle: 'dashed', borderRadius: 12, padding: 10 },
    repeatTitle: { fontSize: 14, fontWeight: '700', color: colors.ink },
    mealAdd: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, marginTop: 6, borderTopWidth: 1, borderTopColor: colors.line },
    itemTap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
    itemName: { fontSize: 15, fontWeight: '600', color: colors.ink },
    itemMeta: { fontSize: 12, color: colors.mute, marginTop: 2 },
    itemKcal: { fontSize: 16, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
    hint: { color: colors.mute, textAlign: 'center', marginTop: 6, paddingHorizontal: 20 },
    dayType: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center', paddingHorizontal: 12, height: 30, borderRadius: 15, marginBottom: 10 },
    dayTrain: { backgroundColor: colors.accentSoft },
    dayRest: { backgroundColor: colors.proteinSoft },
    dayTypeText: { fontSize: 13, fontWeight: '700' },
  }),
);
