// Loads what the calorie check-in needs, and saves the answer (Today and the Goals tab).
import type { SQLiteDatabase } from 'expo-sqlite';
import { getCheckInState, getGoals, getProfile, goalsChangedOn, listWeighIns, saveCheckInState, saveGoals, saveProfile, totalsBetween } from '@/db';
import { checkIn, WINDOW_DAYS, type CheckIn } from '@/lib/checkin';
import { addDays, ymd } from '@/lib/dates';

export async function loadCheckIn(db: SQLiteDatabase): Promise<CheckIn> {
  const today = ymd(new Date());
  const [profile, goals, weights, days, state, changedOn] = await Promise.all([
    getProfile(db),
    getGoals(db),
    listWeighIns(db),
    totalsBetween(db, addDays(today, -WINDOW_DAYS), today),
    getCheckInState(db),
    goalsChangedOn(db),
  ]);
  return checkIn({ today, profile, goals, weights, days, state, goalsChangedOn: changedOn });
}

/** Use the suggested target. The plan remembers what was learned, so later updates keep it. */
export async function acceptCheckIn(db: SQLiteDatabase, c: Extract<CheckIn, { status: 'adjust' }>) {
  await saveProfile(db, c.profile);
  await saveGoals(db, c.goals);
  await saveCheckInState(db, { date: ymd(new Date()), answer: 'accepted' });
}

export const skipCheckIn = (db: SQLiteDatabase) => saveCheckInState(db, { date: ymd(new Date()), answer: 'skipped' });
