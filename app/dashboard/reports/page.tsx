import { officeTx } from "@/lib/lang";
import type { Tx } from "@/lib/i18n";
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
const shortDay = (tx: Tx, day: string) => new Intl.DateTimeFormat(tx("es-EC", "en-US"), { timeZone: "UTC", day: "numeric", month: "short" }).format(new Date(`${day}T00:00:00Z`));
const SHOWN = 50;

/** Columns with a hover label; the same numbers are in the table under the chart. */
async function Columns({ label, unit, data }: { label: string; unit: string; data: { key: string; tick: string; value: number; text: string }[] }) {
  const tx = await officeTx();
  const max = Math.max(...data.map((d) => d.value), 0);
  const step = Math.ceil(data.length / 8);
  return (
    <figure className="tm-chart">
      <figcaption><b>{label}</b><span>{max > 0 ? tx(`Máximo: ${data.find((d) => d.value === max)!.text}`, `Most: ${data.find((d) => d.value === max)!.text}`) : tx("Sin carreras", "No rides")}</span></figcaption>
      <div className="tm-cols" aria-hidden>
        {data.map((d, i) => (
          <div key={d.key} className="tm-col" title={`${d.tick}: ${d.text}`}>
            <span className="tm-col-track"><i style={{ height: max ? `${(d.value / max) * 100}%` : 0 }} /></span>
            <small>{i % step === 0 ? d.tick : ""}</small>
          </div>
        ))}
      </div>
      <details>
        <summary>{tx("Ver los números", "See the numbers")}</summary>
        <table className="tm-table"><thead><tr><th>{label}</th><th>{unit}</th></tr></thead>
          <tbody>{data.filter((d) => d.value > 0).map((d) => <tr key={d.key}><td>{d.tick}</td><td>{d.text}</td></tr>)}</tbody></table>
      </details>
    </figure>
  );
}

