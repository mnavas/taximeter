import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadCompany } from "@/lib/meter/data";
import { addDays, dayStart, presets, readPeriod, todayIn } from "@/lib/reports";
import { Avatar, Icon } from "@/components/brand";

export const dynamic = "force-dynamic";

type Group = { id?: string | null; name: string; trips: number; takings: number; km: number; hours: number; cash: number; qr: number; unpaid: number };
type Report = {
  total: Omit<Group, "name" | "id"> & { wait_hours: number };
  days: { key: string; trips: number; takings: number }[];
  hours: { key: number; trips: number }[];
  drivers: Group[]; taxis: Group[]; tiers: Group[];
};
type Trip = {
  id: string; ended_at: string; distance_m: number; fare_total: number; payment_method: string | null; settlement_status: string;
  tier_name: string | null; driver: { name: string } | null; taxi: { plate: string } | null;
};

const usd = (v: number) => "$" + Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (v: number, d = 0) => Number(v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const shortDay = (day: string) => new Intl.DateTimeFormat("es-EC", { timeZone: "UTC", day: "numeric", month: "short" }).format(new Date(`${day}T00:00:00Z`));
const SHOWN = 50;

/** Columns with a hover label; the same numbers are in the table under the chart. */
function Columns({ label, unit, data }: { label: string; unit: string; data: { key: string; tick: string; value: number; text: string }[] }) {
  const max = Math.max(...data.map((d) => d.value), 0);
  const step = Math.ceil(data.length / 8);
  return (
    <figure className="tm-chart">
      <figcaption><b>{label}</b><span>{max > 0 ? `Máximo: ${data.find((d) => d.value === max)!.text}` : "Sin carreras"}</span></figcaption>
      <div className="tm-cols" aria-hidden>
        {data.map((d, i) => (
          <div key={d.key} className="tm-col" title={`${d.tick}: ${d.text}`}>
            <span className="tm-col-track"><i style={{ height: max ? `${(d.value / max) * 100}%` : 0 }} /></span>
            <small>{i % step === 0 ? d.tick : ""}</small>
          </div>
        ))}
      </div>
      <details>
        <summary>Ver los números</summary>
        <table className="tm-table"><thead><tr><th>{label}</th><th>{unit}</th></tr></thead>
          <tbody>{data.filter((d) => d.value > 0).map((d) => <tr key={d.key}><td>{d.tick}</td><td>{d.text}</td></tr>)}</tbody></table>
      </details>
    </figure>
  );
}

function Table({ title, first, rows, avatar }: { title: string; first: string; rows: Group[]; avatar?: boolean }) {
  return (
    <div className="tm-card" style={{ overflow: "hidden" }}>
      <h2 className="tm-h2" style={{ padding: "18px 22px 10px" }}>{title}</h2>
      <div className="tm-scroll">
        <table className="tm-table">
          <thead><tr><th>{first}</th><th>Carreras</th><th>Total</th><th>Efectivo</th><th>QR</th><th>Sin pagar</th><th>Km</th><th>Por km</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id ?? r.name}>
                <td><span style={{ display: "inline-flex", gap: 10, alignItems: "center" }}>{avatar && <Avatar name={r.name} size={28} />}{r.name}</span></td>
                <td>{num(r.trips)}</td><td><b>{usd(r.takings)}</b></td><td>{usd(r.cash)}</td><td>{usd(r.qr)}</td>
                <td className={Number(r.unpaid) > 0 ? "warn" : ""}>{usd(r.unpaid)}</td>
                <td>{num(r.km, 1)}</td><td>{Number(r.km) > 0 ? usd(r.takings / r.km) : "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const q = await searchParams;
  const supa = createAdminClient();
  const { timezone: tz } = await loadCompany(supa);
  const today = todayIn(tz);
  const { from, to, preset } = readPeriod(q.from, q.to, today);

  const [{ data, error }, { data: tripRows }] = await Promise.all([
    supa.rpc("report_totals", { p_from: from, p_to: to, p_tz: tz }),
    supa.from("trip")
      .select("id, ended_at, distance_m, fare_total, payment_method, settlement_status, tier_name, driver(name), taxi(plate)")
      .eq("status", "completed").gte("ended_at", dayStart(from, tz)).lt("ended_at", dayStart(addDays(to, 1), tz))
      .order("ended_at", { ascending: false }).limit(SHOWN),
  ]);
  const r = data as Report | null;
  const trips = (tripRows ?? []) as unknown as Trip[];
  const range = from === to ? shortDay(from) : `${shortDay(from)} – ${shortDay(to)}`;

  // Every day of the period, also the ones without trips; by month when it's long.
  const byDay = new Map((r?.days ?? []).map((d) => [d.key, d]));
  const cols: { key: string; tick: string; value: number; text: string }[] = [];
  const long = addDays(from, 62) < to;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const v = Number(byDay.get(d)?.takings ?? 0);
    const key = long ? d.slice(0, 7) : d;
    const last = cols[cols.length - 1];
    if (last?.key === key) last.value += v;
    else cols.push({ key, value: v, text: "", tick: long ? new Intl.DateTimeFormat("es-EC", { timeZone: "UTC", month: "short", year: "2-digit" }).format(new Date(`${d}T00:00:00Z`)) : shortDay(d) });
  }
  for (const c of cols) c.text = usd(c.value);
  const byHour = new Map((r?.hours ?? []).map((h) => [h.key, h.trips]));
  const hours = Array.from({ length: 24 }, (_, h) => {
    const v = byHour.get(h) ?? 0;
    return { key: String(h), tick: `${h}h`, value: v, text: `${v} carrera${v === 1 ? "" : "s"}` };
  });
  const when = new Intl.DateTimeFormat("es-EC", { timeZone: tz, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

  return (
    <section style={{ display: "grid", gap: 18 }}>
      <div className="tm-page-head tm-in" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="tm-h1">Reportes</h1>
          <p>Lo que cobró cada conductor y cada taxi, en los días que elijas.</p>
        </div>
        {r && r.total.trips > 0 && (
          <a className="tm-btn" href={`/api/fleet/trips?from=${from}&to=${to}`} download>
            <Icon name="report" size={16} /> Descargar para Excel (CSV)
          </a>
        )}
      </div>

      <div className="tm-filter">
        <nav aria-label="Período">
          {presets(today).map((p) => (
            <Link key={p.id} href={`/dashboard/reports?from=${p.from}&to=${p.to}`} aria-current={preset === p.id ? "true" : undefined}
              className={`tm-btn-ghost${preset === p.id ? " on" : ""}`}>{p.label}</Link>
          ))}
        </nav>
        <form key={`${from}${to}`}>
          <label>Desde <input className="tm-input" type="date" name="from" defaultValue={from} max={today} required /></label>
          <label>Hasta <input className="tm-input" type="date" name="to" defaultValue={to} max={today} required /></label>
          <button className="tm-btn-ghost">Ver</button>
        </form>
      </div>

      {error || !r ? (
        <div className="tm-card tm-card-pad" role="alert">
          <b>No se pudo hacer el reporte.</b>
          <p className="tm-muted" style={{ margin: "6px 0 0" }}>Si acabas de actualizar, ejecuta <code>./taximeter update</code> en el servidor y recarga la página.</p>
        </div>
      ) : r.total.trips === 0 ? (
        <div className="tm-card tm-card-pad" style={{ textAlign: "center", padding: "46px 22px" }}>
          <b>No hay carreras terminadas ({range})</b>
          <p className="tm-muted" style={{ margin: "6px 0 0" }}>Elige otros días. Las carreras aparecen aquí cuando el conductor apaga el taxímetro.</p>
        </div>
      ) : (
        <>
          <div className="tm-stats">
            <div className="tm-card tm-card-pad"><span>Cobrado y por cobrar</span><b>{usd(r.total.takings)}</b><small>{num(r.total.trips)} carrera{r.total.trips === 1 ? "" : "s"} · {range}</small></div>
            <div className="tm-card tm-card-pad"><span>Efectivo</span><b>{usd(r.total.cash)}</b><small>QR: {usd(r.total.qr)}</small></div>
            <div className="tm-card tm-card-pad"><span>Sin pagar</span><b className={Number(r.total.unpaid) > 0 ? "warn" : ""}>{usd(r.total.unpaid)}</b><small>carreras sin pago confirmado</small></div>
            <div className="tm-card tm-card-pad"><span>Km con pasajero</span><b>{num(r.total.km)}</b><small>{num(r.total.hours, 1)} h de carrera, {num(r.total.wait_hours, 1)} h en espera</small></div>
          </div>
          <div className="tm-two">
            {cols.length > 1 && <div className="tm-card tm-card-pad"><Columns label={long ? "Total por mes" : "Total por día"} unit="Total" data={cols} /></div>}
            <div className="tm-card tm-card-pad"><Columns label="Carreras por hora de inicio" unit="Carreras" data={hours} /></div>
          </div>
          <Table title="Por conductor" first="Conductor" rows={r.drivers} avatar />
          <Table title="Por taxi" first="Placa" rows={r.taxis} />
          <Table title="Por categoría" first="Categoría" rows={r.tiers} />
          <div className="tm-card" style={{ overflow: "hidden" }}>
            <h2 className="tm-h2" style={{ padding: "18px 22px 10px" }}>Carreras</h2>
            <div className="tm-scroll">
              <table className="tm-table text">
                <thead><tr><th>Fin</th><th>Conductor</th><th>Placa</th><th>Categoría</th><th>Pago</th><th>Km</th><th>Total</th></tr></thead>
                <tbody>{trips.map((t) => (
                  <tr key={t.id}>
                    <td>{when.format(new Date(t.ended_at))}</td><td>{t.driver?.name ?? "–"}</td><td>{t.taxi?.plate ?? "–"}</td><td>{t.tier_name ?? "–"}</td>
                    <td>{t.settlement_status !== "settled" ? <span className="tm-chip stop">Sin pagar</span> : t.payment_method === "qr" ? "QR" : "Efectivo"}</td>
                    <td>{num(t.distance_m / 1000, 1)}</td><td><b>{usd(t.fare_total)}</b></td>
                  </tr>))}</tbody>
              </table>
            </div>
            {r.total.trips > trips.length && <p className="tm-muted" style={{ padding: "0 22px 16px", fontSize: 13 }}>Se ven las últimas {SHOWN} de {num(r.total.trips)}. El archivo CSV las trae todas.</p>}
          </div>
        </>
      )}
    </section>
  );
}
