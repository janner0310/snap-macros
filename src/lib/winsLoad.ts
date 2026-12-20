// Gathers everything Wins needs from the database in one go (Today, Progress and the Wins screen).
import type { SQLiteDatabase } from 'expo-sqlite';
import { getGoals, getMe, getProfile, getWinsState, listWeighIns, loggedDates, totalsBetween } from '@/db';
import { ymd } from '@/lib/dates';
import { firstName, whyPhrase } from '@/lib/me';
import { computeWins, newWins, nextWin, personalBests, proudLine, weeklyRecap, type WinData } from '@/lib/wins';

export async function loadWins(db: SQLiteDatabase) {
  const today = ymd(new Date());
  const [logged, goals, weighIns, profile, me, state] = await Promise.all([
    loggedDates(db, 5000),
    getGoals(db),
    listWeighIns(db),
    getProfile(db),
    getMe(db),
    getWinsState(db),
  ]);
  const days = await totalsBetween(db, logged.at(-1) ?? today, today);
  const data: WinData = { today, logged, days, goals, weighIns, profile, units: me.units };
  const wins = computeWins(data, state);
  return {
    data,
    wins,
    state,
    fresh: newWins(wins, state),
    next: nextWin(wins),
    bests: personalBests(data),
    recap: weeklyRecap(data),
    line: proudLine(firstName(me.name), whyPhrase(me)),
    units: me.units,
  };
}

export type WinsInfo = Awaited<ReturnType<typeof loadWins>>;
