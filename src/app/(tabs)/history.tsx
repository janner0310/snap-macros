import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DEFAULT_GOALS, getGoals, getMe, listMeasurements, listPhotos, topFoods, totalsBetween, type DayTotal, type Goals, type TopFood } from '@/db';
import { MEASURES, measureChange, showDelta } from '@/lib/body';
import { fromYmd, r0, ymd } from '@/lib/dates';
import { periodRange, shiftPeriod, summarize, type Period } from '@/lib/stats';
import { useSyncStatus } from '@/lib/sync';
import { loadWins, type WinsInfo } from '@/lib/winsLoad';
import { colors, themed } from '@/theme';

const PERIODS: { key: Period; label: string }[] = [
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];
const MACROS = [
  { key: 'protein', label: 'Protein', get color() { return colors.protein; } },
  { key: 'carbs', label: 'Carbs', get color() { return colors.carbs; } },
  { key: 'fat', label: 'Fat', get color() { return colors.fat; } },
] as const; // colors read live, so they follow the theme
const CHART_H = 150;
let taps = 0;
/** Open Today on a given day. A fresh `at` each time makes repeat taps on the same day still jump. */
const openDay = (d: string) => router.navigate({ pathname: '/', params: { date: d, at: String(++taps) } });

export default function Progress() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const today = ymd(new Date());
  const [period, setPeriod] = useState<Period>('week');
  const [anchor, setAnchor] = useState(today);
  const [rows, setRows] = useState<DayTotal[]>([]);
  const [foods, setFoods] = useState<TopFood[]>([]);
  const [goals, setGoals] = useState<Goals>(DEFAULT_GOALS);
  const { dataVersion } = useSyncStatus(); // reload when a sync brings in changes
  const [wins, setWins] = useState<WinsInfo | null>(null);
  const [bodyLine, setBodyLine] = useState('');

  const range = useMemo(() => periodRange(period, anchor), [period, anchor]);

  useFocusEffect(
    useCallback(() => {
      Promise.all([totalsBetween(db, range.from, range.to), topFoods(db, range.from, range.to), getGoals(db)]).then(([r, f, g]) => {
        setRows(r);
        setFoods(f);
        setGoals(g);
      });
    }, [db, range, dataVersion]), // eslint-disable-line react-hooks/exhaustive-deps
  );

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      loadWins(db).then((x) => alive && setWins(x));
      Promise.all([listMeasurements(db), listPhotos(db), getMe(db)]).then(([m, ph, me]) => {
        if (!alive) return;
        // The first measurement that has changed, e.g. "Waist −3.5 cm since Dec 1".
        for (const k of MEASURES) {
          const c = measureChange(m, k.key);
          if (c && c.points.length > 1) {
            const since = fromYmd(c.firstDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            return setBodyLine(`${k.label} ${showDelta(k.key, c.delta, me.units)} since ${since}`);
          }
        }
        const n = ph.length;
        setBodyLine(m.length ? `${m.length} check-in${m.length === 1 ? '' : 's'}${n ? ` · ${n} photo${n === 1 ? '' : 's'}` : ''}` : n ? `${n} photo${n === 1 ? '' : 's'}` : '');
      });
      return () => {
        alive = false;
      };
    }, [db, dataVersion]), // eslint-disable-line react-hooks/exhaustive-deps
  );

  const sum = summarize(range, rows, goals, today);
  const atLatest = range.to >= today;
  const chartMax = Math.max(goals.kcal * 1.25, ...sum.bars.map((b) => b.value), 1);
  const goalY = (goals.kcal / chartMax) * CHART_H;

  const pick = (p: Period) => {
    setPeriod(p);
    setAnchor(today);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <View style={[s.band, { paddingTop: insets.top + 14 }]}>
          <Text style={s.title}>Progress</Text>
          <View style={s.seg}>
            {PERIODS.map((p) => (
              <Pressable key={p.key} style={[s.segBtn, period === p.key && s.segOn]} onPress={() => pick(p.key)}>
                <Text style={[s.segText, period === p.key && { color: colors.white }]}>{p.label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={s.nav}>
            <Pressable style={s.navBtn} onPress={() => setAnchor(shiftPeriod(period, anchor, -1))} accessibilityLabel={`Previous ${period}`}>
              <Ionicons name="chevron-back" size={20} color={colors.ink} />
            </Pressable>
            <Text style={s.navLabel}>{range.label}</Text>
            <Pressable
              style={[s.navBtn, atLatest && { opacity: 0.3 }]}
              disabled={atLatest}
              onPress={() => setAnchor(shiftPeriod(period, anchor, 1))}
              accessibilityLabel={`Next ${period}`}
            >
              <Ionicons name="chevron-forward" size={20} color={colors.ink} />
            </Pressable>
          </View>

          <View style={s.hero}>
            <View style={{ flex: 1 }}>
              <Text style={s.heroNum}>{r0(sum.avg.kcal).toLocaleString()}</Text>
              <Text style={s.heroLabel}>avg kcal per logged day</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.heroNum}>{r0(sum.avg.protein)} g</Text>
              <Text style={s.heroLabel}>avg protein per day</Text>
            </View>
          </View>
        </View>

        <View style={s.body}>
          {wins && (
            <Pressable style={({ pressed }) => [s.card, s.wins, pressed && { opacity: 0.85 }]} onPress={() => router.push('/wins')} accessibilityRole="button" accessibilityHint="Opens your wins">
              <Text style={s.winsTrophy}>🏆</Text>
              <View style={{ flex: 1 }}>
                <View style={s.winsHead}>
                  <Text style={s.cardTitle}>Wins</Text>
                  <Text style={s.winsCount}>
                    {wins.wins.filter((w) => w.earned).length} of {wins.wins.length}
                  </Text>
                  <View style={s.winsBadges}>
                    {wins.wins
                      .filter((w) => w.earned)
                      .sort((a, b) => (b.on ?? '').localeCompare(a.on ?? '') || b.rank - a.rank)
                      .slice(0, 4)
                      .map((w) => (
                        <Text key={w.id} style={s.winsBadge}>
                          {w.emoji}
                        </Text>
                      ))}
                  </View>
                </View>
                {wins.next && (
                  <Text style={s.winsNext} numberOfLines={2}>
                    Next: {wins.next.emoji} {wins.next.title} · {wins.next.hint}
                  </Text>
                )}
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.mute} />
            </Pressable>
          )}
          <Pressable style={({ pressed }) => [s.card, s.wins, pressed && { opacity: 0.85 }]} onPress={() => router.push('/body')} accessibilityRole="button" accessibilityHint="Opens body measurements and photos">
            <Text style={s.winsTrophy}>📏</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.cardTitle}>Body</Text>
              <Text style={s.winsNext} numberOfLines={2}>
                {bodyLine || 'Track your waist, arms and progress photos. The scale isn’t the whole story.'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.mute} />
          </Pressable>
          <View style={s.chips}>
            <Chip icon="calendar" text={`${sum.loggedDays} of ${sum.elapsedDays} days logged`} />
            <Chip icon="locate" text={`${sum.onTarget} on calorie target`} />
            <Chip icon="barbell" text={`Protein goal hit ${sum.proteinHit}×`} />
          </View>

          {sum.loggedDays === 0 ? (
            <View style={s.empty}>
              <Ionicons name="stats-chart-outline" size={40} color={colors.mute} />
              <Text style={s.emptyTitle}>Nothing logged this {period}</Text>
              <Text style={s.emptyText}>Log meals on the Today tab and your summary will build up here.</Text>
            </View>
          ) : (
            <>
              {/* Calories chart */}
              <View style={s.card}>
                <View style={s.cardHead}>
                  <Text style={s.cardTitle}>{period === 'year' ? 'Avg calories by month' : 'Calories by day'}</Text>
                  <View style={s.legend}>
                    <View style={s.goalDash} />
                    <Text style={s.legendText}>goal {goals.kcal.toLocaleString()}</Text>
                  </View>
                </View>
                <View style={{ height: CHART_H, marginTop: 10 }}>
                  <View style={[s.goalLine, { bottom: goalY }]} />
                  <View style={s.bars}>
                    {sum.bars.map((b) => {
                      const h = b.logged ? Math.max(4, (b.value / chartMax) * CHART_H) : 3;
                      const over = b.value > goals.kcal * 1.1;
                      const bg = !b.logged ? colors.line : over ? colors.over : colors.accent;
                      const tappable = b.logged && period !== 'year';
                      return (
                        <Pressable
                          key={b.key}
                          style={s.barSlot}
                          disabled={!tappable}
                          onPress={() => openDay(b.key)}
                          accessibilityLabel={b.logged ? `${b.key}: ${r0(b.value)} kcal` : undefined}
                        >
                          <View style={[s.bar, { height: h, backgroundColor: bg, opacity: b.isFuture ? 0.35 : 1 }]} />
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
                <View style={s.barLabels}>
                  {sum.bars.map((b, i) =>
                    b.label ? (
                      <Text key={b.key} style={[s.barLabel, { left: `${((i + 0.5) / sum.bars.length) * 100}%` }]} numberOfLines={1}>
                        {b.label}
                      </Text>
                    ) : null,
                  )}
                </View>
                {period !== 'year' && <Text style={s.tip}>Tap a bar to open that day.</Text>}
              </View>

              {/* Macro split */}
              <View style={s.card}>
                <Text style={s.cardTitle}>Where your calories come from</Text>
                <View style={s.split}>
                  {MACROS.map((m) => (sum.split[m.key] > 0 ? <View key={m.key} style={{ flex: sum.split[m.key], backgroundColor: m.color }} /> : null))}
                </View>
                <View style={s.splitRow}>
                  {MACROS.map((m) => (
                    <View key={m.key} style={s.splitItem}>
                      <View style={[s.swatch, { backgroundColor: m.color }]} />
                      <View>
                        <Text style={s.splitPct}>{r0(sum.split[m.key] * 100)}%</Text>
                        <Text style={s.splitLabel}>
                          {m.label} · {r0(sum.avg[m.key])} g/day
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>

              {/* Totals */}
              <View style={s.twoUp}>
                <View style={[s.card, s.half]}>
                  <Ionicons name="flame" size={20} color={colors.carbs} />
                  <Text style={s.bigNum}>{r0(sum.totalKcal).toLocaleString()}</Text>
                  <Text style={s.smallLabel}>kcal eaten this {period}</Text>
                </View>
                <View style={[s.card, s.half]}>
                  <Ionicons name="trophy" size={20} color={colors.accent} />
                  <Text style={s.bigNum}>{sum.best ? `${r0(sum.best.protein)} g` : '–'}</Text>
                  <Text style={s.smallLabel}>
                    best protein day
                    {sum.best ? ` · ${fromYmd(sum.best.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}` : ''}
                  </Text>
                </View>
              </View>

              {/* Top foods */}
              {foods.length > 0 && (
                <View style={s.card}>
                  <Text style={s.cardTitle}>Most logged foods</Text>
                  {foods.map((f, i) => (
                    <View key={f.name + i} style={[s.food, i > 0 && { borderTopWidth: 1, borderTopColor: colors.line }]}>
                      <View style={s.rank}>
                        <Text style={s.rankText}>{i + 1}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.foodName} numberOfLines={1}>
                          {f.name}
                        </Text>
                        <Text style={s.foodMeta}>
                          {f.times}× · {r0(f.protein)} g protein
                        </Text>
                      </View>
                      <Text style={s.foodKcal}>{r0(f.kcal).toLocaleString()} kcal</Text>
                    </View>
                  ))}
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function Chip({ icon, text }: { icon: ComponentProps<typeof Ionicons>['name']; text: string }) {
  return (
    <View style={s.chip}>
      <Ionicons name={icon} size={14} color={colors.accent} />
      <Text style={s.chipText}>{text}</Text>
    </View>
  );
}

const s = themed(() =>
  StyleSheet.create({
    band: { paddingHorizontal: 16, paddingBottom: 4 },
    title: { color: colors.ink, fontSize: 26, fontWeight: '800' },
    seg: { flexDirection: 'row', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 4, marginTop: 14 },
    segBtn: { flex: 1, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    segOn: { backgroundColor: colors.accent },
    segText: { color: colors.mute, fontWeight: '700', fontSize: 15 },
    nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
    navBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
    navLabel: { color: colors.ink, fontSize: 17, fontWeight: '800' },
    hero: { flexDirection: 'row', gap: 12, marginTop: 14, backgroundColor: colors.card, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: colors.line },
    heroNum: { color: colors.ink, fontSize: 30, fontWeight: '800', fontVariant: ['tabular-nums'] },
    heroLabel: { color: colors.mute, fontSize: 13 },

    body: { padding: 16 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
    chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.accentSoft, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6 },
    chipText: { color: colors.accent, fontWeight: '700', fontSize: 13 },

    card: { backgroundColor: colors.card, borderRadius: 18, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: colors.line },
    cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    wins: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    winsTrophy: { fontSize: 30 },
    winsHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    winsCount: { fontSize: 13, color: colors.mute, fontWeight: '600' },
    winsBadges: { flexDirection: 'row', gap: 2, marginLeft: 'auto' },
    winsBadge: { fontSize: 18 },
    winsNext: { fontSize: 13, color: colors.accent, fontWeight: '600', marginTop: 4 },
    cardTitle: { fontSize: 16, fontWeight: '800', color: colors.ink },
    legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    goalDash: { width: 16, borderTopWidth: 2, borderStyle: 'dashed', borderColor: colors.mute },
    legendText: { color: colors.mute, fontSize: 12 },
    goalLine: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: colors.mute, zIndex: 1 },
    bars: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
    barSlot: { flex: 1, height: '100%', justifyContent: 'flex-end' },
    bar: { width: '100%', borderRadius: 4 },
    barLabels: { height: 16, marginTop: 6 },
    barLabel: { position: 'absolute', width: 28, marginLeft: -14, textAlign: 'center', fontSize: 11, color: colors.mute },
    tip: { color: colors.mute, fontSize: 12, marginTop: 8 },

    split: { flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', marginTop: 12, backgroundColor: colors.line },
    splitRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
    splitItem: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 90, flex: 1 },
    swatch: { width: 12, height: 12, borderRadius: 3 },
    splitPct: { fontSize: 17, fontWeight: '800', color: colors.ink },
    splitLabel: { fontSize: 12, color: colors.mute },

    twoUp: { flexDirection: 'row', gap: 12 },
    half: { flex: 1 },
    bigNum: { fontSize: 24, fontWeight: '800', color: colors.ink, marginTop: 6, fontVariant: ['tabular-nums'] },
    smallLabel: { fontSize: 12, color: colors.mute, marginTop: 2 },

    food: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
    rank: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
    rankText: { color: colors.accent, fontWeight: '800' },
    foodName: { fontSize: 15, fontWeight: '600', color: colors.ink },
    foodMeta: { fontSize: 12, color: colors.mute, marginTop: 2 },
    foodKcal: { fontSize: 14, fontWeight: '700', color: colors.ink },

    empty: { alignItems: 'center', padding: 32, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.line, borderRadius: 18, gap: 6 },
    emptyTitle: { fontSize: 17, fontWeight: '800', color: colors.ink, marginTop: 6 },
    emptyText: { color: colors.mute, textAlign: 'center' },
  }),
);
