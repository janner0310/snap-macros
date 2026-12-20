// Body measurements (stored in cm, body fat in %) and how they've changed. Pure.
import type { Units } from '@/lib/units';
import { CM_PER_IN } from '@/lib/units';

export type MeasureKey = 'waist' | 'chest' | 'arms' | 'thighs' | 'hips' | 'neck' | 'bodyFat';
export const MEASURES: { key: MeasureKey; label: string; hint: string }[] = [
  { key: 'waist', label: 'Waist', hint: 'At the belly button, relaxed' },
  { key: 'chest', label: 'Chest', hint: 'Around the nipples, arms down' },
  { key: 'arms', label: 'Arms', hint: 'Biggest part, flexed' },
  { key: 'thighs', label: 'Thighs', hint: 'Biggest part, standing' },
  { key: 'hips', label: 'Hips', hint: 'Widest part of the bum' },
  { key: 'neck', label: 'Neck', hint: 'Just below the Adam’s apple' },
  { key: 'bodyFat', label: 'Body fat', hint: 'From a scale or caliper' },
];

export type Measurement = { date: string } & Partial<Record<MeasureKey, number>>;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Keep sensible numbers only: 10–250 cm, body fat 2–70%. */
export function cleanMeasure(raw: unknown, date: string): Measurement | null {
  if (!DATE.test(date) || !raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const out: Measurement = { date };
  for (const m of MEASURES) {
    const v = typeof r[m.key] === 'string' ? parseFloat(r[m.key] as string) : r[m.key];
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    const ok = m.key === 'bodyFat' ? v >= 2 && v <= 70 : v >= 10 && v <= 250;
    if (ok) out[m.key] = Math.round(v * 10) / 10;
  }
  return Object.keys(out).length > 1 ? out : null;
}

/** Display a length: "81.5 cm" or "32.1 in"; body fat as "18.5%". */
export function showMeasure(key: MeasureKey, v: number, u: Units) {
  if (key === 'bodyFat') return `${Math.round(v * 10) / 10}%`;
  return u === 'imperial' ? `${Math.round((v / CM_PER_IN) * 10) / 10} in` : `${Math.round(v * 10) / 10} cm`;
}

/** Convert what was typed into cm (or % for body fat). */
export const measureFrom = (key: MeasureKey, typed: number, u: Units) => (key === 'bodyFat' || u === 'metric' ? typed : typed * CM_PER_IN);
/** Show a stored value in the box, in the user's units. */
export const measureIn = (key: MeasureKey, v: number, u: Units) => (key === 'bodyFat' || u === 'metric' ? v : Math.round((v / CM_PER_IN) * 10) / 10);

/** First and latest value of one measurement, oldest first input. */
export function measureChange(list: Measurement[], key: MeasureKey) {
  const has = list.filter((m) => m[key] != null);
  if (!has.length) return null;
  const first = has[0];
  const latest = has[has.length - 1];
  return { first: first[key]!, firstDate: first.date, latest: latest[key]!, latestDate: latest.date, delta: latest[key]! - first[key]!, points: has.map((m) => m[key]!) };
}

/** "−3.5 cm" / "+0.4 in" / "−1.2%"; "no change" when it's under a rounding step. */
export function showDelta(key: MeasureKey, delta: number, u: Units) {
  const v = key === 'bodyFat' || u === 'metric' ? delta : delta / CM_PER_IN;
  const r = (Math.sign(v) * Math.round(Math.abs(v) * 10)) / 10; // round by size, so -1.25 shows as -1.3
  if (r === 0) return 'no change';
  const unit = key === 'bodyFat' ? '%' : u === 'imperial' ? ' in' : ' cm';
  return `${r > 0 ? '+' : '−'}${Math.abs(r)}${unit}`;
}

export type ProgressPhoto = { id: string; date: string; uri: string; pose: 'front' | 'side' | 'back' };
export const POSES: ProgressPhoto['pose'][] = ['front', 'side', 'back'];

export function cleanPhotos(raw: unknown): ProgressPhoto[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (p): p is ProgressPhoto =>
        !!p && typeof p.id === 'string' && typeof p.uri === 'string' && DATE.test(p.date) && POSES.includes(p.pose),
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}
