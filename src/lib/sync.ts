// Cloud backup and sync with Supabase.
//
// The phone's SQLite database stays the source of truth, so the app works offline.
// When signed in, a sync run:
//   1. pushes rows changed on this phone (dirty = 1) to Supabase, then
//   2. pulls rows changed elsewhere since the last sync and applies the newer copy.
// Conflicts are settled per row by "last write wins" on updated_at, both here and
// in the database trigger (see supabase/schema.sql).
import type { SQLiteDatabase } from 'expo-sqlite';
import { useSyncExternalStore } from 'react';
import { getSyncState, setSyncState } from '@/db';
import { supabase } from '@/lib/supabase';
import {
  entryFromRemote,
  entryToRemote,
  isMissingExtrasError,
  isNetworkError,
  productFromRemote,
  productToRemote,
  pullFrom,
  remoteWins,
  settingFromRemote,
  settingToRemote,
  withoutExtras,
  type LocalEntry,
  type LocalProduct,
  type LocalSetting,
} from '@/lib/syncMap';

export type SyncStatus = {
  state: 'off' | 'signed_out' | 'syncing' | 'idle' | 'offline' | 'error';
  email: string | null;
  lastSync: number | null;
  message: string | null;
  /** Bumps whenever a sync changed local data, so screens know to reload. */
  dataVersion: number;
  /** The cloud tables need the updated supabase/schema.sql to back up fiber, sugar and sodium. */
  needsSchemaUpdate?: boolean;
};

let status: SyncStatus = { state: supabase ? 'signed_out' : 'off', email: null, lastSync: null, message: null, dataVersion: 0 };
const subs = new Set<() => void>();
const set = (patch: Partial<SyncStatus>) => {
  status = { ...status, ...patch };
  subs.forEach((fn) => fn());
};
export const getSyncStatus = () => status;
export function useSyncStatus() {
  return useSyncExternalStore(
    (fn) => {
      subs.add(fn);
      return () => {
        subs.delete(fn);
      };
    },
    () => status,
  );
}

const PAGE = 500;

// False once the cloud said it has no fiber/sugar/sodium columns; rows then go up without them.
let cloudHasExtras = true;

async function upsertChunks(table: string, rows: object[], onConflict: string) {
  for (let i = 0; i < rows.length; i += PAGE) {
    const chunk = rows.slice(i, i + PAGE);
    let { error } = await supabase!.from(table).upsert(cloudHasExtras ? chunk : withoutExtras(chunk), { onConflict });
    if (error && cloudHasExtras && isMissingExtrasError(error.message)) {
      cloudHasExtras = false;
      set({ needsSchemaUpdate: true });
      ({ error } = await supabase!.from(table).upsert(withoutExtras(chunk), { onConflict }));
    }
    if (error) throw new Error(error.message);
  }
}

