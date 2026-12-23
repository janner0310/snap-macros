// Pure helpers for cloud sync: map rows between the phone's SQLite tables and the
// Supabase tables, and decide which copy wins. No I/O here, so it's easy to test.
import { microsJson, readMicros } from '@/lib/micros';

export type LocalEntry = {
  id: string;
  date: string;
  ts: number;
  slot: string;
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  source: string;
  updated_at: number;
  deleted: number;
  fiber: number | null;
  sugar: number | null;
  sodium: number | null;
  micros: string | null;
};

export type LocalSetting = { key: string; value: string; updated_at: number };

export type LocalProduct = {
  barcode: string;
  name: string;
  brand: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  serving: number | null;
  servingLabel: string;
  source: string;
  fetchedAt: number;
  updated_at: number;
  fiber: number | null;
  sugar: number | null;
  sodium: number | null;
  micros: string | null;
};

const n = (v: unknown, d = 0) => {
  const x = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(x) ? x : d;
};
const s = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
/** A number, or null when missing (an unknown nutrient stays unknown). */
const nn = (v: unknown) => (v == null || v === '' ? null : n(v));

export const entryToRemote = (e: LocalEntry, userId: string) => ({
  user_id: userId,
  id: e.id,
  date: e.date,
  ts: e.ts,
  slot: e.slot,
  name: e.name,
  grams: e.grams,
  kcal: e.kcal,
  protein: e.protein,
  carbs: e.carbs,
  fat: e.fat,
  source: e.source,
  updated_at: e.updated_at,
  deleted: e.deleted === 1,
  fiber: e.fiber ?? null,
  sugar: e.sugar ?? null,
  sodium: e.sodium ?? null,
  micros: e.micros ?? null,
});

export const entryFromRemote = (r: any): LocalEntry | null => {
  if (!r || typeof r.id !== 'string' || typeof r.date !== 'string') return null;
  return {
    id: r.id,
    date: r.date,
    ts: n(r.ts),
    slot: s(r.slot, 'snack'),
    name: s(r.name, 'Item'),
    grams: n(r.grams),
    kcal: n(r.kcal),
    protein: n(r.protein),
    carbs: n(r.carbs),
    fat: n(r.fat),
    source: s(r.source, 'manual'),
    updated_at: n(r.updated_at),
    deleted: r.deleted ? 1 : 0,
    fiber: nn(r.fiber),
    sugar: nn(r.sugar),
    sodium: nn(r.sodium),
    micros: microsJson(readMicros(r.micros)),
  };
};

export const settingToRemote = (x: LocalSetting, userId: string) => ({ user_id: userId, key: x.key, value: x.value, updated_at: x.updated_at });

export const settingFromRemote = (r: any): LocalSetting | null =>
  r && typeof r.key === 'string' && typeof r.value === 'string' ? { key: r.key, value: r.value, updated_at: n(r.updated_at) } : null;

export const productToRemote = (p: LocalProduct, userId: string) => ({
  user_id: userId,
  barcode: p.barcode,
  name: p.name,
  brand: p.brand,
  kcal: p.kcal,
  protein: p.protein,
  carbs: p.carbs,
  fat: p.fat,
  serving: p.serving,
  serving_label: p.servingLabel,
  source: p.source,
  fetched_at: p.fetchedAt,
  updated_at: p.updated_at,
  fiber: p.fiber ?? null,
  sugar: p.sugar ?? null,
  sodium: p.sodium ?? null,
  micros: p.micros ?? null,
});

export const productFromRemote = (r: any): LocalProduct | null => {
  if (!r || typeof r.barcode !== 'string') return null;
  return {
    barcode: r.barcode,
    name: s(r.name, 'Product'),
    brand: s(r.brand),
    kcal: n(r.kcal),
    protein: n(r.protein),
    carbs: n(r.carbs),
    fat: n(r.fat),
    serving: r.serving == null ? null : n(r.serving),
    servingLabel: s(r.serving_label),
    source: s(r.source, 'manual'),
    fetchedAt: n(r.fetched_at),
    updated_at: n(r.updated_at),
    fiber: nn(r.fiber),
    sugar: nn(r.sugar),
    sodium: nn(r.sodium),
    micros: microsJson(readMicros(r.micros)),
  };
};

/** Last write wins: apply the cloud copy only if it's newer than what the phone has. */
export const remoteWins = (remoteUpdatedAt: number, localUpdatedAt: number | null | undefined) =>
  localUpdatedAt == null || remoteUpdatedAt > localUpdatedAt;

/** Re-read a little before the last cursor so rows committed slightly late aren't missed. */
export const pullFrom = (cursorIso: string | null, overlapMs = 120000) => {
  if (!cursorIso) return '1970-01-01T00:00:00.000Z';
  const t = Date.parse(cursorIso);
  return Number.isFinite(t) ? new Date(Math.max(0, t - overlapMs)).toISOString() : '1970-01-01T00:00:00.000Z';
};

const EXTRA_KEYS = ['fiber', 'sugar', 'sodium', 'micros'] as const;

/** True when the cloud tables don't have the fiber/sugar/sodium/micros columns yet (schema.sql not re-run). */
export const isMissingExtrasError = (message: string | undefined) =>
  !!message && /fiber|sugar|sodium|micros/i.test(message) && /column|schema/i.test(message);

/** The same rows without the extra nutrient fields, for cloud tables that predate them. */
export const withoutExtras = (rows: object[]) =>
  rows.map((r) => {
    const copy: Record<string, unknown> = { ...r };
    for (const k of EXTRA_KEYS) delete copy[k];
    return copy;
  });

/**
 * True when Supabase returned no login only because it couldn't reach the server to renew it.
 * The person is still signed in; the login works again once there's a connection.
 */
export const loginUnconfirmed = (error: { name?: string; message?: string } | null | undefined) =>
  !!error && (error.name === 'AuthRetryableFetchError' || isNetworkError(error.message));

export const isNetworkError = (message: string | undefined) =>
  !!message && /network|fetch|timed? ?out|offline|connection/i.test(message);
