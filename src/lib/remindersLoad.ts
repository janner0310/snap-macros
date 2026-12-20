// Rebuild the reminder schedule from the reminder settings and what's logged today.
import type { SQLiteDatabase } from 'expo-sqlite';
import {
  entriesForDate,
  getLocalPref,
  getMe,
  getProfile,
  getSupplements,
  getWater,
  getWaterPrefs,
  listWeighIns,
  loggedDates,
  setLocalPref,
} from '@/db';
import { ymd } from '@/lib/dates';
import { firstName } from '@/lib/me';
import { applySchedule, getPermission, remindersSupported } from '@/lib/notify';
import { anyOn, cleanReminders, planReminders, type ReminderPrefs } from '@/lib/reminders';
import { streak } from '@/lib/stats';
import { supplementLabel } from '@/lib/supplements';

export async function getReminders(db: SQLiteDatabase): Promise<ReminderPrefs> {
  const raw = await getLocalPref(db, 'reminders');
  try {
    return cleanReminders(raw ? JSON.parse(raw) : null);
  } catch {
    return cleanReminders(null);
  }
}

export async function saveReminders(db: SQLiteDatabase, p: ReminderPrefs) {
  await setLocalPref(db, 'reminders', JSON.stringify(p));
}

/** Schedule the next 7 days of reminders (or clear them when all are off). Returns how many. */
export async function refreshReminders(db: SQLiteDatabase) {
  if (!remindersSupported) return 0;
  const prefs = await getReminders(db);
  if (!anyOn(prefs)) {
    await applySchedule([]);
    return 0;
  }
  if ((await getPermission()) !== 'granted') return 0;
  const today = ymd(new Date());
  const [entries, me, profile, supps, waterMl, weighIns, logged] = await Promise.all([
    entriesForDate(db, today),
    getMe(db),
    getProfile(db),
    getSupplements(db),
    getWater(db, today),
    listWeighIns(db),
    loggedDates(db),
  ]);
  const water = await getWaterPrefs(db, profile?.weightKg);
  const taken = new Set(entries.filter((e) => e.slot === 'supplement').map((e) => e.name));
  const list = planReminders(prefs, {
    now: Date.now(),
    name: firstName(me.name),
    units: me.units,
    streak: streak(logged, today),
    supplementNames: supps.map((x) => x.name),
    today: {
      date: today,
      meals: [...new Set(entries.filter((e) => e.slot !== 'supplement').map((e) => e.slot))],
      waterMl,
      waterGoalMl: water.goalMl,
      supplements: supps.length,
      supplementsTaken: supps.filter((x) => taken.has(supplementLabel(x))).length,
      weighedIn: weighIns.at(-1)?.date === today,
    },
  });
  await applySchedule(list);
  return list.length;
}
