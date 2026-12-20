import { createAdminClient } from "@/lib/supabase/admin";
import { driverDevice, UUID } from "@/lib/meter/auth";
import { json } from "@/lib/meter/data";

export const runtime = "nodejs";

/**
 * POST /api/driver/verify — the rider reads their code aloud; the driver types it.
 * Body: { trip_id, code }. → { ok } and the trip is marked code_verified.
 * The driver never receives the code itself, so it proves the right person got in.
 */
export async function POST(req: Request) {
  const device = await driverDevice(req);
  if (!device) return json({ error: "unauthorized" }, 401);
  let b: { trip_id?: string; code?: string } = {};
  try { b = await req.json(); } catch { return json({ error: "invalid body" }, 400); }
  if (!b.trip_id || !UUID.test(b.trip_id) || !b.code) return json({ error: "trip_id and code required" }, 400);

  const supa = createAdminClient();
  const { data: trip } = await supa.from("trip").select("id, request_id")
    .eq("id", b.trip_id).eq("driver_id", device.driver_id).maybeSingle();
  if (!trip?.request_id) return json({ error: "not found" }, 404);
  const { data: rr } = await supa.from("ride_request").select("verification_code").eq("id", trip.request_id).maybeSingle();

  const ok = Boolean(rr?.verification_code) && rr!.verification_code === String(b.code).replace(/\D/g, "");
  if (ok) await supa.from("trip").update({ code_verified: true }).eq("id", trip.id);
  return json({ ok });
}
