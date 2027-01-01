import { officeTx } from "@/lib/lang";
import { createAdminClient } from "@/lib/supabase/admin";
import { createTaxi, toggleTaxiStatus } from "@/lib/actions";
import { Icon } from "@/components/brand";
import { SubmitButton } from "@/components/forms";
import type { Taxi, FareTier } from "@/lib/types";

export const dynamic = "force-dynamic";

const STALE_MS = 120_000;

export default async function FleetPage() {
  const tx = await officeTx();
  const supa = createAdminClient();
  const [{ data: taxis }, { data: tiers }, { data: positions }, { data: drivers }] = await Promise.all([
    supa.from("taxi").select("*").order("plate"),
    supa.from("fare_tier").select("*").order("sort_order"),
    supa.from("taxi_position").select("taxi_id, on_duty, available, updated_at"),
    supa.from("driver").select("id, name"),
  ]);
  const list = (taxis ?? []) as Taxi[];
  const tierList = (tiers ?? []) as FareTier[];
  const tierName = (id: string) => tierList.find((t) => t.id === id)?.name ?? "—";
  const driverName = (id: string | null) => (drivers ?? []).find((d) => d.id === id)?.name ?? null;
  const pos = new Map((positions ?? []).map((p) => [p.taxi_id, p]));
  // eslint-disable-next-line react-hooks/purity -- server page, rendered once per request
  const now = Date.now();

  function liveStatus(t: Taxi) {
    if (t.status !== "active") return <span className="tm-chip stop">{tx("Suspendido", "Suspended")}</span>;
    const p = pos.get(t.id);
    if (!p?.on_duty) return <span className="tm-chip">{tx("Fuera de servicio", "Off duty")}</span>;
    if (now - new Date(p.updated_at).getTime() > STALE_MS) return <span className="tm-chip">{tx("Sin señal", "No signal")}</span>;
    return p.available ? (
      <span className="tm-chip go"><span className="tm-dot live" />{tx(" Libre", " Free")}</span>
    ) : (
      <span className="tm-chip busy"><span className="tm-dot" />{tx(" En carrera", " On a ride")}</span>
    );
  }

  const suspended = list.filter((t) => t.status !== "active").length;

  return (
    <section>
      <div className="tm-page-head tm-in">
        <div>
          <h1 className="tm-h1">{tx("Taxis", "Taxis")}</h1>
          <p>
            {list.length === 0
              ? tx("Agrega los vehículos de tu flota y las categorías que atiende cada uno.", "Add your fleet's vehicles and the categories each one takes.")
              : tx(`${list.length - suspended} activo${list.length - suspended === 1 ? "" : "s"}${suspended ? tx(`, ${suspended} suspendido${suspended === 1 ? "" : "s"}`, `, ${suspended} suspended`) : ""}. Un taxi suspendido no puede empezar turno.`, `${list.length - suspended} active${suspended ? tx(`, ${suspended} suspendido${suspended === 1 ? "" : "s"}`, `, ${suspended} suspended`) : ""}. A suspended taxi can't start a shift.`)}
          </p>
        </div>
      </div>

      <details className="tm-add tm-in tm-in-1" open={list.length === 0} style={{ marginBottom: 16 }}>
        <summary>
          <span className="tm-btn"><Icon name="plus" size={17} />{tx(" Agregar taxi", " Add taxi")}</span>
        </summary>
        <div className="tm-add-body tm-card tm-card-pad" style={{ marginTop: 12 }}>
          <form action={createTaxi} style={{ display: "grid", gap: 16 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 12 }}>
              <label className="tm-field">
                <span>{tx("Placa *", "Plate *")}</span>
                <input className="tm-input mono" name="plate" placeholder="GBA-1024" required style={{ textTransform: "uppercase" }} />
              </label>
              <label className="tm-field"><span>{tx("Marca", "Make")}</span><input className="tm-input" name="make" placeholder="Hyundai" /></label>
              <label className="tm-field"><span>{tx("Modelo", "Model")}</span><input className="tm-input" name="model" placeholder="Accent" /></label>
              <label className="tm-field"><span>{tx("Color", "Colour")}</span><input className="tm-input" name="color" placeholder={tx("Amarillo", "Yellow")} /></label>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 16 }}>
              <div className="tm-field">
                <span>{tx("Puede atender estas categorías", "Can take these categories")}</span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {tierList.map((t, i) => (
                    <label key={t.id} className="tm-check-pill">
                      <input type="checkbox" name="allowed_tiers" value={t.id} defaultChecked={i === 0} /> {t.name}
                    </label>
                  ))}
                </div>
                <small>{tx("Quien pide una categoría solo recibe taxis que la atienden.", "Whoever asks for a category only gets taxis that take it.")}</small>
              </div>
              <label className="tm-field">
                <span>{tx("Foto ", "Photo ")}<small>{tx("(opcional)", "(optional)")}</small></span>
                <input className="tm-input" name="photo" type="file" accept="image/*" />
                <small>{tx("Ayuda al pasajero a reconocer el auto.", "Helps the passenger recognise the car.")}</small>
              </label>
            </div>
            <div><SubmitButton icon="plus" pending={tx("Agregando…", "Adding…")} done={tx("Taxi agregado", "Taxi added")}>{tx("Agregar taxi", "Add taxi")}</SubmitButton></div>
          </form>
        </div>
      </details>

      {list.length > 0 && (
        <div className="tm-card tm-in tm-in-2" style={{ overflow: "hidden" }}>
          <div className="tm-list">
            {list.map((t) => (
              <div
                key={t.id}
                className={`tm-row${t.status !== "active" ? " dim" : ""}`}
                style={{ gridTemplateColumns: "auto minmax(0,1.3fr) minmax(0,1fr) auto auto" }}
              >
                {t.photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.photo_url} alt="" width={44} height={44} style={{ borderRadius: 12, objectFit: "cover" }} />
                ) : (
                  <span className="tm-tile ink" style={{ width: 44, height: 44 }}><Icon name="taxi" size={21} /></span>
                )}
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <span className="tm-plate">{t.plate}</span>
                    <span style={{ fontWeight: 600, fontSize: 14 }}>{[t.make, t.model].filter(Boolean).join(" ") || "—"}</span>
                  </div>
                  <div className="tm-muted" style={{ fontSize: 12.5, marginTop: 5 }}>
                    {[t.color, driverName(t.current_driver_id) && tx(`Lo maneja ${driverName(t.current_driver_id)}`, `Driven by ${driverName(t.current_driver_id)}`)].filter(Boolean).join(" · ") || "\u00a0"}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {(t.allowed_tiers ?? []).length === 0 ? (
                    <span className="tm-muted" style={{ fontSize: 12.5 }}>{tx("Sin categorías", "No categories")}</span>
                  ) : (
                    t.allowed_tiers.map((id) => <span key={id} className="tm-chip yellow">{tierName(id)}</span>)
                  )}
                </div>
                {liveStatus(t)}
                <form action={toggleTaxiStatus}>
                  <input type="hidden" name="id" value={t.id} />
                  <input type="hidden" name="status" value={t.status} />
                  {t.status === "active" ? (
                    <SubmitButton ghost className="danger" icon="pause" pending="…" done="">{tx("Suspender", "Suspend")}</SubmitButton>
                  ) : (
                    <SubmitButton ghost className="good" icon="play" pending="…" done="">{tx("Reactivar", "Reactivate")}</SubmitButton>
                  )}
                </form>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
