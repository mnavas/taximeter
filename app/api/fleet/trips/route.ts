import { officeTx } from "@/lib/lang";
import type { Tx } from "@/lib/i18n";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadCompany } from "@/lib/meter/data";
import { addDays, csvLine, dayStart, readPeriod, todayIn } from "@/lib/reports";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAGE = 1000;
const PAYMENT = (tx: Tx): Record<string, string> => ({ cash: tx("Efectivo", "Cash"), qr: "QR" });
const SETTLED = (tx: Tx): Record<string, string> => ({ settled: tx("Pagada", "Paid"), pending: tx("Pendiente", "Pending"), unpaid: tx("Sin pagar", "Unpaid") });

type Row = {
  id: string; started_at: string | null; ended_at: string; distance_m: number; duration_s: number; wait_s: number;
  fare_total: number; payment_method: string | null; settlement_status: string; tier_name: string | null; request_id: string | null;
  driver: { name: string } | null; taxi: { plate: string } | null;
};

/** GET /api/fleet/trips?from=2026-12-01&to=2026-12-31 — finished trips as a CSV file (admin session). */
export async function GET(req: Request) {
  const tx = await officeTx();
  try {
    await requireUser();
  } catch {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const supa = createAdminClient();
  const { timezone: tz } = await loadCompany(supa);
  const q = new URL(req.url).searchParams;
  const { from, to } = readPeriod(q.get("from"), q.get("to"), todayIn(tz));
  const start = dayStart(from, tz), end = dayStart(addDays(to, 1), tz);

  const when = new Intl.DateTimeFormat("sv-SE", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  });
  const local = (iso: string | null) => (iso ? when.format(new Date(iso)) : "");

  // The BOM makes Excel read the accents correctly.
  let csv = "\ufeff" + csvLine([tx("Inicio", "Start"), tx("Fin", "End"), tx("Conductor", "Driver"), tx("Placa", "Plate"), tx("Categoría", "Category"), tx("Pedida por la app", "Ordered in the app"), tx("Km", "Km"), tx("Minutos", "Minutes"),
    tx("Minutos de espera", "Waiting minutes"), tx("Total", "Total"), tx("Pago", "Payment"), tx("Estado", "Status"), "Id"]);
  for (let at = 0; ; at += PAGE) {
    const { data, error } = await supa.from("trip")
      .select("id, started_at, ended_at, distance_m, duration_s, wait_s, fare_total, payment_method, settlement_status, tier_name, request_id, driver(name), taxi(plate)")
      .eq("status", "completed").gte("ended_at", start).lt("ended_at", end)
      .order("ended_at").order("id").range(at, at + PAGE - 1);
    if (error) return Response.json({ error: error.message }, { status: 500 });
    const rows = (data ?? []) as unknown as Row[];
    for (const t of rows) {
      csv += csvLine([local(t.started_at), local(t.ended_at), t.driver?.name, t.taxi?.plate, t.tier_name, t.request_id ? tx("Sí", "Yes") : tx("No", "No"),
        Math.round(Number(t.distance_m) / 10) / 100, Math.round(t.duration_s / 60), Math.round(t.wait_s / 60),
        Number(t.fare_total), PAYMENT(tx)[t.payment_method ?? ""] ?? "", SETTLED(tx)[t.settlement_status] ?? "", t.id]);
    }
    if (rows.length < PAGE) break;
  }
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="carreras-${from}-a-${to}.csv"`,
      "cache-control": "no-store",
    },
  });
}
