import { createAdminClient } from "@/lib/supabase/admin";
import { driverDevice, UUID } from "@/lib/meter/auth";
import { computeFare, isNight } from "@/lib/meter/fare";
import { json, loadCompany, loadTiers, toSummary, TRIP_SELECT } from "@/lib/meter/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface Upload {
  client_id?: string;
  trip_id?: string | null;          // a booked ride (from accept); absent for a street hail
  tier_id?: string;
  status?: "active" | "completed" | "cancelled";
  started_at?: string;
  ended_at?: string | null;
  distance_m?: number;
  billed_distance_m?: number;
  wait_s?: number;
  duration_s?: number;
  payment_method?: "cash" | "qr" | null;
  settlement_status?: "unpaid" | "pending" | "settled";
  mark_non_payment?: boolean;
  app_fare?: number;                // what the phone showed, kept for disputes
  route?: [number, number, number, number | null][];   // lat, lng, epoch ms, speed km/h
}

const num = (v: unknown, max = 1e9) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), max) : 0;
};
const isoOrNull = (v: unknown) => {
  if (typeof v !== "string") return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

/**
 * PUT /api/driver/trips — save a trip's current state from the driver app.
 * Called when the meter starts, when it stops, and when the ride is paid. The
 * app may send the same state twice (no signal, retry): `client_id` makes every
 * call update one trip. The server works out the fare itself from the tier's
 * amounts; that is the fare reports and the rider see.
 */
export async function PUT(req: Request) {
  const device = await driverDevice(req);
  if (!device) return json({ error: "unauthorized" }, 401);
  let b: Upload = {};
  try { b = await req.json(); } catch { return json({ error: "invalid body" }, 400); }

  const clientId = typeof b.client_id === "string" ? b.client_id.slice(0, 64) : "";
  const status = b.status ?? "active";
  const startedAt = isoOrNull(b.started_at);
  if (!clientId || !b.tier_id || !startedAt || !["active", "completed", "cancelled"].includes(status)) {
    return json({ error: "client_id, tier_id, started_at and status required" }, 400);
  }

  const supa = createAdminClient();

  // Which trip: one this phone already saved, the booked ride it accepted, or a new street hail.
  type Row = { id: string; driver_id: string | null; status: string; request_id: string | null; passenger_id: string | null; client_id: string | null };
  let trip: Row | null = null;
  const { data: byClient } = await supa.from("trip")
    .select("id, driver_id, status, request_id, passenger_id, client_id").eq("client_id", clientId).maybeSingle();
  if (byClient) {
    if (byClient.driver_id !== device.driver_id) return json({ error: "forbidden" }, 403);
    trip = byClient;
  } else if (b.trip_id) {
    if (!UUID.test(b.trip_id)) return json({ error: "not found" }, 404);
    const { data } = await supa.from("trip")
      .select("id, driver_id, status, request_id, passenger_id, client_id").eq("id", b.trip_id).maybeSingle();
    if (!data || data.driver_id !== device.driver_id) return json({ error: "not found" }, 404);
    trip = data;
  }
  if (trip && trip.status === "cancelled" && status !== "cancelled") {
    return json({ error: "this ride was cancelled", cancelled: true }, 409);
  }

  const [company, { data: taxi }] = await Promise.all([
    loadCompany(supa),
    supa.from("taxi").select("allowed_tiers").eq("id", device.taxi_id).maybeSingle(),
  ]);
  const tier = (await loadTiers(supa, taxi?.allowed_tiers ?? [])).find(t => t.id === b.tier_id);
  if (!tier) return json({ error: "this taxi can't use that tier" }, 422);

  const booked = Boolean(trip?.request_id);
  const night = isNight(tier.rules, new Date(startedAt), company.timezone);
  const distance = num(b.distance_m, 2e6);
  const billed = company.wait_time_billing ? Math.min(num(b.billed_distance_m, 2e6), distance) : distance;
  const waitS = num(b.wait_s, 864e3);
  const fare = computeFare({ params: tier.params, billedDistanceM: billed, waitS, waitBilling: company.wait_time_billing, booked, night });

  const settlement = b.settlement_status && ["unpaid", "pending", "settled"].includes(b.settlement_status) ? b.settlement_status : "unpaid";
  const fields = {
    client_id: clientId,
    tier_id: tier.id,
    tier_name: tier.name,
    status,
    started_at: startedAt,
    ended_at: status === "active" ? null : isoOrNull(b.ended_at) ?? new Date().toISOString(),
    distance_m: Math.round(distance),
    billed_distance_m: Math.round(billed),
    wait_s: Math.round(waitS),
    duration_s: Math.round(num(b.duration_s, 864e3)),
    fare_total: status === "cancelled" ? 0 : fare.total,
    fare_breakdown: { lines: fare.lines, minimum_applied: fare.minimumApplied },
    fare_snapshot: {
      tier: tier.name, params: tier.params, night, booked,
      wait_time_billing: company.wait_time_billing, wait_speed_threshold: company.wait_speed_threshold,
      app_fare: b.app_fare ?? null,
    },
    payment_method: b.payment_method === "cash" || b.payment_method === "qr" ? b.payment_method : null,
    settlement_status: settlement,
    paid_at: settlement === "settled" ? new Date().toISOString() : null,
  };

  let id: string;
  if (trip) {
    const { error } = await supa.from("trip").update(fields).eq("id", trip.id);
    if (error) return json({ error: error.message }, 500);
    id = trip.id;
  } else {
    const { data, error } = await supa.from("trip")
      .insert({ ...fields, driver_id: device.driver_id, taxi_id: device.taxi_id }).select("id").single();
    if (error) return json({ error: error.message }, 500);
    id = data.id;
  }

  // The rider is in the car: the booked ride's pickup time (punctuality report).
  if (trip?.request_id) {
    await supa.from("ride_request").update({ picked_up_at: startedAt })
      .eq("id", trip.request_id).is("picked_up_at", null);
  }

  // Finished: the taxi is free again, the route is kept, the rider's count goes up.
  if (status !== "active") {
    await supa.from("taxi_position").update({ available: true }).eq("taxi_id", device.taxi_id).eq("on_duty", true);
  }
  if (status === "completed" && Array.isArray(b.route) && b.route.length) {
    await supa.from("route_point").delete().eq("trip_id", id);
    const points = b.route.slice(0, 20000)
      .filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180)
      .map((p, i) => ({
        trip_id: id, seq: i, geog: `SRID=4326;POINT(${p[1]} ${p[0]})`,
        speed: Number.isFinite(p[3]) ? p[3] : null,
        at: Number.isFinite(p[2]) ? new Date(p[2]).toISOString() : new Date().toISOString(),
      }));
    for (let i = 0; i < points.length; i += 1000) await supa.from("route_point").insert(points.slice(i, i + 1000));
  }
  if (status === "completed" && trip?.status !== "completed" && trip?.passenger_id) {
    const { data: p } = await supa.from("passenger").select("rides_completed").eq("id", trip.passenger_id).maybeSingle();
    await supa.from("passenger").update({ rides_completed: (p?.rides_completed ?? 0) + 1 }).eq("id", trip.passenger_id);
  }

  // "Didn't pay": flag the rider (account and phone) so other drivers see it next time.
  if (b.mark_non_payment && trip?.passenger_id) {
    const { data: existing } = await supa.from("mark").select("id").eq("trip_id", id).eq("reason", "non_payment").maybeSingle();
    if (!existing) {
      const { data: pdev } = await supa.from("device").select("id").eq("passenger_id", trip.passenger_id).limit(1).maybeSingle();
      await supa.from("mark").insert({
        trip_id: id, author: "driver", reason: "non_payment", passenger_id: trip.passenger_id, device_id: pdev?.id ?? null,
      });
    }
  }

  return json({ id, fare_total: fields.fare_total, lines: fare.lines, minimum_applied: fare.minimumApplied });
}

