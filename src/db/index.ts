import type { SQLiteDatabase } from 'expo-sqlite';
import type { Profile, WeighIn } from '@/lib/plan';
import { cleanCheckInState, type CheckInState } from '@/lib/checkin';
import { cleanAvoid, type Avoid } from '@/data/contains';
import { cleanHidden } from '@/lib/fits';
import { cleanMeals, type SavedMeal } from '@/lib/meals';
import { cleanMe, type Me } from '@/lib/me';
import { scaleMicrosJson } from '@/lib/micros';
import { cleanRecipes, type Recipe } from '@/lib/recipes';
import { cleanList, type Supplement } from '@/lib/supplements';
import { cleanMeasure, cleanPhotos, type Measurement, type ProgressPhoto } from '@/lib/body';
import { cleanGym, type DayType, type GymPrefs } from '@/lib/gym';
import { cleanWaterPrefs, type WaterPrefs } from '@/lib/water';
import { ymd } from '@/lib/dates';
import { cleanWinsState, type WinsState } from '@/lib/wins';
import type { Slot } from '@/theme';

export type Entry = {
  id: string;
  date: string; // local YYYY-MM-DD
  ts: number;
  slot: Slot;
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  source: string; // 'database' | 'manual' | 'barcode' | 'photo' | 'recipe'
  // Extra nutrients for the logged amount; null when unknown (older entries, some photo guesses).
  fiber?: number | null; // g
  sugar?: number | null; // g
  sodium?: number | null; // mg
  /** Fat types, cholesterol, minerals and vitamins as JSON (see lib/micros); null when unknown. */
  micros?: string | null;
};

export type Goals = { kcal: number; protein: number; carbs: number; fat: number };
export const DEFAULT_GOALS: Goals = { kcal: 2400, protein: 160, carbs: 260, fat: 75 };

/** A packaged product, saved locally so repeat scans work offline. Nutrition is per 100 g. */
export type Product = {
  barcode: string;
  name: string;
  brand: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  serving: number | null; // grams in one serving, if known
  servingLabel: string;
  source: 'openfoodfacts' | 'manual';
  fetchedAt: number;
  fiber?: number | null; // g per 100 g
  sugar?: number | null; // g per 100 g
  sodium?: number | null; // mg per 100 g
  micros?: string | null; // JSON, per 100 g
};

/** A meal photo taken offline, waiting to be analyzed when the phone is back online. */
export type PendingPhoto = { id: string; fileUri: string; date: string; slot: string; ts: number };

const DB_VERSION = 7;

// --- Change notifications (cloud sync listens to these to back up soon after an edit) ---
type Listener = () => void;
const listeners = new Set<Listener>();
export function onLocalChange(fn: Listener) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
const changed = () => listeners.forEach((fn) => fn());

