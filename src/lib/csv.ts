// Turning the food log into a CSV file anyone can open in Excel or Google Sheets. Pure.
import { MICROS, readMicros } from '@/lib/micros';

type Row = {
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
  fiber?: number | null;
  sugar?: number | null;
  sodium?: number | null;
  micros?: string | null;
};

/** Quote a cell when it holds a comma, quote or line break; stop spreadsheets running formulas. */
export function cell(v: string | number | null | undefined) {
  if (v == null) return '';
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s) && typeof v === 'string') s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const n1 = (x: number | null | undefined) => (x == null || !Number.isFinite(x) ? '' : Math.round(x * 10) / 10);
const hhmm = (ts: number) => {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** One line per food, oldest first, with a header row. Lines end in CRLF, as Excel expects. */
export function entriesCsv(rows: Row[]) {
  const head = ['Date', 'Time', 'Meal', 'Food', 'Grams', 'Calories', 'Protein g', 'Carbs g', 'Fat g', 'Fiber g', 'Sugar g', 'Sodium mg', ...MICROS.map((k) => `${k.label} ${k.unit}`), 'Source'];
  const lines = [head.map(cell).join(',')];
  for (const r of rows) {
    const m = readMicros(r.micros);
    lines.push(
      [r.date, hhmm(r.ts), r.slot, r.name, n1(r.grams), Math.round(r.kcal), n1(r.protein), n1(r.carbs), n1(r.fat), n1(r.fiber), n1(r.sugar), n1(r.sodium), ...MICROS.map((k) => n1(m[k.key])), r.source]
        .map(cell)
        .join(','),
    );
  }
  return lines.join('\r\n') + '\r\n';
}
