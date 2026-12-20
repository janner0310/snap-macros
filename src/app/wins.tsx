// Every win: earned badges with their day, the next ones with progress, and personal bests.
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { fromYmd, r0 } from '@/lib/dates';
import { useSyncStatus } from '@/lib/sync';
import { showWeight } from '@/lib/units';
import type { Win, WinGroup } from '@/lib/wins';
import { loadWins, type WinsInfo } from '@/lib/winsLoad';
import { colors, themed } from '@/theme';

const GROUPS: { key: WinGroup; label: string }[] = [
  { key: 'logging', label: 'Logging' },
  { key: 'body', label: 'Body' },
  { key: 'habits', label: 'Habits' },
];

const shortDate = (d: string) => fromYmd(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

export default function Wins() {
  const db = useSQLiteContext();
  const [info, setInfo] = useState<WinsInfo | null>(null);
  const { dataVersion } = useSyncStatus();

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      loadWins(db).then((x) => alive && setInfo(x));
      return () => {
        alive = false;
      };
    }, [db, dataVersion]), // eslint-disable-line react-hooks/exhaustive-deps
  );

  if (!info) return <ActivityIndicator style={{ marginTop: 40 }} color={colors.accent} />;

  const earned = info.wins.filter((w) => w.earned).length;
  const b = info.bests;
  const change = b.change;

  return (
    <ScrollView contentContainerStyle={s.page}>
      <View style={s.hero}>
        <Text style={s.heroEmoji}>🏆</Text>
        <Text style={s.heroNum}>
          {earned} <Text style={s.heroOf}>of {info.wins.length} wins</Text>
        </Text>
        <Text style={s.heroLine}>{earned > 0 ? info.line : 'Your first win is one logged meal away.'}</Text>
        {info.next && (
          <Text style={s.next}>
            Next up: {info.next.emoji} {info.next.title} · {info.next.hint}
          </Text>
        )}
      </View>

      <Text style={s.section}>Personal bests</Text>
      <View style={s.bests}>
        <Best emoji="🔥" value={b.longestStreak ? `${b.longestStreak} ${b.longestStreak === 1 ? 'day' : 'days'}` : '–'} label="Longest streak" />
        <Best emoji="📅" value={String(b.loggedDays)} label="Days logged" />
        <Best emoji="💪" value={b.bestProtein ? `${r0(b.bestProtein.g)} g` : '–'} label={b.bestProtein ? `Most protein · ${shortDate(b.bestProtein.date)}` : 'Most protein in a day'} />
        <Best emoji="🎯" value={b.bestTargetWeek ? `${b.bestTargetWeek}/7` : '–'} label="Best on-target week" />
        {change && Math.abs(change.kg) >= 0.05 && (
          <Best
            emoji="⚖️"
            value={`${change.kg > 0 ? '+' : '−'}${showWeight(Math.abs(change.kg), info.units)}`}
            label={`Since ${shortDate(change.since)}`}
            wide
          />
        )}
      </View>

      {GROUPS.map((g) => {
        const list = info.wins.filter((w) => w.group === g.key);
        if (!list.length) return null;
        return (
          <View key={g.key}>
            <Text style={s.section}>
              {g.label} <Text style={s.count}>{list.filter((w) => w.earned).length}/{list.length}</Text>
            </Text>
            <View style={s.grid}>
              {list.map((w) => (
                <Tile key={w.id} w={w} />
              ))}
            </View>
          </View>
        );
      })}
      {!info.wins.some((w) => w.group === 'body' && w.id.startsWith('body_')) && (
        <Text style={s.note}>Set a goal to lose or gain weight in your plan to unlock body milestones like Halfway there.</Text>
      )}
    </ScrollView>
  );
}

function Tile({ w }: { w: Win }) {
  return (
    <View
      style={[s.tile, w.earned ? s.tileOn : null]}
      accessibilityLabel={`${w.title}. ${w.earned ? `Earned${w.on ? ` ${shortDate(w.on)}` : ''}` : `Not yet. ${w.hint}`}`}
    >
      <Text style={[s.tileEmoji, !w.earned && s.locked]}>{w.emoji}</Text>
      <Text style={[s.tileTitle, !w.earned && { color: colors.mute }]} numberOfLines={2}>
        {w.title}
      </Text>
      {w.earned ? (
        <Text style={s.tileOnText}>{w.on ? shortDate(w.on) : 'Earned'}</Text>
      ) : (
        <>
          <View style={s.track}>
            <View style={[s.fill, { width: `${Math.min(100, (w.have / w.need) * 100)}%` }]} />
          </View>
          <Text style={s.tileHint} numberOfLines={2}>
            {w.hint}
          </Text>
        </>
      )}
    </View>
  );
}

function Best({ emoji, value, label, wide }: { emoji: string; value: string; label: string; wide?: boolean }) {
  return (
    <View style={[s.best, wide && { width: '100%' }]}>
      <Text style={s.bestEmoji}>{emoji}</Text>
      <View style={{ flex: 1 }}>
        <Text style={s.bestVal}>{value}</Text>
        <Text style={s.bestLabel} numberOfLines={2}>
          {label}
        </Text>
      </View>
    </View>
  );
}

const s = themed(() =>
  StyleSheet.create({
    page: { padding: 16, paddingBottom: 40, backgroundColor: colors.bg, flexGrow: 1 },
    hero: { backgroundColor: colors.card, borderRadius: 20, borderWidth: 1, borderColor: colors.line, padding: 18, alignItems: 'center' },
    heroEmoji: { fontSize: 44 },
    heroNum: { fontSize: 30, fontWeight: '800', color: colors.ink, marginTop: 4, fontVariant: ['tabular-nums'] },
    heroOf: { fontSize: 16, fontWeight: '600', color: colors.mute },
    heroLine: { fontSize: 14, color: colors.ink, marginTop: 6, textAlign: 'center', lineHeight: 20 },
    next: { fontSize: 13, color: colors.accent, fontWeight: '700', marginTop: 10, textAlign: 'center', backgroundColor: colors.accentSoft, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, overflow: 'hidden' },
    section: { fontSize: 16, fontWeight: '800', color: colors.ink, marginTop: 20, marginBottom: 10 },
    count: { fontSize: 13, fontWeight: '600', color: colors.mute },
    bests: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    best: { width: '48.5%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.line, padding: 12 },
    bestEmoji: { fontSize: 22 },
    bestVal: { fontSize: 17, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
    bestLabel: { fontSize: 12, color: colors.mute, marginTop: 1 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    tile: { width: '31.5%', flexGrow: 1, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.line, padding: 10, alignItems: 'center', minHeight: 128 },
    tileOn: { backgroundColor: colors.accentSoft, borderColor: colors.accentSoft },
    tileEmoji: { fontSize: 30, marginTop: 2 },
    locked: { opacity: 0.3 },
    tileTitle: { fontSize: 12.5, fontWeight: '700', color: colors.ink, textAlign: 'center', marginTop: 6, minHeight: 32 },
    tileOnText: { fontSize: 11, color: colors.accent, fontWeight: '700', marginTop: 4 },
    track: { alignSelf: 'stretch', height: 4, borderRadius: 2, backgroundColor: colors.line, marginTop: 6, overflow: 'hidden' },
    fill: { height: 4, borderRadius: 2, backgroundColor: colors.accent },
    tileHint: { fontSize: 10.5, color: colors.mute, marginTop: 4, textAlign: 'center' },
    note: { fontSize: 13, color: colors.mute, marginTop: 14, lineHeight: 19 },
  }),
);