export async function migrate(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let v = row?.user_version ?? 0;
  if (v >= DB_VERSION) return;
  if (v === 0) {
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS entries (
        id TEXT PRIMARY KEY NOT NULL,
        date TEXT NOT NULL,
        ts INTEGER NOT NULL,
        slot TEXT NOT NULL,
        name TEXT NOT NULL,
        grams REAL NOT NULL,
        kcal REAL NOT NULL,
        protein REAL NOT NULL,
        carbs REAL NOT NULL,
        fat REAL NOT NULL,
        source TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS entries_date ON entries(date);
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
    `);
    v = 1;
  }
  if (v === 1) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS products (
        barcode TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        brand TEXT NOT NULL,
        kcal REAL NOT NULL,
        protein REAL NOT NULL,
        carbs REAL NOT NULL,
        fat REAL NOT NULL,
        serving REAL,
        servingLabel TEXT NOT NULL,
        source TEXT NOT NULL,
        fetchedAt INTEGER NOT NULL
      );
    `);
    v = 2;
  }
  if (v === 2) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS pending_photos (
        id TEXT PRIMARY KEY NOT NULL,
        fileUri TEXT NOT NULL,
        date TEXT NOT NULL,
        slot TEXT NOT NULL,
        ts INTEGER NOT NULL
      );
    `);
    v = 3;
  }
  if (v === 3) {
    // Sync bookkeeping: when a row last changed, whether it still needs backing up,
    // and soft deletes so a delete on one phone reaches the others.
    await db.execAsync(`
      ALTER TABLE entries ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE entries ADD COLUMN deleted INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE entries ADD COLUMN dirty INTEGER NOT NULL DEFAULT 1;
      UPDATE entries SET updated_at = ts;
      ALTER TABLE settings ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE settings ADD COLUMN dirty INTEGER NOT NULL DEFAULT 1;
      ALTER TABLE products ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE products ADD COLUMN dirty INTEGER NOT NULL DEFAULT 1;
      UPDATE products SET updated_at = fetchedAt;
      CREATE TABLE IF NOT EXISTS sync_state (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
    `);
    v = 4;
  }
  if (v === 4) {
    // Fiber, sugar (g) and sodium (mg); NULL means unknown.
    await db.execAsync(`
      ALTER TABLE entries ADD COLUMN fiber REAL;
      ALTER TABLE entries ADD COLUMN sugar REAL;
      ALTER TABLE entries ADD COLUMN sodium REAL;
      ALTER TABLE products ADD COLUMN fiber REAL;
      ALTER TABLE products ADD COLUMN sugar REAL;
      ALTER TABLE products ADD COLUMN sodium REAL;
    `);
    v = 5;
  }
  if (v === 5) {
    // Fat types, cholesterol, minerals and vitamins, as one JSON column (NULL = unknown).
    await db.execAsync(`
      ALTER TABLE entries ADD COLUMN micros TEXT;
      ALTER TABLE products ADD COLUMN micros TEXT;
    `);
    v = 6;
  }
  if (v === 6) {
    // Preferences that belong to this phone only (reminders), never synced.
    await db.execAsync('CREATE TABLE IF NOT EXISTS local_prefs (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);');
    v = 7;
  }
  await db.execAsync(`PRAGMA user_version = ${DB_VERSION}`);
}

export function listPendingPhotos(db: SQLiteDatabase) {
  return db.getAllAsync<PendingPhoto>('SELECT * FROM pending_photos ORDER BY ts');
}

export function getPendingPhoto(db: SQLiteDatabase, id: string) {
  return db.getFirstAsync<PendingPhoto>('SELECT * FROM pending_photos WHERE id = ?', [id]);
}

export async function addPendingPhoto(db: SQLiteDatabase, p: PendingPhoto) {
  await db.runAsync('INSERT INTO pending_photos (id, fileUri, date, slot, ts) VALUES (?, ?, ?, ?, ?)', [
    p.id,
    p.fileUri,
    p.date,
    p.slot,
    p.ts,
  ]);
}

export async function removePendingPhoto(db: SQLiteDatabase, id: string) {
  await db.runAsync('DELETE FROM pending_photos WHERE id = ?', [id]);
}

export function getCachedProduct(db: SQLiteDatabase, barcode: string) {
  return db.getFirstAsync<Product>('SELECT * FROM products WHERE barcode = ?', [barcode]);
}

/** Every product scanned or typed in from a label, newest first. */
export function getProducts(db: SQLiteDatabase) {
  return db.getAllAsync<Product>('SELECT * FROM products ORDER BY fetchedAt DESC');
}

export async function saveProduct(db: SQLiteDatabase, p: Product) {
  await db.runAsync(
    `INSERT OR REPLACE INTO products (barcode, name, brand, kcal, protein, carbs, fat, serving, servingLabel, source, fetchedAt, fiber, sugar, sodium, micros, updated_at, dirty)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    [
      p.barcode,
      p.name,
      p.brand,
      p.kcal,
      p.protein,
      p.carbs,
      p.fat,
      p.serving,
      p.servingLabel,
      p.source,
      p.fetchedAt,
      p.fiber ?? null,
      p.sugar ?? null,
      p.sodium ?? null,
      p.micros ?? null,
      Date.now(),
    ],
  );
  changed();
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export async function addEntry(db: SQLiteDatabase, e: Entry) {
  await db.runAsync(
    `INSERT INTO entries (id, date, ts, slot, name, grams, kcal, protein, carbs, fat, source, fiber, sugar, sodium, micros, updated_at, deleted, dirty)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1)`,
    [
      e.id,
      e.date,
      e.ts,
      e.slot,
      e.name,
      e.grams,
      e.kcal,
      e.protein,
      e.carbs,
      e.fat,
      e.source,
      e.fiber ?? null,
      e.sugar ?? null,
      e.sodium ?? null,
      e.micros ?? null,
      Date.now(),
    ],
  );
  changed();
}

/** Soft delete: the row stays (marked deleted) so the delete can sync to other phones. */
export async function deleteEntry(db: SQLiteDatabase, id: string) {
  await db.runAsync('UPDATE entries SET deleted = 1, updated_at = ?, dirty = 1 WHERE id = ?', [Date.now(), id]);
  changed();
}

export function getEntry(db: SQLiteDatabase, id: string) {
  return db.getFirstAsync<Entry>('SELECT * FROM entries WHERE id = ? AND deleted = 0', [id]);
}

/** Change an entry's meal, or its amount (every nutrient scales with the grams). */
export async function updateEntry(db: SQLiteDatabase, e: Entry, change: { slot?: string; grams?: number }) {
  const f = change.grams != null && e.grams > 0 ? change.grams / e.grams : 1;
  const sc = (v: number) => Math.round(v * f * 10) / 10;
  const scOpt = (v: number | null | undefined, digits = 10) => (v == null ? null : Math.round(v * f * digits) / digits);
  await db.runAsync(
    `UPDATE entries SET slot = ?, grams = ?, kcal = ?, protein = ?, carbs = ?, fat = ?, fiber = ?, sugar = ?, sodium = ?, micros = ?, updated_at = ?, dirty = 1
     WHERE id = ?`,
    [
      change.slot ?? e.slot,
      change.grams != null && e.grams > 0 ? change.grams : e.grams,
      sc(e.kcal),
      sc(e.protein),
      sc(e.carbs),
      sc(e.fat),
      scOpt(e.fiber),
      scOpt(e.sugar),
      scOpt(e.sodium, 1),
      f === 1 ? (e.micros ?? null) : scaleMicrosJson(e.micros, f),
      Date.now(),
      e.id,
    ],
  );
  changed();
}

export function entriesForDate(db: SQLiteDatabase, date: string) {
  return db.getAllAsync<Entry>('SELECT * FROM entries WHERE date = ? AND deleted = 0 ORDER BY ts', [date]);
}

export type DayTotal = { date: string; kcal: number; protein: number; carbs: number; fat: number; n: number };

export function dailyTotals(db: SQLiteDatabase, limit = 30) {
  return db.getAllAsync<DayTotal>(
    `SELECT date, SUM(kcal) AS kcal, SUM(protein) AS protein, SUM(carbs) AS carbs, SUM(fat) AS fat, COUNT(*) AS n
     FROM entries WHERE deleted = 0 GROUP BY date ORDER BY date DESC LIMIT ?`,
    [limit],
  );
}

/** Recently logged foods, one per name (supplements have their own checklist). */
export async function recentFoods(db: SQLiteDatabase, limit = 8) {
  return db.getAllAsync<Entry>(
    `SELECT * FROM entries WHERE deleted = 0 AND slot != 'supplement'
       AND ts IN (SELECT MAX(ts) FROM entries WHERE deleted = 0 AND slot != 'supplement' GROUP BY lower(name))
     ORDER BY ts DESC LIMIT ?`,
    [limit],
  );
}

export async function getGoals(db: SQLiteDatabase): Promise<Goals> {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'goals'");
  if (!row) return DEFAULT_GOALS;
  try {
    return { ...DEFAULT_GOALS, ...JSON.parse(row.value) };
  } catch {
    return DEFAULT_GOALS;
  }
}

export async function saveGoals(db: SQLiteDatabase, g: Goals) {
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value, updated_at, dirty) VALUES ('goals', ?, ?, 1)", [
    JSON.stringify(g),
    Date.now(),
  ]);
  changed();
}

