import { createAdminClient } from "@/lib/supabase/admin";
import { createDriver, toggleDriverStatus } from "@/lib/actions";
import PairingTool from "@/components/dashboard/PairingTool";
import { Avatar, Icon } from "@/components/brand";
import { SubmitButton } from "@/components/forms";
import type { Driver, Taxi } from "@/lib/types";

export const dynamic = "force-dynamic";

function ago(iso: string | null) {
  if (!iso) return null;
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 2) return "ahora mismo";
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 48) return `hace ${h} h`;
  return `hace ${Math.round(h / 24)} días`;
}

export default async function DriversPage() {
  const supa = createAdminClient();
  const [{ data: drivers }, { data: taxis }, { data: devices }] = await Promise.all([
    supa.from("driver").select("*").order("name"),
    supa.from("taxi").select("*").order("plate"),
    supa.from("device").select("driver_id, taxi_id, paired_at, last_seen_at").eq("kind", "driver").eq("revoked", false),
  ]);
  const list = (drivers ?? []) as Driver[];
  const taxiList = (taxis ?? []) as Taxi[];
  const phoneOf = new Map<string, { taxi_id: string | null; paired_at: string; last_seen_at: string | null }>();
  for (const d of devices ?? []) if (d.driver_id) phoneOf.set(d.driver_id, d);
  const plate = (id: string | null) => taxiList.find((t) => t.id === id)?.plate ?? null;

  const activeDrivers = list.filter((d) => d.status === "active").map((d) => ({ id: d.id, label: d.name }));
  const activeTaxis = taxiList
    .filter((t) => t.status === "active")
    .map((t) => ({ id: t.id, label: `${t.plate}${t.model ? " · " + t.model : ""}` }));

  return (
    <section>
      <div className="tm-page-head tm-in">
        <div>
          <h1 className="tm-h1">Conductores</h1>
          <p>
            {list.length === 0
              ? "Agrega a tus conductores y vincula el teléfono de cada uno con un código QR."
              : `${list.length} conductor${list.length === 1 ? "" : "es"}, ${phoneOf.size} con teléfono vinculado.`}
          </p>
        </div>
        <a href="#pair" className="tm-btn-ghost"><Icon name="qr" size={16} /> Vincular un teléfono</a>
      </div>

      <details className="tm-add tm-in tm-in-1" open={list.length === 0} style={{ marginBottom: 16 }}>
        <summary>
          <span className="tm-btn"><Icon name="plus" size={17} /> Agregar conductor</span>
        </summary>
        <div className="tm-add-body tm-card tm-card-pad" style={{ marginTop: 12 }}>
          <form action={createDriver} style={{ display: "grid", gap: 16 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 12 }}>
              <label className="tm-field"><span>Nombre completo *</span><input className="tm-input" name="name" placeholder="Carla Mendoza" required /></label>
              <label className="tm-field"><span>Licencia</span><input className="tm-input mono" name="licence_no" placeholder="G-482211" /></label>
              <label className="tm-field"><span>Teléfono</span><input className="tm-input" name="phone" type="tel" placeholder="0991 234 567" /></label>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 12 }}>
              <label className="tm-field">
                <span>Cuenta para cobros <small>(opcional)</small></span>
                <input className="tm-input" name="payment_account_label" placeholder="Banco Pichincha · 2200…" />
                <small>La ven los pasajeros que pagan con QR, cuando el pago va a cada conductor.</small>
              </label>
              <label className="tm-field">
                <span>Foto <small>(opcional)</small></span>
                <input className="tm-input" name="photo" type="file" accept="image/*" />
                <small>Los pasajeros la ven cuando su taxi va en camino.</small>
              </label>
            </div>
            <div><SubmitButton icon="plus" pending="Agregando…" done="Conductor agregado">Agregar conductor</SubmitButton></div>
          </form>
        </div>
      </details>

      {list.length > 0 && (
        <div className="tm-card tm-in tm-in-2" style={{ overflow: "hidden" }}>
          <div className="tm-list">
            {list.map((d) => {
              const phone = phoneOf.get(d.id);
              return (
                <div
                  key={d.id}
                  className={`tm-row${d.status !== "active" ? " dim" : ""}`}
                  style={{ gridTemplateColumns: "auto minmax(0,1.2fr) minmax(0,1fr) auto auto" }}
                >
                  <Avatar name={d.name} src={d.photo_url} size={42} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 650, fontSize: 15 }}>{d.name}</div>
                    <div className="tm-muted" style={{ fontSize: 12.5, marginTop: 3 }}>
                      {[d.licence_no && <span key="l" className="mono">{d.licence_no}</span>, d.phone].filter(Boolean).map((x, i) => (
                        <span key={i}>{i > 0 && " · "}{x}</span>
                      ))}
                      {!d.licence_no && !d.phone && "Sin licencia ni teléfono registrados"}
                    </div>
                  </div>
                  <div style={{ fontSize: 13 }}>
                    {phone ? (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                        <span className="tm-tile go" style={{ width: 30, height: 30, borderRadius: 9 }}><Icon name="phone" size={15} /></span>
                        <span>
                          <span style={{ display: "block", fontWeight: 600 }}>
                            Teléfono vinculado{plate(phone.taxi_id) ? <> · <span className="mono">{plate(phone.taxi_id)}</span></> : null}
                          </span>
                          <span className="tm-muted" style={{ fontSize: 12 }}>Visto {ago(phone.last_seen_at ?? phone.paired_at)}</span>
                        </span>
                      </span>
                    ) : (
                      <span className="tm-muted" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                        <span className="tm-tile" style={{ width: 30, height: 30, borderRadius: 9, background: "#efece5" }}><Icon name="phone" size={15} /></span>
                        Sin teléfono
                      </span>
                    )}
                  </div>
                  {d.status === "active" ? <span className="tm-chip go">Activo</span> : <span className="tm-chip stop">Suspendido</span>}
                  <form action={toggleDriverStatus}>
                    <input type="hidden" name="id" value={d.id} />
                    <input type="hidden" name="status" value={d.status} />
                    {d.status === "active" ? (
                      <SubmitButton ghost className="danger" icon="pause" pending="…" done="">Suspender</SubmitButton>
                    ) : (
                      <SubmitButton ghost className="good" icon="play" pending="…" done="">Reactivar</SubmitButton>
                    )}
                  </form>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div id="pair" className="tm-card tm-in tm-in-3" style={{ marginTop: 18, overflow: "hidden", scrollMarginTop: 20 }}>
        <div className="tm-card-pad" style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
          <span className="tm-tile ink"><Icon name="qr" size={20} /></span>
          <div>
            <h2 className="tm-h2">Vincular el teléfono de un conductor</h2>
            <p className="tm-muted" style={{ margin: "4px 0 0", fontSize: 14, lineHeight: 1.5 }}>
              Elige quién maneja qué taxi y pídele que escanee el código en la app <strong>Taximeter Conductor</strong>. El código sirve una sola vez y vence en unos minutos.
            </p>
          </div>
        </div>
        <div style={{ padding: "0 22px 22px" }}>
          <PairingTool drivers={activeDrivers} taxis={activeTaxis} />
        </div>
      </div>
    </section>
  );
}
