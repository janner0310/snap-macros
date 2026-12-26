// Reminder settings: meals, water, supplements and weigh-ins, each with its own time.
// Saved on this phone only, since notifications belong to the device.
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { getSupplements } from '@/db';
import { askPermission, getPermission, remindersSupported, type Permission } from '@/lib/notify';
import { MAX_WATER_TIMES, shiftTime, showTime, sortTimes, type ReminderKind, type ReminderPrefs, type Time } from '@/lib/reminders';
import { getReminders, refreshReminders, saveReminders } from '@/lib/remindersLoad';
import { colors, themed } from '@/theme';

const DAYS = Array.from({ length: 7 }, (_, i) => new Date(2023, 0, 1 + i).toLocaleDateString(undefined, { weekday: 'narrow' })); // Jan 1 2023 was a Sunday

export default function Reminders() {
  const db = useSQLiteContext();
  const [prefs, setPrefs] = useState<ReminderPrefs | null>(null);
  const [perm, setPerm] = useState<Permission>('undetermined');
  const [hasSupps, setHasSupps] = useState(true);
  const [blocked, setBlocked] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    Promise.all([getReminders(db), getPermission(), getSupplements(db)]).then(([r, p, sp]) => {
      if (!alive) return;
      setPrefs(r);
      setPerm(p);
      setHasSupps(sp.length > 0);
    });
    return () => {
      alive = false;
      clearTimeout(timer.current);
    };
  }, [db]);

  if (!prefs) return <ActivityIndicator style={{ marginTop: 40 }} color={colors.accent} />;

  /** Save right away; reschedule once the changes settle. */
  const update = (next: ReminderPrefs) => {
    setPrefs(next);
    saveReminders(db, next).then(() => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        refreshReminders(db).catch(() => {});
      }, 700);
    });
  };

  const toggle = async (kind: ReminderKind, value: boolean) => {
    if (value && perm !== 'granted') {
      const p = await askPermission();
      setPerm(p);
      if (p !== 'granted') {
        setBlocked(true);
        return;
      }
    }
    setBlocked(false);
    update({ ...prefs, on: { ...prefs.on, [kind]: value } });
  };

  const setTime = (kind: 'breakfast' | 'lunch' | 'dinner' | 'supplements' | 'weighIn', t: Time) => update({ ...prefs, [kind]: t });
  const setWater = (list: Time[]) => update({ ...prefs, water: sortTimes(list) });

  const off = !remindersSupported;

  return (
    <ScrollView contentContainerStyle={s.page}>
      <View style={s.intro}>
        <Text style={s.introEmoji}>🔔</Text>
        <Text style={s.introText}>
          Gentle nudges at the times you choose. If you&apos;ve already logged that meal, hit your water goal or ticked off your supplements, we skip
          that day&apos;s reminder.
        </Text>
      </View>

      {off && (
        <View style={s.warn}>
          <Ionicons name="phone-portrait-outline" size={18} color={colors.ink} />
          <Text style={s.warnText}>Reminders aren&apos;t in the web version. They need the Snap Macros app installed on your phone.</Text>
        </View>
      )}
      {!off && (blocked || perm === 'denied') && (
        <View style={s.warn}>
          <Ionicons name="notifications-off-outline" size={18} color={colors.ink} />
          <View style={{ flex: 1 }}>
            <Text style={s.warnText}>Notifications are turned off for Snap Macros. Allow them in your phone&apos;s settings, then come back here.</Text>
            <Pressable onPress={() => Linking.openSettings()} hitSlop={8}>
              <Text style={s.warnLink}>Open settings</Text>
            </Pressable>
          </View>
        </View>
      )}

      <Text style={s.section}>Meals</Text>
      <View style={[s.card, off && s.dim]}>
        {(['breakfast', 'lunch', 'dinner'] as const).map((k, i) => (
          <View key={k}>
            {i > 0 && <View style={s.divider} />}
            <Row label={k[0].toUpperCase() + k.slice(1)} on={prefs.on[k]} disabled={off} onToggle={(v) => toggle(k, v)}>
              <Stepper t={prefs[k]} onChange={(t) => setTime(k, t)} disabled={off || !prefs.on[k]} />
            </Row>
          </View>
        ))}
      </View>

      <Text style={s.section}>Water</Text>
      <View style={[s.card, off && s.dim]}>
        <Row label="Drink water" on={prefs.on.water} disabled={off} onToggle={(v) => toggle('water', v)} />
        {prefs.on.water &&
          prefs.water.map((t, i) => (
            <View key={i} style={s.timeRow}>
              <Text style={s.timeLabel}>Reminder {i + 1}</Text>
              <Stepper t={t} onChange={(x) => setWater(prefs.water.map((y, j) => (j === i ? x : y)))} disabled={off} />
              <Pressable
                style={[s.remove, prefs.water.length <= 1 && { opacity: 0.3 }]}
                disabled={prefs.water.length <= 1}
                onPress={() => setWater(prefs.water.filter((_, j) => j !== i))}
                accessibilityLabel={`Remove water reminder ${i + 1}`}
              >
                <Ionicons name="close" size={18} color={colors.mute} />
              </Pressable>
            </View>
          ))}
        {prefs.on.water && prefs.water.length < MAX_WATER_TIMES && (
          <Pressable
            style={s.addTime}
            onPress={() => setWater([...prefs.water, shiftTime(prefs.water.at(-1) ?? { h: 12, m: 0 }, 120)])}
            accessibilityRole="button"
          >
            <Ionicons name="add" size={18} color={colors.accent} />
            <Text style={s.addTimeText}>Add a time</Text>
          </Pressable>
        )}
      </View>

      <Text style={s.section}>Supplements</Text>
      <View style={[s.card, off && s.dim]}>
        <Row label="Take supplements" on={prefs.on.supplements} disabled={off || !hasSupps} onToggle={(v) => toggle('supplements', v)}>
          <Stepper t={prefs.supplements} onChange={(t) => setTime('supplements', t)} disabled={off || !prefs.on.supplements} />
        </Row>
        {!hasSupps && (
          <Pressable onPress={() => router.push('/supplements')} hitSlop={6}>
            <Text style={s.hint}>
              Add your supplements first. <Text style={{ color: colors.accent, fontWeight: '700' }}>Set up</Text>
            </Text>
          </Pressable>
        )}
      </View>

      <Text style={s.section}>Weigh-in</Text>
      <View style={[s.card, off && s.dim]}>
        <Row label="Weekly weigh-in" on={prefs.on.weighIn} disabled={off} onToggle={(v) => toggle('weighIn', v)}>
          <Stepper t={prefs.weighIn} onChange={(t) => setTime('weighIn', t)} disabled={off || !prefs.on.weighIn} />
        </Row>
        {prefs.on.weighIn && (
          <View style={s.days}>
            {DAYS.map((d, i) => {
              const sel = prefs.weighInDay === i;
              return (
                <Pressable
                  key={i}
                  style={[s.day, sel && s.daySel]}
                  onPress={() => update({ ...prefs, weighInDay: i })}
                  accessibilityState={{ selected: sel }}
                  accessibilityLabel={new Date(2023, 0, 1 + i).toLocaleDateString(undefined, { weekday: 'long' })}
                >
                  <Text style={[s.dayText, sel && { color: colors.white }]}>{d}</Text>
                </Pressable>
              );
            })}
          </View>
        )}
        <Text style={s.hint}>Same day, same time, before breakfast gives the fairest trend.</Text>
      </View>
    </ScrollView>
  );
}