/** The day the targets last changed (null if they never have). */
export async function goalsChangedOn(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ updated_at: number }>("SELECT updated_at FROM settings WHERE key = 'goals'");
  return row?.updated_at ? ymd(new Date(row.updated_at)) : null;
}

/** The last answer to a calorie check-in. */
export async function getCheckInState(db: SQLiteDatabase): Promise<CheckInState | null> {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'checkin'");
  try {
    return cleanCheckInState(row?.value ? JSON.parse(row.value) : null);
  } catch {
    return null;
  }
}

export async function saveCheckInState(db: SQLiteDatabase, state: CheckInState) {
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value, updated_at, dirty) VALUES ('checkin', ?, ?, 1)", [JSON.stringify(state), Date.now()]);
  changed();
}

// --- Body profile and weigh-ins ---
// Both live in the settings table, which already syncs: the profile under 'profile',
// and one row per day under 'weight:YYYY-MM-DD'. A deleted weigh-in keeps its row
// with an empty value so the delete reaches other phones.

// --- Saved meals ---

export async function getMeals(db: SQLiteDatabase): Promise<SavedMeal[]> {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'meals'");
  if (!row?.value) return [];
  try {
    return cleanMeals(JSON.parse(row.value));
  } catch {
    return [];
  }
}

export async function saveMeals(db: SQLiteDatabase, list: SavedMeal[]) {
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value, updated_at, dirty) VALUES ('meals', ?, ?, 1)", [JSON.stringify(list), Date.now()]);
  changed();
}

