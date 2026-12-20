import { createAdminClient } from "@/lib/supabase/admin";
import { passengerDevice, UUID } from "@/lib/meter/auth";
import { json } from "@/lib/meter/data";
import { rideState } from "@/lib/meter/rides";

export const runtime = "nodejs";

/**
 * POST /api/requests/cancel — the rider cancels before getting in.
 * Body: { id }. While searching it just stops; once a taxi is coming, the
 * driver's app sees it on its next check and the taxi is free again.
 * Once the rider is in the car (meter running) it can't be cancelled here.
 */
export async function POST(req: Request) {
  const device = await passengerDevice(req);
  if (!device) return json({ error: "unauthorized" }, 401);
  let b: { id?: string } = {};
  try { b = await req.json(); } catch { return json({ error: "invalid body" }, 400); }
  if (!b.id || !UUID.test(b.id)) return json({ error: "id required" }, 400);

  const supa = createAdminClient();
  const state = await rideState(supa, b.id, device.passenger_id);
  if (!state) return json({ error: "not found" }, 404);
  if (state === "forbidden") return json({ error: "forbidden" }, 403);
  if (state.phase === "cancelled" || state.phase === "expired") return json({ ok: true, phase: state.phase });
  if (state.phase !== "searching" && state.phase !== "coming") {
    return json({ error: "the ride has already started" }, 409);
  }

  const now = new Date().toISOString();
  await supa.from("ride_request").update({ status: "cancelled", cancelled_at: now })
    .eq("id", b.id).in("status", ["pending", "accepted"]);
  if (state.phase === "coming") {
    const { data: trip } = await supa.from("trip").update({ status: "cancelled", ended_at: now })
      .eq("request_id", b.id).eq("status", "active").is("started_at", null).select("taxi_id").maybeSingle();
    if (trip?.taxi_id) {
      await supa.from("taxi_position").update({ available: true }).eq("taxi_id", trip.taxi_id).eq("on_duty", true);
    }
  }
  return json({ ok: true, phase: "cancelled" });
}
