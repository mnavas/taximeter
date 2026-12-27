/** Dates and CSV for the Reports page. No server imports, so it can be tested on its own. */

export type Period = { from: string; to: string; preset: string | null };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_DAYS = 366;

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function todayIn(tz: string, now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** A real calendar day ("2026-02-30" is not one), or null. */
function day(v: unknown): string | null {
  if (typeof v !== "string" || !DAY.test(v)) return null;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v ? v : null;
}

export function presets(today: string) {
  const monday = addDays(today, -((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7));
  const month = `${today.slice(0, 7)}-01`;
  const lastEnd = addDays(month, -1);
  return [
    { id: "hoy", label: "Hoy", from: today, to: today },
    { id: "ayer", label: "Ayer", from: addDays(today, -1), to: addDays(today, -1) },
    { id: "semana", label: "Esta semana", from: monday, to: today },
    { id: "mes", label: "Este mes", from: month, to: today },
    { id: "mes-pasado", label: "Mes pasado", from: `${lastEnd.slice(0, 7)}-01`, to: lastEnd },
  ];
}

/** The days asked for in the address; this month when they're missing or wrong. */
export function readPeriod(from: unknown, to: unknown, today: string): Period {
  const list = presets(today);
  let a = day(from), b = day(to);
  if (!a && !b) { const m = list[3]; return { from: m.from, to: m.to, preset: m.id }; }
  a ??= b!; b ??= a;
  if (a > b) [a, b] = [b, a];
  if (addDays(a, MAX_DAYS - 1) < b) a = addDays(b, -(MAX_DAYS - 1));
  return { from: a, to: b, preset: list.find((p) => p.from === a && p.to === b)?.id ?? null };
}

/** Milliseconds a time zone is ahead of UTC at an instant. */
function offset(tz: string, at: number): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "numeric", second: "numeric",
  }).formatToParts(at).map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(at / 1000) * 1000;
}

/** The instant a day begins in a time zone. */
export function dayStart(day: string, tz: string): string {
  const utc = Date.parse(`${day}T00:00:00Z`);
  const first = utc - offset(tz, utc);
  return new Date(utc - offset(tz, first)).toISOString();
}

/**
 * One CSV cell. A text starting with = + - @ would run as a formula when the file
 * is opened in a spreadsheet, so it gets a leading apostrophe.
 */
export function cell(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return String(v);
  const t = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}
export const csvLine = (row: (string | number | null | undefined)[]) => row.map(cell).join(",") + "\r\n";