// --- Recipes ---

export async function getRecipes(db: SQLiteDatabase): Promise<Recipe[]> {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'recipes'");
  if (!row?.value) return [];
  try {
    return cleanRecipes(JSON.parse(row.value));
  } catch {
    return [];
  }
}

export async function saveRecipes(db: SQLiteDatabase, list: Recipe[]) {
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value, updated_at, dirty) VALUES ('recipes', ?, ?, 1)", [JSON.stringify(list), Date.now()]);
  changed();
}

// --- Foods hidden from "What fits my macros?" ---

export async function getHiddenFits(db: SQLiteDatabase): Promise<string[]> {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'fits_hidden'");
  try {
    return cleanHidden(row?.value ? JSON.parse(row.value) : null);
  } catch {
    return [];
  }
}

export async function saveHiddenFits(db: SQLiteDatabase, names: string[]) {
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value, updated_at, dirty) VALUES ('fits_hidden', ?, ?, 1)", [JSON.stringify(names), Date.now()]);
  changed();
}

// --- Foods and allergens the person avoids ---

export async function getAvoid(db: SQLiteDatabase): Promise<Avoid[]> {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'avoid'");
  try {
    return cleanAvoid(row?.value ? JSON.parse(row.value) : null);
  } catch {
    return [];
  }
}

export async function saveAvoid(db: SQLiteDatabase, list: Avoid[]) {
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value, updated_at, dirty) VALUES ('avoid', ?, ?, 1)", [JSON.stringify(list), Date.now()]);
  changed();
}

/** Log a group of foods to one meal, keeping their order. */
export async function logItems(db: SQLiteDatabase, items: Omit<Entry, 'id' | 'date' | 'ts' | 'slot'>[], date: string, slot: Entry['slot']) {
  const ts = Date.now();
  for (const [i, it] of items.entries()) await addEntry(db, { ...it, id: newId(), date, ts: ts + i, slot });
}

// --- Supplements (list in settings; taken doses are entries in the supplement meal) ---

