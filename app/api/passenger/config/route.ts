import { createAdminClient } from "@/lib/supabase/admin";
import { passengerDevice } from "@/lib/meter/auth";
import { availableNow, json, loadCompany, loadTiers } from "@/lib/meter/data";
import { openRide } from "@/lib/meter/rides";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/passenger/config — the company, the tiers a rider can ask for right
 * now (with their starting prices), and the rider's ride in progress, if any.
 */
export async function GET(req: Request) {
  const device = await passengerDevice(req);
  if (!device) return json({ error: "unauthorized" }, 401);
  const supa = createAdminClient();
  const company = await loadCompany(supa);
  const tiers = availableNow(await loadTiers(supa), company.timezone).map(t => ({
    id: t.id, name: t.name, description: t.description,
    flagfall: t.params.flagfall, per_km: t.params.per_km, minimum_fare: t.params.minimum_fare,
    booking_fee: t.params.booking_fee,
  }));
  return json({
    company: { name: company.name, contact: company.contact, currency: company.currency },
    request_timeout_s: company.request_timeout_s,
    tiers,
    open_ride: await openRide(supa, device.passenger_id),
  });
}