/** GET /api/driver/trips — this driver's recent trips and today's totals. */
export async function GET(req: Request) {
  const device = await driverDevice(req);
  if (!device) return json({ error: "unauthorized" }, 401);
  const supa = createAdminClient();
  const company = await loadCompany(supa);
  const { data } = await supa.from("trip").select(TRIP_SELECT)
    .eq("driver_id", device.driver_id).in("status", ["completed", "cancelled"])
    .order("ended_at", { ascending: false, nullsFirst: false }).limit(60);
  const trips = (data ?? []).map(r => toSummary(r as unknown as Record<string, unknown>));

  const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: company.timezone }).format(d);
  const today = day(new Date());
  const done = trips.filter(t => t.status === "completed" && t.ended_at && day(new Date(t.ended_at)) === today);
  const sum = (f: (t: typeof done[number]) => number) => Math.round(done.reduce((s, t) => s + f(t), 0) * 100) / 100;
  return json({
    today: {
      trips: done.length,
      takings: sum(t => t.fare_total),
      cash: sum(t => (t.payment_method === "cash" && t.settlement_status === "settled" ? t.fare_total : 0)),
      qr: sum(t => (t.payment_method === "qr" && t.settlement_status === "settled" ? t.fare_total : 0)),
      unpaid: sum(t => (t.settlement_status !== "settled" ? t.fare_total : 0)),
      km: Math.round(done.reduce((s, t) => s + t.distance_m, 0) / 100) / 10,
    },
    trips,
  });
}
