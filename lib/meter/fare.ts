// The fare formula. The driver app carries an identical copy (its meter runs
// offline); the server recomputes every finished trip with this one, and its
// result is what reports and the rider see. Keep the two in step.
//
//   fare = flagfall
//        + per_km       × billed km     (all km; or, with waiting billing on, km driven above the threshold speed)
//        + per_min_wait × waiting min   (only with waiting billing on: time below the threshold speed)
//        + booking_fee                  (requested through the app)
//        + night_surcharge              (trip started inside a surcharge window)
//   fare = max(fare, minimum_fare)

export type FareKey = "flagfall" | "per_km" | "per_min_wait" | "night_surcharge" | "booking_fee" | "minimum_fare";
export type FareParams = Record<FareKey, number>;

export interface TimeRule {
  applies: "availability" | "surcharge";
  days: number[];   // 0 = Sunday
  start: string;    // "22:00" or "22:00:00"
  end: string;      // may be earlier than start: the window crosses midnight
}

export interface FareInput {
  params: FareParams;
  billedDistanceM: number;
  waitS: number;
  waitBilling: boolean;
  booked: boolean;
  night: boolean;
}

export interface FareLine { key: FareKey | "minimum"; label: string; amount: number }
export interface FareResult { total: number; lines: FareLine[]; minimumApplied: boolean }

/** Used when a tier has a night surcharge but no surcharge window of its own. */
export const DEFAULT_NIGHT: TimeRule = { applies: "surcharge", days: [0, 1, 2, 3, 4, 5, 6], start: "22:00", end: "06:00" };

const r2 = (n: number) => Math.round(n * 100) / 100;

export function emptyParams(): FareParams {
  return { flagfall: 0, per_km: 0, per_min_wait: 0, night_surcharge: 0, booking_fee: 0, minimum_fare: 0 };
}

export function computeFare(f: FareInput): FareResult {
  const p = f.params;
  const km = Math.max(0, f.billedDistanceM) / 1000;
  const min = f.waitBilling ? Math.max(0, f.waitS) / 60 : 0;
  const lines: FareLine[] = [{ key: "flagfall", label: "Arranque", amount: r2(p.flagfall) }];
  lines.push({ key: "per_km", label: `${km.toFixed(2)} km`, amount: r2(p.per_km * km) });
  if (f.waitBilling) lines.push({ key: "per_min_wait", label: `${waitLabel(min)} de espera`, amount: r2(p.per_min_wait * min) });
  if (f.booked && p.booking_fee) lines.push({ key: "booking_fee", label: "Pedido por la app", amount: r2(p.booking_fee) });
  if (f.night && p.night_surcharge) lines.push({ key: "night_surcharge", label: "Recargo nocturno", amount: r2(p.night_surcharge) });
  const sum = r2(lines.reduce((s, l) => s + l.amount, 0));
  const minimumApplied = sum < p.minimum_fare;
  if (minimumApplied) lines.push({ key: "minimum", label: "Tarifa mínima", amount: r2(p.minimum_fare - sum) });
  return { total: minimumApplied ? r2(p.minimum_fare) : sum, lines, minimumApplied };
}

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

/** Day of week (0 = Sunday) and minutes since midnight at `at`, in the company's time zone. */
export function localClock(at: Date, timeZone: string): { day: number; min: number } {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(at);
    const get = (t: string) => parts.find(p => p.type === t)?.value ?? "";
    const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
    return { day: day < 0 ? at.getDay() : day, min: Number(get("hour")) * 60 + Number(get("minute")) };
  } catch {
    return { day: at.getDay(), min: at.getHours() * 60 + at.getMinutes() };
  }
}

/** Is `at` inside the rule's window? A window that crosses midnight belongs to the day it started. */
export function inWindow(rule: TimeRule, at: Date, timeZone: string): boolean {
  const { day, min } = localClock(at, timeZone);
  const s = minutes(rule.start), e = minutes(rule.end);
  if (s === e) return rule.days.includes(day);
  if (s < e) return rule.days.includes(day) && min >= s && min < e;
  if (min >= s) return rule.days.includes(day);
  return min < e && rule.days.includes((day + 6) % 7);
}

export function isNight(rules: TimeRule[], at: Date, timeZone: string): boolean {
  const own = rules.filter(r => r.applies === "surcharge");
  return (own.length ? own : [DEFAULT_NIGHT]).some(r => inWindow(r, at, timeZone));
}

/** A tier with availability windows is offered only inside one of them; without any, always. */
export function isAvailable(rules: TimeRule[], at: Date, timeZone: string): boolean {
  const own = rules.filter(r => r.applies === "availability");
  return !own.length || own.some(r => inWindow(r, at, timeZone));
}

/** 0:27 → "27 s", 3.5 → "3 min 30 s", 12 → "12 min". */
export function waitLabel(min: number): string {
  const s = Math.round(min * 60);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60), r = s % 60;
  return r ? `${m} min ${r} s` : `${m} min`;
}