export async function getSupplements(db: SQLiteDatabase): Promise<Supplement[]> {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'supplements'");
  if (!row?.value) return [];
  try {
    return cleanList(JSON.parse(row.value));
  } catch {
    return [];
  }
}

export async function saveSupplements(db: SQLiteDatabase, list: Supplement[]) {
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value, updated_at, dirty) VALUES ('supplements', ?, ?, 1)", [
    JSON.stringify(list),
    Date.now(),
  ]);
  changed();
}

/** Supplement-meal entries between two dates (inclusive), for streaks and checklists. */
export function supplementEntries(db: SQLiteDatabase, from: string, to: string) {
  return db.getAllAsync<Entry>(
    "SELECT * FROM entries WHERE deleted = 0 AND slot = 'supplement' AND date BETWEEN ? AND ? ORDER BY ts",
    [from, to],
  );
}

export async function getProfile(db: SQLiteDatabase): Promise<Profile | null> {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'profile'");
  if (!row?.value) return null;
  try {
    return JSON.parse(row.value) as Profile;
  } catch {
    return null;
  }
}

export async function saveProfile(db: SQLiteDatabase, p: Profile) {
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value, updated_at, dirty) VALUES ('profile', ?, ?, 1)", [
    JSON.stringify(p),
    Date.now(),
  ]);
  changed();
}

// --- About me and first-open setup ---

export async function getMe(db: SQLiteDatabase): Promise<Me> {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'me'");
  try {
    return cleanMe(row?.value ? JSON.parse(row.value) : null);
  } catch {
    return cleanMe(null);
  }
}

export async function saveMe(db: SQLiteDatabase, me: Me) {
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value, updated_at, dirty) VALUES ('me', ?, ?, 1)", [JSON.stringify(me), Date.now()]);
  changed();
}

/** Welcome flow state: null (never opened), 'seen' (opened, not finished) or 'done'. */
export type WelcomeState = 'seen' | 'done' | null;

export async function getWelcome(db: SQLiteDatabase): Promise<WelcomeState> {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'welcome'");
  return row?.value === 'done' ? 'done' : row?.value === 'seen' ? 'seen' : null;
}

export async function setWelcome(db: SQLiteDatabase, v: Exclude<WelcomeState, null>) {
  // Never step back from done to seen.
  if (v === 'seen' && (await getWelcome(db)) === 'done') return;
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value, updated_at, dirty) VALUES ('welcome', ?, ?, 1)", [v, Date.now()]);
  changed();
}

// --- Water ---
// One synced settings row per day under 'water:YYYY-MM-DD' (ml), and the goal under 'water'.

export async function getWater(db: SQLiteDatabase, date: string) {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [`water:${date}`]);
  const ml = parseFloat(row?.value ?? '');
  return Number.isFinite(ml) && ml > 0 ? ml : 0;
}

export async function setWater(db: SQLiteDatabase, date: string, ml: number) {
  await db.runAsync('INSERT OR REPLACE INTO settings (key, value, updated_at, dirty) VALUES (?, ?, ?, 1)', [`water:${date}`, String(Math.max(0, Math.round(ml))), Date.now()]);
  changed();
}

/** Water per day, oldest first (days with none are left out). */
export async function listWater(db: SQLiteDatabase): Promise<{ date: string; ml: number }[]> {
  const rows = await db.getAllAsync<{ key: string; value: string }>("SELECT key, value FROM settings WHERE key LIKE 'water:%' ORDER BY key");
  return rows.map((r) => ({ date: r.key.slice(6), ml: parseFloat(r.value) })).filter((r) => Number.isFinite(r.ml) && r.ml > 0);
}

export async function getWaterPrefs(db: SQLiteDatabase, weightKg?: number | null): Promise<WaterPrefs> {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'water'");
  try {
    return cleanWaterPrefs(row?.value ? JSON.parse(row.value) : null, weightKg);
  } catch {
    return cleanWaterPrefs(null, weightKg);
  }
}