/** Fetch every row changed since the cursor, oldest first. Returns rows and the new cursor. */
async function pullTable(db: SQLiteDatabase, table: string) {
  const cursorKey = `cursor_${table}`;
  const since = pullFrom(await getSyncState(db, cursorKey));
  const rows: any[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase!
      .from(table)
      .select('*')
      .gt('server_updated_at', since)
      .order('server_updated_at', { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  const last = rows.length ? String(rows[rows.length - 1].server_updated_at) : null;
  return { rows, saveCursor: async () => last && setSyncState(db, cursorKey, last) };
}

async function syncEntries(db: SQLiteDatabase, userId: string) {
  // Push
  const dirty = await db.getAllAsync<LocalEntry>('SELECT * FROM entries WHERE dirty = 1');
  if (dirty.length) {
    await upsertChunks('entries', dirty.map((e) => entryToRemote(e, userId)), 'user_id,id');
    await db.withTransactionAsync(async () => {
      for (const e of dirty) await db.runAsync('UPDATE entries SET dirty = 0 WHERE id = ? AND updated_at = ?', [e.id, e.updated_at]);
    });
  }
  // Pull
  const { rows, saveCursor } = await pullTable(db, 'entries');
  let changed = 0;
  await db.withTransactionAsync(async () => {
    for (const r of rows) {
      const e = entryFromRemote(r);
      if (!e) continue;
      const local = await db.getFirstAsync<{ updated_at: number }>('SELECT updated_at FROM entries WHERE id = ?', [e.id]);
      if (!remoteWins(e.updated_at, local?.updated_at)) continue;
      await db.runAsync(
        `INSERT OR REPLACE INTO entries (id, date, ts, slot, name, grams, kcal, protein, carbs, fat, source, fiber, sugar, sodium, micros, updated_at, deleted, dirty)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        [e.id, e.date, e.ts, e.slot, e.name, e.grams, e.kcal, e.protein, e.carbs, e.fat, e.source, e.fiber, e.sugar, e.sodium, e.micros, e.updated_at, e.deleted],
      );
      changed++;
    }
  });
  await saveCursor();
  return changed;
}

async function syncSettings(db: SQLiteDatabase, userId: string) {
  const dirty = await db.getAllAsync<LocalSetting>('SELECT key, value, updated_at FROM settings WHERE dirty = 1');
  if (dirty.length) {
    await upsertChunks('settings', dirty.map((x) => settingToRemote(x, userId)), 'user_id,key');
    for (const x of dirty) await db.runAsync('UPDATE settings SET dirty = 0 WHERE key = ? AND updated_at = ?', [x.key, x.updated_at]);
  }
  const { rows, saveCursor } = await pullTable(db, 'settings');
  let changed = 0;
  for (const r of rows) {
    const x = settingFromRemote(r);
    if (!x) continue;
    const local = await db.getFirstAsync<{ updated_at: number }>('SELECT updated_at FROM settings WHERE key = ?', [x.key]);
    if (!remoteWins(x.updated_at, local?.updated_at)) continue;
    await db.runAsync('INSERT OR REPLACE INTO settings (key, value, updated_at, dirty) VALUES (?, ?, ?, 0)', [x.key, x.value, x.updated_at]);
    changed++;
  }
  await saveCursor();
  return changed;
}

async function syncProducts(db: SQLiteDatabase, userId: string) {
  const dirty = await db.getAllAsync<LocalProduct>('SELECT * FROM products WHERE dirty = 1');
  if (dirty.length) {
    await upsertChunks('products', dirty.map((p) => productToRemote(p, userId)), 'user_id,barcode');
    await db.withTransactionAsync(async () => {
      for (const p of dirty) await db.runAsync('UPDATE products SET dirty = 0 WHERE barcode = ? AND updated_at = ?', [p.barcode, p.updated_at]);
    });
  }
  const { rows, saveCursor } = await pullTable(db, 'products');
  let changed = 0;
  await db.withTransactionAsync(async () => {
    for (const r of rows) {
      const p = productFromRemote(r);
      if (!p) continue;
      const local = await db.getFirstAsync<{ updated_at: number }>('SELECT updated_at FROM products WHERE barcode = ?', [p.barcode]);
      if (!remoteWins(p.updated_at, local?.updated_at)) continue;
      await db.runAsync(
        `INSERT OR REPLACE INTO products (barcode, name, brand, kcal, protein, carbs, fat, serving, servingLabel, source, fetchedAt, fiber, sugar, sodium, micros, updated_at, dirty)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        [p.barcode, p.name, p.brand, p.kcal, p.protein, p.carbs, p.fat, p.serving, p.servingLabel, p.source, p.fetchedAt, p.fiber, p.sugar, p.sodium, p.micros, p.updated_at],
      );
      changed++;
    }
  });
  await saveCursor();
  return changed;
}

/** When a different account signs in on this phone, back up everything here to it and pull its data fresh. */
async function prepareForUser(db: SQLiteDatabase, userId: string) {
  const last = await getSyncState(db, 'user_id');
  if (last === userId) return;
  await db.execAsync(`
    UPDATE entries SET dirty = 1;
    UPDATE settings SET dirty = 1;
    UPDATE products SET dirty = 1;
    DELETE FROM sync_state;
  `);
  await setSyncState(db, 'user_id', userId);
}

let running: Promise<void> | null = null;

/** Run one sync now (or join the one already running). Safe to call often. */
export function syncNow(db: SQLiteDatabase): Promise<void> {
  if (!supabase) return Promise.resolve();
  if (running) return running;
  running = (async () => {
    try {
      const { data } = await supabase.auth.getSession();
      const session = data.session;
      if (!session) {
        set({ state: 'signed_out', email: null, message: null });
        return;
      }
      set({ state: 'syncing', email: session.user.email ?? null, message: null });
      await prepareForUser(db, session.user.id);
      const changed =
        (await syncEntries(db, session.user.id)) + (await syncSettings(db, session.user.id)) + (await syncProducts(db, session.user.id));
      set({
        state: 'idle',
        lastSync: Date.now(),
        message: null,
        dataVersion: changed ? status.dataVersion + 1 : status.dataVersion,
      });
    } catch (e: any) {
      const message = String(e?.message ?? e);
      set(isNetworkError(message) ? { state: 'offline', message: null } : { state: 'error', message });
    } finally {
      running = null;
    }
  })();
  return running;
}
