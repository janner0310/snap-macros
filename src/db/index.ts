import type { SQLiteDatabase } from 'expo-sqlite';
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
  source: string; // 'database' | 'manual' | 'barcode' | 'photo'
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
};

/** A meal photo taken offline, waiting to be analyzed when the phone is back online. */
export type PendingPhoto = { id: string; fileUri: string; date: string; slot: string; ts: number };

const DB_VERSION = 3;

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

export async function saveProduct(db: SQLiteDatabase, p: Product) {
  await db.runAsync(
    `INSERT OR REPLACE INTO products (barcode, name, brand, kcal, protein, carbs, fat, serving, servingLabel, source, fetchedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [p.barcode, p.name, p.brand, p.kcal, p.protein, p.carbs, p.fat, p.serving, p.servingLabel, p.source, p.fetchedAt],
  );
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export async function addEntry(db: SQLiteDatabase, e: Entry) {
  await db.runAsync(
    'INSERT INTO entries (id, date, ts, slot, name, grams, kcal, protein, carbs, fat, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [e.id, e.date, e.ts, e.slot, e.name, e.grams, e.kcal, e.protein, e.carbs, e.fat, e.source],
  );
}

export async function deleteEntry(db: SQLiteDatabase, id: string) {
  await db.runAsync('DELETE FROM entries WHERE id = ?', [id]);
}

export function entriesForDate(db: SQLiteDatabase, date: string) {
  return db.getAllAsync<Entry>('SELECT * FROM entries WHERE date = ? ORDER BY ts', [date]);
}

export type DayTotal = { date: string; kcal: number; protein: number; carbs: number; fat: number; n: number };

export function dailyTotals(db: SQLiteDatabase, limit = 30) {
  return db.getAllAsync<DayTotal>(
    `SELECT date, SUM(kcal) AS kcal, SUM(protein) AS protein, SUM(carbs) AS carbs, SUM(fat) AS fat, COUNT(*) AS n
     FROM entries GROUP BY date ORDER BY date DESC LIMIT ?`,
    [limit],
  );
}

export async function recentFoods(db: SQLiteDatabase, limit = 8) {
  return db.getAllAsync<Entry>(
    `SELECT * FROM entries WHERE ts IN (SELECT MAX(ts) FROM entries GROUP BY lower(name))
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
  await db.runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES ('goals', ?)", [JSON.stringify(g)]);
}
