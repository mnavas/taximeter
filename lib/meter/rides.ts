import { createAdminClient } from "@/lib/supabase/admin";
import { toSummary, TRIP_SELECT, type TripSummary } from "./data";

type Admin = ReturnType<typeof createAdminClient>;

/** Where a rider's ride stands, as the rider app shows it. */
export type Phase = "searching" | "coming" | "riding" | "done" | "cancelled" | "expired";

export interface RideState {
  id: string;
  phase: Phase;
  created_at: string;
  expires_at: string | null;
  accepted_at: string | null;
  eta_declared_min: number | null;
  pickup_distance_m: number | null;
  verification_code: string | null;
  driver_name: string | null;
  driver_photo: string | null;
  plate: string | null;
  car: string | null;
  trip: TripSummary | null;
}

/** Load a request and work out its phase. Marks a pending request expired once its time is up. */
export async function rideState(supa: Admin, requestId: string, passengerId: string): Promise<RideState | null | "forbidden"> {
  const { data: rr } = await supa.from("ride_request")
    .select("id, passenger_id, status, created_at, expires_at, accepted_at, eta_declared_min, pickup_distance_m, verification_code")
    .eq("id", requestId).maybeSingle();
  if (!rr) return null;
  if (rr.passenger_id !== passengerId) return "forbidden";

  let status = rr.status as string;
  if (status === "pending" && rr.expires_at && new Date(rr.expires_at) < new Date()) {
    await supa.from("ride_request").update({ status: "expired" }).eq("id", rr.id).eq("status", "pending");
    status = "expired";
  }

  const { data: tripRow } = await supa.from("trip").select(TRIP_SELECT).eq("request_id", rr.id).maybeSingle();
  const trip = tripRow ? toSummary(tripRow as unknown as Record<string, unknown>) : null;

  let phase: Phase;
  if (status === "pending") phase = "searching";
  else if (status === "expired") phase = "expired";
  else if (status === "cancelled" || trip?.status === "cancelled") phase = "cancelled";
  else if (trip?.status === "completed") phase = "done";
  else if (trip?.started_at) phase = "riding";
  else phase = "coming";

  const assigned = phase !== "searching" && phase !== "expired" && status === "accepted";
  return {
    id: rr.id,
    phase,
    created_at: rr.created_at,
    expires_at: rr.expires_at,
    accepted_at: rr.accepted_at,
    eta_declared_min: assigned ? rr.eta_declared_min : null,
    pickup_distance_m: assigned && rr.pickup_distance_m != null ? Number(rr.pickup_distance_m) : null,
    // The code is the rider's to read aloud once a taxi is coming; never sent to drivers.
    verification_code: assigned ? rr.verification_code : null,
    driver_name: assigned ? trip?.driver_name ?? null : null,
    driver_photo: assigned ? trip?.driver_photo ?? null : null,
    plate: assigned ? trip?.plate ?? null : null,
    car: assigned ? trip?.car ?? null : null,
    trip: phase === "done" ? trip : null,
  };
}

/** The rider's ride still in progress (searching, taxi coming, or in the car), if any. */
export async function openRide(supa: Admin, passengerId: string): Promise<RideState | null> {
  const { data } = await supa.from("ride_request").select("id")
    .eq("passenger_id", passengerId).in("status", ["pending", "accepted"])
    .order("created_at", { ascending: false }).limit(3);
  for (const r of data ?? []) {
    const s = await rideState(supa, r.id, passengerId);
    if (s && s !== "forbidden" && (s.phase === "searching" || s.phase === "coming" || s.phase === "riding")) return s;
  }
  return null;
}