export async function saveWaterPrefs(db: SQLiteDatabase, p: WaterPrefs) {
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value, updated_at, dirty) VALUES ('water', ?, ?, 1)", [JSON.stringify(p), Date.now()]);
  changed();
}

// --- Gym: training weekdays and the training-day boost ('gym'), and days switched by hand ('daytype:YYYY-MM-DD') ---

export async function getGym(db: SQLiteDatabase, gymDaysCount?: number): Promise<GymPrefs> {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'gym'");
  try {
    return cleanGym(row?.value ? JSON.parse(row.value) : null, gymDaysCount);
  } catch {
    return cleanGym(null, gymDaysCount);
  }
}

export async function saveGym(db: SQLiteDatabase, g: GymPrefs) {
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value, updated_at, dirty) VALUES ('gym', ?, ?, 1)", [JSON.stringify(g), Date.now()]);
  changed();
}

/** Days switched to training or rest by hand. */
export async function listDayTypes(db: SQLiteDatabase): Promise<Record<string, DayType>> {
  const rows = await db.getAllAsync<{ key: string; value: string }>("SELECT key, value FROM settings WHERE key LIKE 'daytype:%'");
  const out: Record<string, DayType> = {};
  for (const r of rows) if (r.value === 'train' || r.value === 'rest') out[r.key.slice(8)] = r.value;
  return out;
}

/** Switch a day to training or rest; null goes back to the weekly schedule. */
export async function setDayType(db: SQLiteDatabase, date: string, t: DayType | null) {
  await db.runAsync('INSERT OR REPLACE INTO settings (key, value, updated_at, dirty) VALUES (?, ?, ?, 1)', [`daytype:${date}`, t ?? '', Date.now()]);
  changed();
}

// --- Body measurements: one synced row per day under 'measure:YYYY-MM-DD' (JSON, cm and %) ---

export async function listMeasurements(db: SQLiteDatabase): Promise<Measurement[]> {
  const rows = await db.getAllAsync<{ key: string; value: string }>("SELECT key, value FROM settings WHERE key LIKE 'measure:%' AND value != '' ORDER BY key");
  const out: Measurement[] = [];
  for (const r of rows) {
    try {
      const m = cleanMeasure(JSON.parse(r.value), r.key.slice(8));
      if (m) out.push(m);
    } catch {
      // skip a broken row
    }
  }
  return out;
}

export async function saveMeasurement(db: SQLiteDatabase, m: Measurement) {
  const { date, ...values } = m;
  await db.runAsync('INSERT OR REPLACE INTO settings (key, value, updated_at, dirty) VALUES (?, ?, ?, 1)', [`measure:${date}`, JSON.stringify(values), Date.now()]);
  changed();
}

export async function deleteMeasurement(db: SQLiteDatabase, date: string) {
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value, updated_at, dirty) VALUES (?, '', ?, 1)", [`measure:${date}`, Date.now()]);
  changed();
}

/** Every logged food, oldest first, for exporting. */
export function allEntries(db: SQLiteDatabase) {
  return db.getAllAsync<Entry>('SELECT * FROM entries WHERE deleted = 0 ORDER BY date, ts');
}

// --- Phone-only preferences (reminders, theme, progress photos) ---
export async function getLocalPref(db: SQLiteDatabase, key: string) {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM local_prefs WHERE key = ?', [key]);
  return row?.value ?? null;
}

export async function setLocalPref(db: SQLiteDatabase, key: string, value: string) {
  await db.runAsync('INSERT OR REPLACE INTO local_prefs (key, value) VALUES (?, ?)', [key, value]);
}

/** Progress photos stay on this phone (never backed up), oldest first. */
export async function listPhotos(db: SQLiteDatabase): Promise<ProgressPhoto[]> {
  try {
    return cleanPhotos(JSON.parse((await getLocalPref(db, 'photos')) ?? '[]'));
  } catch {
    return [];
  }
}

export async function savePhotos(db: SQLiteDatabase, list: ProgressPhoto[]) {
  await setLocalPref(db, 'photos', JSON.stringify(list));
}

