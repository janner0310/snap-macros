const z = (n: number) => String(n).padStart(2, "0");

/** Local calendar date as YYYY-MM-DD (never UTC). */
export const ymd = (d: Date) =>
  `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;

/** Parse YYYY-MM-DD as a local date. */
export const fromYmd = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (s: string, n: number) => {
  const d = fromYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};

export const dayLabel = (s: string) => {
  const today = ymd(new Date());
  if (s === today) return "Today";
  if (s === addDays(today, -1)) return "Yesterday";
  return fromYmd(s).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
};

export const defaultSlot = () => {
  const d = new Date();
  const h = d.getHours() + d.getMinutes() / 60;
  return h < 10.5
    ? "breakfast"
    : h < 15
      ? "lunch"
      : h < 17.5
        ? "snack"
        : "dinner";
};

export const r0 = (n: number) => Math.round(n);
export const r1 = (n: number) => Math.round(n * 10) / 10;

/** Month and year a number of weeks from now, e.g. "Apr 2027". */
export const weeksFromNow = (
  weeks: number,
  month: "short" | "long" = "short",
) =>
  new Date(Date.now() + weeks * 7 * 86400000).toLocaleDateString(undefined, {
    month,
    year: "numeric",
  });
