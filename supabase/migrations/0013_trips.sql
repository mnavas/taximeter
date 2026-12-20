-- 0013 — Trips from the driver app's meter, and riders following their ride.
-- Safe to run more than once (./taximeter update re-runs 0012+).

-- The driver app makes up its own id for each trip, so an upload sent twice
-- (no signal, retry) updates the same row instead of creating a second trip.
alter table trip add column if not exists client_id text;
create unique index if not exists trip_client_id_key on trip (client_id);

-- Names as they were at the time, so history reads right after a tier is renamed.
alter table trip add column if not exists tier_name text;
-- Kilometres the fare charged for (with waiting billing on, slow stretches are
-- billed as time instead of distance).
alter table trip add column if not exists billed_distance_m numeric not null default 0;

alter table ride_request add column if not exists cancelled_at timestamptz;
alter table ride_request drop constraint if exists ride_request_status_check;
alter table ride_request add constraint ride_request_status_check
  check (status in ('pending', 'accepted', 'expired', 'cancelled'));

create index if not exists idx_trip_driver_ended on trip (driver_id, ended_at desc);
create index if not exists idx_trip_passenger_ended on trip (passenger_id, ended_at desc);
create index if not exists idx_route_point_trip on route_point (trip_id, seq);

grant all on trip, ride_request, route_point, mark to anon, authenticated, service_role;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;

-- Pickup point of a request, readable without PostGIS on the app side.
create or replace function public.request_pickup(p_request uuid)
returns table(status text, lat double precision, lng double precision, pickup_distance_m numeric,
              eta_declared_min integer, accepted_at timestamptz, desired_tier_id uuid)
language sql stable as $$
  select rr.status, ST_Y(rr.pickup_geog::geometry), ST_X(rr.pickup_geog::geometry),
         rr.pickup_distance_m, rr.eta_declared_min, rr.accepted_at, rr.desired_tier_id
  from ride_request rr where rr.id = p_request;
$$;
grant execute on function public.request_pickup(uuid) to service_role;
