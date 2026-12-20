import { createAdminClient } from "@/lib/supabase/admin";
import { emptyParams, isAvailable, type FareKey, type FareParams, type TimeRule } from "./fare";

type Admin = ReturnType<typeof createAdminClient>;

export interface CompanyInfo {
  name: string;
  contact: string | null;
  timezone: string;
  currency: string;
  request_timeout_s: number;
  wait_time_billing: boolean;
  wait_speed_threshold: number;   // km/h
  payment_qr_scope: "per_driver" | "company";
  company_payment_qr_url: string | null;
  company_payment_account_label: string | null;
}

export interface TierConfig {
  id: string;
  name: string;
  description: string | null;
  sort_order: number;
  params: FareParams;
  rules: TimeRule[];
}

export async function loadCompany(supa: Admin): Promise<CompanyInfo> {
  const { data } = await supa.from("company").select("*").limit(1).maybeSingle();
  const c = (data ?? {}) as Record<string, unknown>;
  return {
    name: (c.name as string) ?? "Taxi",
    contact: (c.contact as string) ?? null,
    timezone: (c.timezone as string) ?? "America/Guayaquil",
    currency: "$",
    request_timeout_s: Number(c.request_timeout_s ?? 60),
    wait_time_billing: Boolean(c.wait_time_billing),
    wait_speed_threshold: Number(c.wait_speed_threshold ?? 10),
    payment_qr_scope: (c.payment_qr_scope as "per_driver" | "company") ?? "per_driver",
    company_payment_qr_url: (c.company_payment_qr_url as string) ?? null,
    company_payment_account_label: (c.company_payment_account_label as string) ?? null,
  };
}

/** Active tiers with their amounts and time rules. `allowed` limits them to a taxi's tiers (empty = all). */
export async function loadTiers(supa: Admin, allowed: string[] = []): Promise<TierConfig[]> {
  const [{ data: tiers }, { data: params }, { data: rules }] = await Promise.all([
    supa.from("fare_tier").select("id, name, description, sort_order, active").eq("active", true).order("sort_order"),
    supa.from("fare_parameter").select("tier_id, key, amount"),
    supa.from("tier_time_rule").select("tier_id, applies, days_of_week, start_time, end_time"),
  ]);
  return (tiers ?? [])
    .filter(t => !allowed.length || allowed.includes(t.id))
    .map(t => {
      const p = emptyParams();
      for (const row of params ?? []) if (row.tier_id === t.id) p[row.key as FareKey] = Number(row.amount);
      return {
        id: t.id,
        name: t.name,
        description: t.description,
        sort_order: t.sort_order,
        params: p,
        rules: (rules ?? []).filter(r => r.tier_id === t.id).map(r => ({
          applies: r.applies, days: r.days_of_week, start: String(r.start_time), end: String(r.end_time),
        })),
      };
    });
}

export const availableNow = (tiers: TierConfig[], tz: string, at = new Date()) =>
  tiers.filter(t => isAvailable(t.rules, at, tz));

/** One trip as the rider and driver apps show it: figures only, no route. */
export interface TripSummary {
  id: string;
  status: string;
  started_at: string | null;
  ended_at: string | null;
  distance_m: number;
  duration_s: number;
  wait_s: number;
  fare_total: number;
  fare_breakdown: unknown;
  tier_name: string | null;
  payment_method: string | null;
  settlement_status: string;
  booked: boolean;
  driver_name: string | null;
  driver_photo: string | null;
  plate: string | null;
  car: string | null;
}

export const TRIP_SELECT =
  "id, status, started_at, ended_at, distance_m, duration_s, wait_s, fare_total, fare_breakdown, tier_name, payment_method, settlement_status, request_id, driver:driver_id(name, photo_url), taxi:taxi_id(plate, make, model, color)";

type One<T> = T | T[] | null;
const one = <T,>(v: One<T>): T | null => (Array.isArray(v) ? v[0] ?? null : v);

export function toSummary(row: Record<string, unknown>): TripSummary {
  const d = one(row.driver as One<{ name: string; photo_url: string | null }>);
  const t = one(row.taxi as One<{ plate: string; make: string | null; model: string | null; color: string | null }>);
  return {
    id: row.id as string,
    status: row.status as string,
    started_at: (row.started_at as string) ?? null,
    ended_at: (row.ended_at as string) ?? null,
    distance_m: Number(row.distance_m ?? 0),
    duration_s: Number(row.duration_s ?? 0),
    wait_s: Number(row.wait_s ?? 0),
    fare_total: Number(row.fare_total ?? 0),
    fare_breakdown: row.fare_breakdown ?? null,
    tier_name: (row.tier_name as string) ?? null,
    payment_method: (row.payment_method as string) ?? null,
    settlement_status: (row.settlement_status as string) ?? "unpaid",
    booked: Boolean(row.request_id),
    driver_name: d?.name ?? null,
    driver_photo: d?.photo_url ?? null,
    plate: t?.plate ?? null,
    car: t ? [t.make, t.model, t.color].filter(Boolean).join(" ") || null : null,
  };
}

export const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
