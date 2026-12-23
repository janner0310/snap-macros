// Settings: one place for how the app looks and works: theme, units, training days,
// habits (reminders, water, supplements), body tracking and your data.
import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router, useFocusEffect, usePathname, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState, type ComponentProps } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { allEntries, getGoals, getGym, getMe, getProfile, saveGym, saveMe, type Goals } from '@/db';
import { entriesCsv } from '@/lib/csv';
import { BOOSTS, cycle, dayGoals, type GymPrefs } from '@/lib/gym';
import type { Me } from '@/lib/me';
import { shareTextFile } from '@/lib/share';
import { setThemeMode, THEME_MODES, useThemeMode } from '@/lib/themeMode';
import { colors, themed } from '@/theme';

const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function Settings() {
  const db = useSQLiteContext();
  const path = usePathname();
  const mode = useThemeMode();
  const [me, setMe] = useState<Me | null>(null);
  const [gym, setGym] = useState<GymPrefs | null>(null);
  const [goals, setGoals] = useState<Goals | null>(null);
  const [exporting, setExporting] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      Promise.all([getMe(db), getProfile(db), getGoals(db)]).then(async ([m, p, g]) => {
        const gp = await getGym(db, p?.gymDays);
        if (!alive) return;
        setMe(m);
        setGym(gp);
        setGoals(g);
      });
      return () => {
        alive = false;
      };
    }, [db]),
  );

  const updateMe = (patch: Partial<Me>) => {
    if (!me) return;
    const next = { ...me, ...patch };
    setMe(next);
    saveMe(db, next);
  };

  const updateGym = (patch: Partial<GymPrefs>) => {
    if (!gym) return;
    const next = { ...gym, ...patch };
    next.days = [...next.days].sort();
    setGym(next);
    saveGym(db, next);
  };

  const toggleDay = (d: number) => gym && updateGym({ days: gym.days.includes(d) ? gym.days.filter((x) => x !== d) : [...gym.days, d] });

  const exportLog = async () => {
    setExporting(true);
    try {
      const rows = await allEntries(db);
      if (!rows.length) throw new Error('There is nothing logged yet.');
      await shareTextFile('snap-macros-food-log.csv', entriesCsv(rows), 'text/csv');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Could not export';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Export', msg);
    } finally {
      setExporting(false);
    }
  };

  const split = gym && goals ? cycle(gym) : null;
  const trainGoals = gym && goals ? dayGoals(goals, gym, 'train') : null;
  const restGoals = gym && goals ? dayGoals(goals, gym, 'rest') : null;
  const go = (to: Href) => () => router.push(to);

  return (
    <ScrollView contentContainerStyle={s.page}>
      {/* Appearance */}
      <Text style={s.section}>Appearance</Text>
      <View style={s.card}>
        <Text style={s.label}>Theme</Text>
        <View style={s.seg}>
          {THEME_MODES.map((t) => {
            const on = mode === t.key;
            return (
              <Pressable
                key={t.key}
                style={[s.segBtn, on && s.segOn]}
                onPress={() => !on && setThemeMode(db, t.key, path)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <Ionicons name={t.key === 'system' ? 'phone-portrait-outline' : t.key === 'light' ? 'sunny-outline' : 'moon-outline'} size={16} color={on ? colors.white : colors.mute} />
                <Text style={[s.segText, on && { color: colors.white }]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={s.divider} />
        <Text style={s.label}>Units</Text>
        <View style={s.seg}>
          {(
            [
              ['metric', 'kg · cm · ml'],
              ['imperial', 'lb · in · oz'],
            ] as const
          ).map(([k, label]) => {
            const on = me?.units === k;
            return (
              <Pressable key={k} style={[s.segBtn, on && s.segOn]} onPress={() => updateMe({ units: k })} accessibilityRole="button" accessibilityState={{ selected: on }}>
                <Text style={[s.segText, on && { color: colors.white }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Training */}
      <Text style={s.section}>Training days</Text>
      <View style={s.card}>
        <Text style={s.small}>The days you usually train. Today shows a training or rest day, and you can switch any day by tapping it there.</Text>
        <View style={s.days}>
          {DAYS.map((d, i) => {
            const on = !!gym?.days.includes(i);
            return (
              <Pressable
                key={i}
                style={[s.day, on && s.dayOn]}
                onPress={() => toggleDay(i)}
                accessibilityRole="button"
                accessibilityLabel={DAY_NAMES[i]}
                accessibilityState={{ selected: on }}
              >
                <Text style={[s.dayText, on && { color: colors.white }]}>{d}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={s.small}>
          {gym ? (gym.days.length ? `${gym.days.length} training day${gym.days.length === 1 ? '' : 's'} a week` : 'No training days picked') : ' '}
        </Text>
        <View style={s.divider} />
        <Text style={s.label}>Eat more on training days</Text>
        <Text style={s.small}>Extra carbs to fuel the workout, a little less on rest days, so your week still adds up to your plan.</Text>
        <View style={s.chips}>
          {BOOSTS.map((b) => {
            const on = gym?.boost === b.value;
            return (
              <Pressable key={b.value} style={[s.chip, on && s.chipOn]} onPress={() => updateGym({ boost: b.value })} accessibilityRole="button" accessibilityState={{ selected: on }}>
                <Text style={[s.chipText, on && { color: colors.white }]}>{b.label}</Text>
              </Pressable>
            );
          })}
        </View>
        {split && trainGoals && restGoals && (split.up || split.down) ? (
          <View style={s.split}>
            <SplitBox icon="barbell" title="Training day" kcal={trainGoals.kcal} carbs={trainGoals.carbs} tint={colors.accent} bg={colors.accentSoft} />
            <SplitBox icon="bed" title="Rest day" kcal={restGoals.kcal} carbs={restGoals.carbs} tint={colors.protein} bg={colors.proteinSoft} />
          </View>
        ) : gym && gym.boost && (gym.days.length === 0 || gym.days.length === 7) ? (
          <Text style={[s.small, { marginTop: 10 }]}>Pick some training days and some rest days to use this.</Text>
        ) : null}
      </View>

      {/* Habits */}
      <Text style={s.section}>Habits and body</Text>
      <View style={s.list}>
        <LinkRow icon="body" color={colors.fat} bg={colors.fatSoft} title="Measurements and photos" onPress={go('/body')} />
        <View style={s.rowLine} />
        <LinkRow icon="notifications" color={colors.accent} bg={colors.accentSoft} title="Reminders" onPress={go('/reminders')} />
        <View style={s.rowLine} />
        <LinkRow icon="water" color={colors.protein} bg={colors.proteinSoft} title="Water goal" onPress={go('/water')} />
        <View style={s.rowLine} />
        <LinkRow icon="ban" color={colors.over} bg={colors.overSoft} title="Foods I avoid" onPress={go('/avoid')} />
        <View style={s.rowLine} />
        <LinkRow icon="flask" color={colors.fat} bg={colors.fatSoft} title="My supplements" onPress={go('/supplements')} />
        <View style={s.rowLine} />
        <LinkRow icon="clipboard" color={colors.carbs} bg={colors.carbsSoft} title="Your plan and targets" onPress={go('/plan')} />
      </View>

      {/* Data */}
      <Text style={s.section}>Your data</Text>
      <View style={s.list}>
        <LinkRow
          icon="download"
          color={colors.sodium}
          bg={colors.proteinSoft}
          title="Export food log (CSV)"
          detail="For Excel or Sheets"
          busy={exporting}
          onPress={exportLog}
        />
        <View style={s.rowLine} />
        <LinkRow icon="cloud" color={colors.accent} bg={colors.accentSoft} title="Backup and sync" onPress={() => router.navigate('/account')} />
      </View>

      <Text style={s.version}>Snap Macros {Constants.expoConfig?.version ?? ''}</Text>
    </ScrollView>
  );
}

function SplitBox({ icon, title, kcal, carbs, tint, bg }: { icon: IconName; title: string; kcal: number; carbs: number; tint: string; bg: string }) {
  return (
    <View style={[s.splitBox, { backgroundColor: bg }]}>
      <View style={s.splitHead}>
        <Ionicons name={icon} size={15} color={tint} />
        <Text style={[s.splitTitle, { color: tint }]}>{title}</Text>
      </View>
      <Text style={s.splitKcal}>{kcal.toLocaleString()} kcal</Text>
      <Text style={s.small}>{carbs} g carbs</Text>
    </View>
  );
}

type IconName = ComponentProps<typeof Ionicons>['name'];

function LinkRow({
  icon,
  color,
  bg,
  title,
  detail,
  busy,
  onPress,
}: {
  icon: IconName;
  color: string;
  bg: string;
  title: string;
  detail?: string;
  busy?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={detail ? `${title}, ${detail}` : title}
    >
      <View style={[s.icon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={s.title}>{title}</Text>
      {detail ? <Text style={s.detail}>{detail}</Text> : null}
      {busy ? <ActivityIndicator color={colors.mute} /> : <Ionicons name="chevron-forward" size={18} color={colors.mute} />}
    </Pressable>
  );
}

const s = themed(() =>
  StyleSheet.create({
    page: { padding: 16, paddingBottom: 40, backgroundColor: colors.bg, flexGrow: 1 },
    section: { fontSize: 13, fontWeight: '800', color: colors.mute, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 8, marginBottom: 8, marginLeft: 4 },
    card: { backgroundColor: colors.card, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: colors.line, marginBottom: 14 },
    list: { backgroundColor: colors.card, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 2, borderWidth: 1, borderColor: colors.line, marginBottom: 14 },
    label: { fontSize: 15, fontWeight: '700', color: colors.ink, marginBottom: 8 },
    small: { fontSize: 12.5, color: colors.mute, lineHeight: 18 },
    divider: { height: 1, backgroundColor: colors.line, marginVertical: 14 },
    seg: { flexDirection: 'row', backgroundColor: colors.bg, borderRadius: 12, padding: 3, gap: 3 },
    segBtn: { flex: 1, flexDirection: 'row', gap: 5, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    segOn: { backgroundColor: colors.accent },
    segText: { fontSize: 13, fontWeight: '700', color: colors.mute },
    days: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 12 },
    day: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
    dayOn: { backgroundColor: colors.accent, borderColor: colors.accent },
    dayText: { fontWeight: '800', color: colors.ink },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
    chip: { paddingHorizontal: 14, height: 36, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' },
    chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
    chipText: { fontWeight: '700', color: colors.ink, fontSize: 13 },
    split: { flexDirection: 'row', gap: 10, marginTop: 14 },
    splitBox: { flex: 1, borderRadius: 14, padding: 12 },
    splitHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
    splitTitle: { fontSize: 13, fontWeight: '800' },
    splitKcal: { fontSize: 17, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
    rowLine: { height: 1, backgroundColor: colors.line },
    icon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
    title: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink },
    detail: { fontSize: 13, color: colors.mute },
    version: { textAlign: 'center', color: colors.mute, fontSize: 12, marginTop: 8 },
  }),
);
