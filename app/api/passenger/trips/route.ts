import { createAdminClient } from "@/lib/supabase/admin";
import { passengerDevice } from "@/lib/meter/auth";
import { json, toSummary, TRIP_SELECT } from "@/lib/meter/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/passenger/trips — this rider's finished rides, newest first (figures only, no route). */
export async function GET(req: Request) {
  const device = await passengerDevice(req);
  if (!device) return json({ error: "unauthorized" }, 401);
  const supa = createAdminClient();
  const { data } = await supa.from("trip").select(TRIP_SELECT)
    .eq("passenger_id", device.passenger_id).eq("status", "completed")
    .order("ended_at", { ascending: false }).limit(50);
  return json({ trips: (data ?? []).map(r => toSummary(r as unknown as Record<string, unknown>)) });
}
