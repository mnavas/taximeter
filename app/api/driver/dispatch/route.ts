import { createAdminClient } from "@/lib/supabase/admin";
import { driverDevice, UUID } from "@/lib/meter/auth";
import { json } from "@/lib/meter/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/driver/dispatch?trip= — a booked ride this driver accepted: where to
 * pick the rider up, the ETA they were promised, and whether they cancelled.
 * Without `trip`: the driver's open booked ride, if any (after an app restart).
 */
export async function GET(req: Request) {
  const device = await driverDevice(req);
  if (!device) return json({ error: "unauthorized" }, 401);
  const supa = createAdminClient();
  const tripId = new URL(req.url).searchParams.get("trip");

  let q = supa.from("trip")
    .select("id, status, started_at, code_verified, request_id, client_id")
    .eq("driver_id", device.driver_id)
    .not("request_id", "is", null);
  if (tripId) {
    if (!UUID.test(tripId)) return json({ error: "not found" }, 404);
    q = q.eq("id", tripId);
  } else {
    q = q.eq("status", "active").order("created_at", { ascending: false }).limit(1);
  }
  const { data: trip } = await q.maybeSingle();
  if (!trip) return tripId ? json({ error: "not found" }, 404) : json({ trip: null });

  const { data: r } = await supa.rpc("request_pickup", { p_request: trip.request_id });
  const rr = Array.isArray(r) ? r[0] : r;
  return json({
    trip: {
      id: trip.id,
      status: trip.status,
      client_id: trip.client_id,
      started: Boolean(trip.started_at),
      code_verified: trip.code_verified,
      request_id: trip.request_id,
      request_status: rr?.status ?? null,
      pickup: rr ? { lat: rr.lat, lng: rr.lng } : null,
      pickup_distance_m: rr?.pickup_distance_m ?? null,
      eta_declared_min: rr?.eta_declared_min ?? null,
      accepted_at: rr?.accepted_at ?? null,
      desired_tier_id: rr?.desired_tier_id ?? null,
    },
  });
}