function Row({ label, on, disabled, onToggle, children }: { label: string; on: boolean; disabled?: boolean; onToggle: (v: boolean) => void; children?: React.ReactNode }) {
  return (
    <View style={s.row}>
      <Switch
        value={on}
        disabled={disabled}
        onValueChange={onToggle}
        trackColor={{ true: colors.accent, false: colors.line }}
        thumbColor={colors.white}
        accessibilityLabel={label}
      />
      <Text style={[s.rowLabel, !on && { color: colors.mute }]}>{label}</Text>
      {children}
    </View>
  );
}

function Stepper({ t, onChange, disabled }: { t: Time; onChange: (t: Time) => void; disabled?: boolean }) {
  return (
    <View style={[s.stepper, disabled && { opacity: 0.4 }]}>
      <Pressable style={s.stepBtn} disabled={disabled} onPress={() => onChange(shiftTime(t, -15))} hitSlop={4} accessibilityLabel="15 minutes earlier">
        <Ionicons name="chevron-back" size={16} color={colors.ink} />
      </Pressable>
      <Text style={s.time}>{showTime(t)}</Text>
      <Pressable style={s.stepBtn} disabled={disabled} onPress={() => onChange(shiftTime(t, 15))} hitSlop={4} accessibilityLabel="15 minutes later">
        <Ionicons name="chevron-forward" size={16} color={colors.ink} />
      </Pressable>
    </View>
  );
}

const s = themed(() =>
  StyleSheet.create({
    page: { padding: 16, paddingBottom: 40, backgroundColor: colors.bg, flexGrow: 1 },
    intro: { flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: colors.accentSoft, borderRadius: 16, padding: 12, marginBottom: 12 },
    introEmoji: { fontSize: 26 },
    introText: { flex: 1, color: colors.ink, fontSize: 13.5, lineHeight: 19 },
    warn: { flexDirection: 'row', gap: 10, backgroundColor: colors.note, borderRadius: 14, padding: 12, marginBottom: 12, alignItems: 'flex-start' },
    warnText: { flex: 1, color: colors.ink, fontSize: 13.5, lineHeight: 19 },
    warnLink: { color: colors.accent, fontWeight: '700', marginTop: 6 },
    section: { fontSize: 16, fontWeight: '800', color: colors.ink, marginTop: 8, marginBottom: 8 },
    card: { backgroundColor: colors.card, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 4, borderWidth: 1, borderColor: colors.line, marginBottom: 12 },
    dim: { opacity: 0.6 },
    divider: { height: 1, backgroundColor: colors.line },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
    rowLabel: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink },
    stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bg, borderRadius: 10 },
    stepBtn: { width: 30, height: 34, alignItems: 'center', justifyContent: 'center' },
    time: { minWidth: 70, textAlign: 'center', fontSize: 14, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
    timeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, paddingLeft: 4 },
    timeLabel: { flex: 1, fontSize: 14, color: colors.mute },
    remove: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
    addTime: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 10, paddingLeft: 4 },
    addTimeText: { color: colors.accent, fontWeight: '700' },
    hint: { fontSize: 12.5, color: colors.mute, paddingBottom: 10, lineHeight: 18 },
    days: { flexDirection: 'row', gap: 6, paddingBottom: 10 },
    day: { flex: 1, height: 36, borderRadius: 10, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
    daySel: { backgroundColor: colors.accent },
    dayText: { fontWeight: '700', color: colors.ink },
  }),
);
