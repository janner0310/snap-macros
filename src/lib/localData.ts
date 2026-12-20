// The log kept on this phone: whether there is one, what hasn't backed up yet, and
// removing it (for a shared phone, when someone signs out or a new account starts fresh).
import type { SQLiteDatabase } from 'expo-sqlite';
import { listPhotos } from '@/db';
import { deletePhoto } from '@/lib/photos';
import { removeProgressPhoto } from '@/lib/progressPhotos';

/** True when this phone holds any food, weight, goal or other personal data. */
export async function hasLocalData(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ n: number }>(
    `SELECT (SELECT COUNT(*) FROM entries WHERE deleted = 0) + (SELECT COUNT(*) FROM settings WHERE value != '') AS n`,
  );
  return (row?.n ?? 0) > 0;
}

/** Changes on this phone that haven't reached the cloud yet. */
export async function unsyncedCount(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ n: number }>(
    `SELECT (SELECT COUNT(*) FROM entries WHERE dirty = 1) + (SELECT COUNT(*) FROM settings WHERE dirty = 1) + (SELECT COUNT(*) FROM products WHERE dirty = 1) AS n`,
  );
  return row?.n ?? 0;
}

/**
 * Remove the personal log from this phone: food, weigh-ins, goals, plan, saved meals,
 * supplements, water, body measurements, scanned products, photos waiting for analysis
 * and progress photos. The phone's own settings (theme, reminder times) stay.
 */
export async function wipeLocalData(db: SQLiteDatabase) {
  const [pending, progress] = await Promise.all([
    db.getAllAsync<{ fileUri: string }>('SELECT fileUri FROM pending_photos'),
    listPhotos(db),
  ]);
  for (const p of pending) deletePhoto(p.fileUri);
  for (const p of progress) removeProgressPhoto(p.uri);
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      DELETE FROM entries;
      DELETE FROM settings;
      DELETE FROM products;
      DELETE FROM pending_photos;
      DELETE FROM sync_state;
      DELETE FROM local_prefs WHERE key = 'photos';
    `);
  });
}
