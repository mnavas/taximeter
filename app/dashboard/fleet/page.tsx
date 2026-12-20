import { createAdminClient } from "@/lib/supabase/admin";
import { createTaxi, toggleTaxiStatus } from "@/lib/actions";
import { Icon } from "@/components/brand";
import { SubmitButton } from "@/components/forms";
import type { Taxi, FareTier } from "@/lib/types";

export const dynamic = "force-dynamic";

const STALE_MS = 120_000;

export default async function FleetPage() {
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
    if (t.status !== "active") return <span className="tm-chip stop">Suspended</span>;
    const p = pos.get(t.id);
    if (!p?.on_duty) return <span className="tm-chip">Off duty</span>;
    if (now - new Date(p.updated_at).getTime() > STALE_MS) return <span className="tm-chip">No signal</span>;
    return p.available ? (
      <span className="tm-chip go"><span className="tm-dot live" /> Free</span>
    ) : (
      <span className="tm-chip busy"><span className="tm-dot" /> On a trip</span>
    );
  }

  const suspended = list.filter((t) => t.status !== "active").length;

  return (
    <section>
      <div className="tm-page-head tm-in">
        <div>
          <h1 className="tm-h1">Taxis</h1>
          <p>
            {list.length === 0
              ? "Add the vehicles in your fleet and the fare tiers each may serve."
              : `${list.length - suspended} in service${suspended ? `, ${suspended} suspended` : ""}. Suspended taxis can't start a shift.`}
          </p>
        </div>
      </div>

      <details className="tm-add tm-in tm-in-1" open={list.length === 0} style={{ marginBottom: 16 }}>
        <summary>
          <span className="tm-btn"><Icon name="plus" size={17} /> Add a taxi</span>
        </summary>
        <div className="tm-add-body tm-card tm-card-pad" style={{ marginTop: 12 }}>
          <form action={createTaxi} style={{ display: "grid", gap: 16 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 12 }}>
              <label className="tm-field">
                <span>Plate *</span>
                <input className="tm-input mono" name="plate" placeholder="GBA-1024" required style={{ textTransform: "uppercase" }} />
              </label>
              <label className="tm-field"><span>Make</span><input className="tm-input" name="make" placeholder="Hyundai" /></label>
              <label className="tm-field"><span>Model</span><input className="tm-input" name="model" placeholder="Accent" /></label>
              <label className="tm-field"><span>Colour</span><input className="tm-input" name="color" placeholder="Yellow" /></label>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 16 }}>
              <div className="tm-field">
                <span>Can serve these tiers</span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {tierList.map((t, i) => (
                    <label key={t.id} className="tm-check-pill">
                      <input type="checkbox" name="allowed_tiers" value={t.id} defaultChecked={i === 0} /> {t.name}
                    </label>
                  ))}
                </div>
                <small>A rider asking for a tier only gets taxis that serve it.</small>
              </div>
              <label className="tm-field">
                <span>Photo <small>(optional)</small></span>
                <input className="tm-input" name="photo" type="file" accept="image/*" />
                <small>Helps riders recognise the car.</small>
              </label>
            </div>
            <div><SubmitButton icon="plus" pending="Adding…" done="Taxi added">Add taxi</SubmitButton></div>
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
                    {[t.color, driverName(t.current_driver_id) && `Driven by ${driverName(t.current_driver_id)}`].filter(Boolean).join(" · ") || "\u00a0"}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {(t.allowed_tiers ?? []).length === 0 ? (
                    <span className="tm-muted" style={{ fontSize: 12.5 }}>No tiers</span>
                  ) : (
                    t.allowed_tiers.map((id) => <span key={id} className="tm-chip yellow">{tierName(id)}</span>)
                  )}
                </div>
                {liveStatus(t)}
                <form action={toggleTaxiStatus}>
                  <input type="hidden" name="id" value={t.id} />
                  <input type="hidden" name="status" value={t.status} />
                  {t.status === "active" ? (
                    <SubmitButton ghost className="danger" icon="pause" pending="…" done="">Suspend</SubmitButton>
                  ) : (
                    <SubmitButton ghost className="good" icon="play" pending="…" done="">Reactivate</SubmitButton>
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