/** Wins already celebrated (and the last weekly recap seen). */
export async function getWinsState(db: SQLiteDatabase): Promise<WinsState | null> {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'wins'");
  if (!row?.value) return null;
  try {
    return cleanWinsState(JSON.parse(row.value));
  } catch {
    return null;
  }
}

export async function saveWinsState(db: SQLiteDatabase, state: WinsState) {
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value, updated_at, dirty) VALUES ('wins', ?, ?, 1)", [JSON.stringify(state), Date.now()]);
  changed();
}

/** All weigh-ins, oldest first. */
export async function listWeighIns(db: SQLiteDatabase): Promise<WeighIn[]> {
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    "SELECT key, value FROM settings WHERE key LIKE 'weight:%' AND value != '' ORDER BY key",
  );
  const out: WeighIn[] = [];
  for (const r of rows) {
    const kg = parseFloat(r.value);
    if (Number.isFinite(kg) && kg > 0) out.push({ date: r.key.slice(7), kg });
  }
  return out;
}

/** One weigh-in per day: saving again on the same day replaces it. */
export async function saveWeighIn(db: SQLiteDatabase, date: string, kg: number) {
  await db.runAsync('INSERT OR REPLACE INTO settings (key, value, updated_at, dirty) VALUES (?, ?, ?, 1)', [
    `weight:${date}`,
    String(Math.round(kg * 100) / 100),
    Date.now(),
  ]);
  changed();
}

export async function deleteWeighIn(db: SQLiteDatabase, date: string) {
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value, updated_at, dirty) VALUES (?, '', ?, 1)", [`weight:${date}`, Date.now()]);
  changed();
}

// --- Sync state (cursors, last account) - stays on this phone, never synced ---
export async function getSyncState(db: SQLiteDatabase, key: string) {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [key]);
  return row?.value ?? null;
}

export async function setSyncState(db: SQLiteDatabase, key: string, value: string) {
  await db.runAsync('INSERT OR REPLACE INTO sync_state (key, value) VALUES (?, ?)', [key, value]);
}

export async function clearSyncState(db: SQLiteDatabase) {
  await db.runAsync('DELETE FROM sync_state');
}

// --- Summaries for the Progress screen and Today header ---

/** Per-day totals between two dates (inclusive), oldest first. Supplement calories count,
 *  but a day with only supplements isn't a logged day. */
export function totalsBetween(db: SQLiteDatabase, from: string, to: string) {
  return db.getAllAsync<DayTotal>(
    `SELECT date, SUM(kcal) AS kcal, SUM(protein) AS protein, SUM(carbs) AS carbs, SUM(fat) AS fat, SUM(slot != 'supplement') AS n
     FROM entries WHERE deleted = 0 AND date BETWEEN ? AND ? GROUP BY date HAVING n > 0 ORDER BY date`,
    [from, to],
  );
}

export type TopFood = { name: string; times: number; kcal: number; protein: number };

/** Most often logged foods between two dates. */
export function topFoods(db: SQLiteDatabase, from: string, to: string, limit = 5) {
  return db.getAllAsync<TopFood>(
    `SELECT MIN(name) AS name, COUNT(*) AS times, SUM(kcal) AS kcal, SUM(protein) AS protein
     FROM entries WHERE deleted = 0 AND slot != 'supplement' AND date BETWEEN ? AND ?
     GROUP BY lower(name) ORDER BY times DESC, kcal DESC LIMIT ?`,
    [from, to, limit],
  );
}

/** Dates with at least one entry, newest first (for streaks and the week strip). */
/** Days with food logged (a supplement alone doesn't count), newest first. */
export async function loggedDates(db: SQLiteDatabase, limit = 400) {
  const rows = await db.getAllAsync<{ date: string }>(
    "SELECT DISTINCT date FROM entries WHERE deleted = 0 AND slot != 'supplement' ORDER BY date DESC LIMIT ?",
    [limit],
  );
  return rows.map((r) => r.date);
}
