import crypto from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { driverDevice } from "@/lib/meter/auth";
import { json, loadCompany, loadTiers } from "@/lib/meter/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/driver/config — everything the meter needs to run offline: the
 * company's billing rules, this taxi's tiers with their amounts and time rules,
 * and the payment QR riders scan. `version` changes whenever any of it does.
 */
export async function GET(req: Request) {
  const device = await driverDevice(req);
  if (!device) return json({ error: "unauthorized" }, 401);
  const supa = createAdminClient();

  const [company, { data: taxi }, { data: driver }] = await Promise.all([
    loadCompany(supa),
    supa.from("taxi").select("plate, make, model, color, allowed_tiers, status").eq("id", device.taxi_id).maybeSingle(),
    supa.from("driver").select("name, photo_url, payment_qr_url, payment_account_label, status").eq("id", device.driver_id).maybeSingle(),
  ]);
  if (!taxi || !driver) return json({ error: "unauthorized" }, 401);

  const tiers = await loadTiers(supa, taxi.allowed_tiers ?? []);
  const payment = company.payment_qr_scope === "company"
    ? { qr_url: company.company_payment_qr_url, label: company.company_payment_account_label }
    : { qr_url: driver.payment_qr_url, label: driver.payment_account_label };

  const body = {
    company: {
      name: company.name,
      timezone: company.timezone,
      currency: company.currency,
      wait_time_billing: company.wait_time_billing,
      wait_speed_threshold: company.wait_speed_threshold,
    },
    driver: { name: driver.name, photo_url: driver.photo_url, suspended: driver.status !== "active" },
    taxi: {
      plate: taxi.plate,
      car: [taxi.make, taxi.model, taxi.color].filter(Boolean).join(" ") || null,
      suspended: taxi.status !== "active",
    },
    tiers,
    payment,
  };
  const version = crypto.createHash("sha1").update(JSON.stringify(body)).digest("hex").slice(0, 12);
  return json({ ...body, version });
}
