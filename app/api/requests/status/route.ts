import { createAdminClient } from "@/lib/supabase/admin";
import { passengerDevice, UUID } from "@/lib/meter/auth";
import { json } from "@/lib/meter/data";
import { rideState } from "@/lib/meter/rides";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/requests/status?id= — a rider follows their ride.
 * `phase`: searching → coming (taxi details, code, ETA) → riding → done (summary);
 * or cancelled / expired. `status` keeps the request's own value for older apps.
 */
export async function GET(req: Request) {
  const device = await passengerDevice(req);
  if (!device) return json({ error: "unauthorized" }, 401);
  const id = new URL(req.url).searchParams.get("id");
  if (!id || !UUID.test(id)) return json({ error: "id required" }, 400);

  const state = await rideState(createAdminClient(), id, device.passenger_id);
  if (!state) return json({ error: "not found" }, 404);
  if (state === "forbidden") return json({ error: "forbidden" }, 403);
  const status = state.phase === "searching" ? "pending" : state.phase === "expired" || state.phase === "cancelled" ? state.phase : "accepted";
  return json({ status, ...state });
}
