import { NextResponse } from "next/server";
import { verifyDevice } from "@/lib/device";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/driver/requests — pending requests this driver is eligible for, each
 * with what the driver needs to decide: distance, tier, and the rider's record
 * (completed rides, active flags such as not paying). Never the rider's code.
 */
export async function GET(req: Request) {
  const device = await verifyDevice(req);
  if (!device || device.kind !== "driver" || !device.taxi_id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const supa = createAdminClient();
  const { data, error } = await supa.rpc("eligible_requests", { p_taxi: device.taxi_id });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const list = (data ?? []) as { id: string }[];
  if (!list.length) return NextResponse.json({ requests: [] }, { headers: { "Cache-Control": "no-store" } });

  const { data: rows } = await supa.from("ride_request")
    .select("id, expires_at, desired_tier_id, passenger:passenger_id(id, kind, rides_completed)")
    .in("id", list.map(r => r.id));
  type P = { id: string; kind: string; rides_completed: number };
  const one = (v: P | P[] | null) => (Array.isArray(v) ? v[0] ?? null : v);
  const info = new Map((rows ?? []).map(r => [r.id, { expires_at: r.expires_at, desired_tier_id: r.desired_tier_id, p: one(r.passenger as P | P[] | null) }]));

  const paxIds = [...new Set([...info.values()].map(v => v.p?.id).filter(Boolean))] as string[];
  const { data: marks } = paxIds.length
    ? await supa.from("mark").select("passenger_id, reason").eq("status", "active").in("passenger_id", paxIds)
    : { data: [] as { passenger_id: string; reason: string }[] };

  const requests = list.map(r => {
    const extra = info.get(r.id);
    const pm = (marks ?? []).filter(m => m.passenger_id === extra?.p?.id);
    return {
      ...r,
      expires_at: extra?.expires_at ?? null,
      desired_tier_id: extra?.desired_tier_id ?? null,
      rider: {
        registered: extra?.p?.kind === "registered",
        rides_completed: extra?.p?.rides_completed ?? 0,
        flags: pm.map(m => m.reason),
      },
    };
  });
  return NextResponse.json({ requests }, { headers: { "Cache-Control": "no-store" } });
}