async function Table({ title, first, rows, avatar }: { title: string; first: string; rows: Group[]; avatar?: boolean }) {
  const tx = await officeTx();
  return (
    <div className="tm-card" style={{ overflow: "hidden" }}>
      <h2 className="tm-h2" style={{ padding: "18px 22px 10px" }}>{title}</h2>
      <div className="tm-scroll">
        <table className="tm-table">
          <thead><tr><th>{first}</th><th>{tx("Carreras", "Rides")}</th><th>{tx("Total", "Total")}</th><th>{tx("Efectivo", "Cash")}</th><th>QR</th><th>{tx("Sin pagar", "Unpaid")}</th><th>{tx("Km", "Km")}</th><th>{tx("Por km", "Per km")}</th></tr></thead>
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

/** The names of the periods (lib/reports.ts knows their days). */
const presetName = (tx: Tx, id: string) => ({ hoy: tx("Hoy", "Today"), ayer: tx("Ayer", "Yesterday"), semana: tx("Esta semana", "This week"), mes: tx("Este mes", "This month"), "mes-pasado": tx("Mes pasado", "Last month") })[id] ?? id;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const tx = await officeTx();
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
  const range = from === to ? shortDay(tx, from) : `${shortDay(tx, from)} – ${shortDay(tx, to)}`;

  // Every day of the period, also the ones without trips; by month when it's long.
  const byDay = new Map((r?.days ?? []).map((d) => [d.key, d]));
  const cols: { key: string; tick: string; value: number; text: string }[] = [];
  const long = addDays(from, 62) < to;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const v = Number(byDay.get(d)?.takings ?? 0);
    const key = long ? d.slice(0, 7) : d;
    const last = cols[cols.length - 1];
    if (last?.key === key) last.value += v;
    else cols.push({ key, value: v, text: "", tick: long ? new Intl.DateTimeFormat(tx("es-EC", "en-US"), { timeZone: "UTC", month: "short", year: "2-digit" }).format(new Date(`${d}T00:00:00Z`)) : shortDay(tx, d) });
  }
  for (const c of cols) c.text = usd(c.value);
  const byHour = new Map((r?.hours ?? []).map((h) => [h.key, h.trips]));
  const hours = Array.from({ length: 24 }, (_, h) => {
    const v = byHour.get(h) ?? 0;
    return { key: String(h), tick: `${h}h`, value: v, text: tx(`${v} carrera${v === 1 ? "" : "s"}`, `${v} ride${v === 1 ? "" : "s"}`) };
  });
  const when = new Intl.DateTimeFormat(tx("es-EC", "en-US"), { timeZone: tz, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

  return (
    <section style={{ display: "grid", gap: 18 }}>
      <div className="tm-page-head tm-in" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="tm-h1">{tx("Reportes", "Reports")}</h1>
          <p>{tx("Lo que cobró cada conductor y cada taxi, en los días que elijas.", "What each driver and each taxi took, on the days you choose.")}</p>
        </div>
        {r && r.total.trips > 0 && (
          <a className="tm-btn" href={`/api/fleet/trips?from=${from}&to=${to}`} download>
            <Icon name="report" size={16} />{tx(" Descargar para Excel (CSV)", " Download for Excel (CSV)")}
          </a>
        )}
      </div>

      <div className="tm-filter">
        <nav aria-label={tx("Período", "Period")}>
          {presets(today).map((p) => (
            <Link key={p.id} href={`/dashboard/reports?from=${p.from}&to=${p.to}`} aria-current={preset === p.id ? "true" : undefined}
              className={`tm-btn-ghost${preset === p.id ? " on" : ""}`}>{presetName(tx, p.id)}</Link>
          ))}
        </nav>
        <form key={`${from}${to}`}>
          <label>{tx("Desde ", "From ")}<input className="tm-input" type="date" name="from" defaultValue={from} max={today} required /></label>
          <label>{tx("Hasta ", "To ")}<input className="tm-input" type="date" name="to" defaultValue={to} max={today} required /></label>
          <button className="tm-btn-ghost">{tx("Ver", "Show")}</button>
        </form>
      </div>

      {error || !r ? (
        <div className="tm-card tm-card-pad" role="alert">
          <b>{tx("No se pudo hacer el reporte.", "The report couldn't be made.")}</b>
          <p className="tm-muted" style={{ margin: "6px 0 0" }}>{tx("Si acabas de actualizar, ejecuta ", "If you've just updated, run ")}<code>./taximeter update</code>{tx(" en el servidor y recarga la página.", " on the server and reload the page.")}</p>
        </div>
      ) : r.total.trips === 0 ? (
        <div className="tm-card tm-card-pad" style={{ textAlign: "center", padding: "46px 22px" }}>
          <b>{tx("No hay carreras terminadas (", "No finished rides (")}{range})</b>
          <p className="tm-muted" style={{ margin: "6px 0 0" }}>{tx("Elige otros días. Las carreras aparecen aquí cuando el conductor apaga el taxímetro.", "Choose other days. Rides appear here when the driver turns off the meter.")}</p>
        </div>
      ) : (
        <>
          <div className="tm-stats">
            <div className="tm-card tm-card-pad"><span>{tx("Cobrado y por cobrar", "Collected and to collect")}</span><b>{usd(r.total.takings)}</b><small>{num(r.total.trips)}{tx(" carrera", " ride")}{r.total.trips === 1 ? "" : "s"} · {range}</small></div>
            <div className="tm-card tm-card-pad"><span>{tx("Efectivo", "Cash")}</span><b>{usd(r.total.cash)}</b><small>QR: {usd(r.total.qr)}</small></div>
            <div className="tm-card tm-card-pad"><span>{tx("Sin pagar", "Unpaid")}</span><b className={Number(r.total.unpaid) > 0 ? "warn" : ""}>{usd(r.total.unpaid)}</b><small>{tx("carreras sin pago confirmado", "rides with payment not confirmed")}</small></div>
            <div className="tm-card tm-card-pad"><span>{tx("Km con pasajero", "Km with a passenger")}</span><b>{num(r.total.km)}</b><small>{num(r.total.hours, 1)}{tx(" h de carrera, ", " h of rides, ")}{num(r.total.wait_hours, 1)}{tx(" h en espera", " h waiting")}</small></div>
          </div>
          <div className="tm-two">
            {cols.length > 1 && <div className="tm-card tm-card-pad"><Columns label={long ? tx("Total por mes", "Total by month") : tx("Total por día", "Total by day")} unit={tx("Total", "Total")} data={cols} /></div>}
            <div className="tm-card tm-card-pad"><Columns label={tx("Carreras por hora de inicio", "Rides by starting hour")} unit={tx("Carreras", "Rides")} data={hours} /></div>
          </div>
          <Table title={tx("Por conductor", "By driver")} first={tx("Conductor", "Driver")} rows={r.drivers} avatar />
          <Table title={tx("Por taxi", "By taxi")} first={tx("Placa", "Plate")} rows={r.taxis} />
          <Table title={tx("Por categoría", "By category")} first={tx("Categoría", "Category")} rows={r.tiers} />
          <div className="tm-card" style={{ overflow: "hidden" }}>
            <h2 className="tm-h2" style={{ padding: "18px 22px 10px" }}>{tx("Carreras", "Rides")}</h2>
            <div className="tm-scroll">
              <table className="tm-table text">
                <thead><tr><th>{tx("Fin", "End")}</th><th>{tx("Conductor", "Driver")}</th><th>{tx("Placa", "Plate")}</th><th>{tx("Categoría", "Category")}</th><th>{tx("Pago", "Payment")}</th><th>{tx("Km", "Km")}</th><th>{tx("Total", "Total")}</th></tr></thead>
                <tbody>{trips.map((t) => (
                  <tr key={t.id}>
                    <td>{when.format(new Date(t.ended_at))}</td><td>{t.driver?.name ?? "–"}</td><td>{t.taxi?.plate ?? "–"}</td><td>{t.tier_name ?? "–"}</td>
                    <td>{t.settlement_status !== "settled" ? <span className="tm-chip stop">{tx("Sin pagar", "Unpaid")}</span> : t.payment_method === "qr" ? "QR" : tx("Efectivo", "Cash")}</td>
                    <td>{num(t.distance_m / 1000, 1)}</td><td><b>{usd(t.fare_total)}</b></td>
                  </tr>))}</tbody>
              </table>
            </div>
            {r.total.trips > trips.length && <p className="tm-muted" style={{ padding: "0 22px 16px", fontSize: 13 }}>{tx("Se ven las últimas ", "Showing the last ")}{SHOWN}{tx(" de ", " of ")}{num(r.total.trips)}{tx(". El archivo CSV las trae todas.", ". The CSV file has them all.")}</p>}
          </div>
        </>
      )}
    </section>
  );
}
