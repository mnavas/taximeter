-- 0014 — Totals for the Reports page, added up by the database.
-- Safe to run more than once (./taximeter update re-runs 0012+).

create index if not exists idx_trip_ended on trip (ended_at desc) where status = 'completed';

-- Finished trips from p_from to p_to (both days included), in the company's time
-- zone, by the day each trip ended: the same rule as "today" on the overview.
create or replace function public.report_totals(p_from date, p_to date, p_tz text)
returns jsonb language sql stable as $$
  with t as (
    select tr.*, (tr.ended_at at time zone p_tz) as ended_local,
           (tr.started_at at time zone p_tz) as started_local,
           case when tr.settlement_status = 'settled' and tr.payment_method = 'cash' then tr.fare_total else 0 end as cash,
           case when tr.settlement_status = 'settled' and tr.payment_method = 'qr'   then tr.fare_total else 0 end as qr,
           case when tr.settlement_status <> 'settled' then tr.fare_total else 0 end as unpaid
    from trip tr
    where tr.status = 'completed'
      and tr.ended_at >= (p_from::timestamp at time zone p_tz)
      and tr.ended_at <  ((p_to + 1)::timestamp at time zone p_tz)
  )
  select jsonb_build_object(
    'total', (select jsonb_build_object(
        'trips', count(*), 'takings', coalesce(sum(fare_total), 0), 'km', coalesce(sum(distance_m), 0) / 1000,
        'cash', coalesce(sum(cash), 0), 'qr', coalesce(sum(qr), 0), 'unpaid', coalesce(sum(unpaid), 0),
        'hours', coalesce(sum(duration_s), 0) / 3600.0, 'wait_hours', coalesce(sum(wait_s), 0) / 3600.0) from t),
    'days', (select coalesce(jsonb_agg(jsonb_build_object('key', d, 'trips', n, 'takings', f) order by d), '[]')
        from (select ended_local::date as d, count(*) n, sum(fare_total) f from t group by 1) x),
    'hours', (select coalesce(jsonb_agg(jsonb_build_object('key', h, 'trips', n) order by h), '[]')
        from (select extract(hour from started_local)::int as h, count(*) n from t where started_local is not null group by 1) x),
    'drivers', (select coalesce(jsonb_agg(to_jsonb(x) order by x.takings desc, x.name), '[]') from (
        select t.driver_id as id, coalesce(d.name, 'Conductor eliminado') as name, count(*) as trips,
               sum(fare_total) as takings, sum(distance_m) / 1000 as km, sum(duration_s) / 3600.0 as hours,
               sum(cash) as cash, sum(qr) as qr, sum(unpaid) as unpaid
        from t left join driver d on d.id = t.driver_id group by t.driver_id, d.name) x),
    'taxis', (select coalesce(jsonb_agg(to_jsonb(x) order by x.takings desc, x.name), '[]') from (
        select t.taxi_id as id, coalesce(v.plate, 'Taxi eliminado') as name, count(*) as trips,
               sum(fare_total) as takings, sum(distance_m) / 1000 as km, sum(duration_s) / 3600.0 as hours,
               sum(cash) as cash, sum(qr) as qr, sum(unpaid) as unpaid
        from t left join taxi v on v.id = t.taxi_id group by t.taxi_id, v.plate) x),
    'tiers', (select coalesce(jsonb_agg(to_jsonb(x) order by x.takings desc, x.name), '[]') from (
        select coalesce(t.tier_name, f.name, 'Sin categoría') as name, count(*) as trips,
               sum(fare_total) as takings, sum(distance_m) / 1000 as km, sum(duration_s) / 3600.0 as hours,
               sum(cash) as cash, sum(qr) as qr, sum(unpaid) as unpaid
        from t left join fare_tier f on f.id = t.tier_id group by 1) x)
  );
$$;
revoke all on function public.report_totals(date, date, text) from public, anon, authenticated;
grant execute on function public.report_totals(date, date, text) to service_role;
