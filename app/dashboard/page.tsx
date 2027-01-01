import { officeTx } from "@/lib/lang";
import type { Tx } from "@/lib/i18n";
import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { Avatar, Icon, type IconName } from "@/components/brand";

export const dynamic = "force-dynamic";

const STALE_MS = 120_000; // a taxi that hasn't reported in 2 minutes has lost signal

type TripRow = {
  id: string;
  status: string;
  started_at: string | null;
  ended_at: string | null;
  distance_m: number;
  fare_total: number;
  payment_method: string | null;
  driver: { name: string } | null;
  taxi: { plate: string } | null;
  fare_tier: { name: string } | null;
};

function dayIn(tz: string, d: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
function greeting(tx: Tx, tz: string) {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "numeric", hourCycle: "h23" }).format(new Date()));
  return h < 12 ? tx("Buenos días", "Good morning") : h < 19 ? tx("Buenas tardes", "Good afternoon") : tx("Buenas noches", "Good evening");
}
function timeIn(tx: Tx, tz: string, iso: string) {
  return new Intl.DateTimeFormat(tx("es-EC", "en-US"), { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

export default async function OverviewPage() {
  const tx = await officeTx();
  const supa = createAdminClient();
  // eslint-disable-next-line react-hooks/purity -- server page, rendered once per request
  const since = new Date(Date.now() - 36 * 3600_000).toISOString();
  const [company, positions, taxis, drivers, tiers, params, devices, trips] = await Promise.all([
    supa.from("company").select("name, timezone").limit(1).maybeSingle(),
    supa.from("taxi_position").select("taxi_id, on_duty, available, updated_at"),
    supa.from("taxi").select("id, status"),
    supa.from("driver").select("id, status"),
    supa.from("fare_tier").select("id"),
    supa.from("fare_parameter").select("key, amount"),
    supa.from("device").select("id").eq("kind", "driver").eq("revoked", false),
    supa
      .from("trip")
      .select("id, status, started_at, ended_at, distance_m, fare_total, payment_method, driver(name), taxi(plate), fare_tier(name)")
      .or(`status.eq.active,ended_at.gte.${since}`)
      .order("started_at", { ascending: false })
      .limit(40),
  ]);

  const tz = company.data?.timezone || "America/Guayaquil";
  const companyName = company.data?.name ?? tx("tu empresa", "your company");
  // eslint-disable-next-line react-hooks/purity -- server page, rendered once per request
  const now = Date.now();
  const onDuty = (positions.data ?? []).filter((p) => p.on_duty);
  const live = onDuty.filter((p) => now - new Date(p.updated_at).getTime() < STALE_MS);
  const available = live.filter((p) => p.available);
  const tripList = (trips.data ?? []) as unknown as TripRow[];
  const active = tripList.filter((t) => t.status === "active");
  const today = dayIn(tz, new Date());
  const doneToday = tripList.filter((t) => t.status === "completed" && t.ended_at && dayIn(tz, new Date(t.ended_at)) === today);
  const takings = doneToday.reduce((s, t) => s + Number(t.fare_total || 0), 0);
  const kmToday = doneToday.reduce((s, t) => s + Number(t.distance_m || 0), 0) / 1000;
  const activeTaxis = (taxis.data ?? []).filter((t) => t.status === "active").length;
  const activeDrivers = (drivers.data ?? []).filter((d) => d.status === "active").length;

  const steps: { done: boolean; label: string; hint: string; href: string; icon: IconName }[] = [
    {
      done: !!company.data?.name && company.data.name !== "My Taxi Company",
      label: tx("Ponle nombre a tu empresa", "Name your company"),
      hint: tx("Los pasajeros lo ven al escanear tu QR.", "Passengers see it when they scan your QR."),
      href: "/dashboard/settings",
      icon: "settings",
    },
    {
      done: (tiers.data?.length ?? 0) > 0 && (params.data ?? []).some((p) => p.key === "per_km" && Number(p.amount) > 0),
      label: tx("Define tus tarifas", "Set your fares"),
      hint: tx("Cada valor que cobra el taxímetro, por categoría.", "Every amount the meter charges, by category."),
      href: "/dashboard/fares",
      icon: "fare",
    },
    { done: (taxis.data?.length ?? 0) > 0, label: tx("Agrega tus taxis", "Add your taxis"), hint: tx("Placa, vehículo y categorías que atiende.", "Plate, vehicle and the categories it takes."), href: "/dashboard/fleet", icon: "taxi" },
    { done: (drivers.data?.length ?? 0) > 0, label: tx("Agrega tus conductores", "Add your drivers"), hint: tx("Nombre, licencia y teléfono.", "Name, licence and phone."), href: "/dashboard/drivers", icon: "driver" },
    {
      done: (devices.data?.length ?? 0) > 0,
      label: tx("Vincula el teléfono de un conductor", "Link a driver's phone"),
      hint: tx("Un escaneo une el teléfono con un conductor y un taxi.", "One scan joins the phone to a driver and a taxi."),
      href: "/dashboard/drivers#pair",
      icon: "qr",
    },
  ];
  const stepsDone = steps.filter((s) => s.done).length;

  const stats: { label: string; value: string; sub: string; icon: IconName; tone: string; href: string }[] = [
    { label: tx("En servicio", "On duty"), value: String(live.length), sub: onDuty.length > live.length ? tx(`${onDuty.length - live.length} sin señal`, `${onDuty.length - live.length} with no signal`) : tx(`de ${activeTaxis} taxis`, `of ${activeTaxis} taxis`), icon: "signal", tone: "yellow", href: "/dashboard/map" },
    { label: tx("Libres ahora", "Free now"), value: String(available.length), sub: tx("pueden tomar una carrera", "can take a ride"), icon: "taxi", tone: "go", href: "/dashboard/map" },
    { label: tx("En carrera", "On a ride"), value: String(active.length), sub: tx("con el taxímetro en marcha", "with the meter running"), icon: "route", tone: "busy", href: "/dashboard/map" },
    { label: tx("Total de hoy", "Today's total"), value: `$${takings.toFixed(2)}`, sub: tx(`${doneToday.length} carrera${doneToday.length === 1 ? "" : "s"} · ${kmToday.toFixed(1)} km`, `${doneToday.length} ride${doneToday.length === 1 ? "" : "s"} · ${kmToday.toFixed(1)} km`), icon: "cash", tone: "ink", href: "/dashboard/reports" },
  ];

  return (
    <section>
      <div className="tm-page-head tm-in">
        <div>
          <div className="tm-eyebrow">{companyName}</div>
          <h1 className="tm-h1" style={{ marginTop: 6 }}>{greeting(tx, tz)} 👋</h1>
          <p>
            {live.length === 0
              ? tx("Ahora no hay taxis en servicio. Aparecen aquí cuando un conductor empieza su turno.", "No taxis on duty right now. They appear here when a driver starts their shift.")
              : tx(`${live.length} taxi${live.length === 1 ? "" : "s"} en servicio, ${available.length} libre${available.length === 1 ? "" : "s"}.`, `${live.length} taxi${live.length === 1 ? "" : "s"} on duty, ${available.length} free.`)}
          </p>
        </div>
        <Link href="/dashboard/map" className="tm-btn">
          <Icon name="map" size={17} />{tx(" Abrir el mapa", " Open the map")}
        </Link>
      </div>

      <div className="tm-stats">
        {stats.map((s, i) => (
          <Link key={s.label} href={s.href} className={`tm-card tm-card-pad tm-lift tm-in tm-in-${i + 1}`} style={{ textDecoration: "none" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: 13.5, fontWeight: 650, color: "#3d414a" }}>{s.label}</span>
              <span className={`tm-tile ${s.tone}`} style={{ width: 34, height: 34, borderRadius: 10 }}>
                <Icon name={s.icon} size={17} />
              </span>
            </div>
            <div className="tm-meter" style={{ fontSize: 36, marginTop: 10, lineHeight: 1 }}>{s.value}</div>
            <div className="tm-muted" style={{ fontSize: 12.5, marginTop: 8 }}>{s.sub}</div>
          </Link>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: stepsDone < steps.length ? "minmax(0, 1.5fr) minmax(280px, 1fr)" : "1fr", gap: 16, marginTop: 18 }} className="tm-overview-grid">
        <div className="tm-card tm-in tm-in-3" style={{ overflow: "hidden" }}>
          <div className="tm-card-pad" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: 12 }}>
            <h2 className="tm-h2">{tx("Carreras de hoy", "Today's rides")}</h2>
            <span className="tm-muted" style={{ fontSize: 13 }}>{activeDrivers}{tx(" conductor", " driver")}{activeDrivers === 1 ? tx(" activo", " active") : tx("es activos", "s active")}</span>
          </div>
          {active.length + doneToday.length === 0 ? (
            <div style={{ padding: "26px 22px 30px", textAlign: "center" }}>
              <div className="tm-tile yellow" style={{ margin: "0 auto 10px" }}><Icon name="route" /></div>
              <div style={{ fontWeight: 650 }}>{tx("Todavía no hay carreras hoy", "No rides yet today")}</div>
              <div className="tm-muted" style={{ fontSize: 13.5, marginTop: 4 }}>{tx("Aparecen aquí cuando un conductor enciende el taxímetro.", "They appear here when a driver turns on the meter.")}</div>
            </div>
          ) : (
            <div className="tm-list">
              {[...active, ...doneToday].slice(0, 8).map((t) => (
                <div key={t.id} className="tm-row" style={{ gridTemplateColumns: "auto minmax(0,1fr) auto auto" }}>
                  <Avatar name={t.driver?.name ?? "Driver"} size={34} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 650, fontSize: 14.5 }}>{t.driver?.name ?? tx("Conductor desconocido", "Unknown driver")}</div>
                    <div className="tm-muted" style={{ fontSize: 12.5, display: "flex", gap: 8, alignItems: "center", marginTop: 2 }}>
                      {t.taxi?.plate && <span className="mono">{t.taxi.plate}</span>}
                      <span>· {t.fare_tier?.name ?? "—"}</span>
                      {t.started_at && <span>· {timeIn(tx, tz, t.started_at)}</span>}
                    </div>
                  </div>
                  {t.status === "active" ? (
                    <span className="tm-chip busy"><span className="tm-dot live" />{tx(" En carrera", " On a ride")}</span>
                  ) : (
                    <span className="tm-chip">{t.payment_method === "qr" ? "QR" : t.payment_method === "cash" ? tx("Efectivo", "Cash") : tx("Terminada", "Finished")}</span>
                  )}
                  <span className="tm-meter" style={{ fontSize: 16, minWidth: 64, textAlign: "right" }}>
                    {t.status === "active" ? `${(Number(t.distance_m) / 1000).toFixed(1)} km` : `$${Number(t.fare_total).toFixed(2)}`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {stepsDone < steps.length && (
          <div className="tm-card tm-in tm-in-4" style={{ overflow: "hidden" }}>
            <div className="tm-card-pad" style={{ paddingBottom: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <h2 className="tm-h2">{tx("Primeros pasos", "Getting started")}</h2>
                <span className="tm-meter tm-muted" style={{ fontSize: 13 }}>{stepsDone}/{steps.length}</span>
              </div>
              <div style={{ height: 6, borderRadius: 99, background: "#efece5", marginTop: 12, overflow: "hidden" }}>
                <div style={{ width: `${(stepsDone / steps.length) * 100}%`, height: "100%", background: "var(--accent)", borderRadius: 99 }} />
              </div>
            </div>
            <div style={{ padding: "8px 10px 12px" }}>
              {steps.map((s) => (
                <Link
                  key={s.label}
                  href={s.href}
                  className="tm-step"
                  style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 12px", borderRadius: 11, textDecoration: "none", opacity: s.done ? 0.55 : 1 }}
                >
                  <span
                    style={{
                      width: 24, height: 24, borderRadius: 99, display: "grid", placeItems: "center", flex: "none",
                      background: s.done ? "var(--go)" : "transparent", color: "#fff",
                      border: s.done ? "0" : "2px solid #d6cfc0",
                    }}
                  >
                    {s.done && <Icon name="check" size={14} stroke={3} />}
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontWeight: 650, fontSize: 14, textDecoration: s.done ? "line-through" : "none" }}>{s.label}</span>
                    {!s.done && <span className="tm-muted" style={{ display: "block", fontSize: 12.5, marginTop: 1 }}>{s.hint}</span>}
                  </span>
                  {!s.done && <span className="tm-muted"><Icon name="arrow" size={16} /></span>}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
