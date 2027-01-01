"use client";

import { useTx } from "@/components/lang";
import type { Tx } from "@/lib/i18n";
import { useState } from "react";
import { saveTier } from "@/lib/actions";
import { Icon } from "@/components/brand";
import { SubmitButton } from "@/components/forms";

export type FareValues = Record<
  "flagfall" | "per_km" | "per_min_wait" | "night_surcharge" | "booking_fee" | "minimum_fare",
  number
>;

const FIELDS = (tx: Tx): { key: keyof FareValues; label: string; hint: string; unit?: string }[] => [
  { key: "flagfall", label: tx("Arranque", "Starting fare"), hint: tx("Se cobra al encender el taxímetro", "Charged when the meter starts") },
  { key: "per_km", label: tx("Por km", "Per km"), hint: tx("Por cada kilómetro recorrido", "For every kilometre travelled"), unit: "/ km" },
  { key: "per_min_wait", label: tx("Espera", "Waiting"), hint: tx("Por minuto en tráfico o detenido", "Per minute in traffic or stopped"), unit: "/ min" },
  { key: "minimum_fare", label: tx("Carrera mínima", "Minimum fare"), hint: tx("Ninguna carrera cuesta menos", "No ride costs less") },
  { key: "booking_fee", label: tx("Recargo por pedido", "Ordering charge"), hint: tx("Se suma si se pidió por la app", "Added if it was ordered in the app") },
  { key: "night_surcharge", label: tx("Recargo nocturno", "Night charge"), hint: tx("Se suma en la noche", "Added at night") },
];

/** The same formula the driver app's meter uses (docs/fleet-and-fares.md). */
function quote(tx: Tx, f: FareValues, km: number, waitMin: number, booked: boolean, night: boolean, billWait: boolean) {
  const parts = [
    { label: tx("Arranque", "Starting fare"), v: f.flagfall },
    { label: `${km} km`, v: f.per_km * km },
    ...(billWait ? [{ label: tx(`${waitMin} min de espera`, `${waitMin} min waiting`), v: f.per_min_wait * waitMin }] : []),
    ...(booked ? [{ label: tx("Recargo por pedido", "Ordering charge"), v: f.booking_fee }] : []),
    ...(night ? [{ label: "Night", v: f.night_surcharge }] : []),
  ];
  const sum = parts.reduce((s, p) => s + p.v, 0);
  const total = Math.max(sum, f.minimum_fare);
  return { parts, total, floored: total > sum };
}

export default function FareTierForm({
  tierId,
  name,
  description,
  values,
  billWait,
  index,
}: {
  tierId: string;
  name: string;
  description: string | null;
  values: FareValues;
  billWait: boolean;
  index: number;
}) {
  const tx = useTx();
  const [raw, setRaw] = useState<Record<keyof FareValues, string>>(
    () => Object.fromEntries(Object.entries(values).map(([k, v]) => [k, Number(v).toFixed(2)])) as Record<keyof FareValues, string>
  );
  const f = Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [k, Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0])
  ) as FareValues;
  const [km, setKm] = useState(5);
  const [wait, setWait] = useState(3);
  const [booked, setBooked] = useState(false);
  const [night, setNight] = useState(false);
  const q = quote(tx, f, km, wait, booked, night, billWait);

  return (
    <form action={saveTier} className={`tm-card tm-in tm-in-${Math.min(index + 1, 5)}`} style={{ overflow: "hidden" }}>
      <input type="hidden" name="tier_id" value={tierId} />
      <div className="tm-fare-grid">
        <div style={{ padding: "20px 22px 22px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1.6fr)", gap: 12, marginBottom: 18 }}>
            <label className="tm-field">
              <span>{tx("Nombre de la categoría", "Category name")}</span>
              <input className="tm-input" name="name" defaultValue={name} required style={{ fontWeight: 700 }} />
            </label>
            <label className="tm-field">
              <span>{tx("Descripción", "Description")}</span>
              <input className="tm-input" name="description" defaultValue={description ?? ""} placeholder={tx("Qué recibe el pasajero", "What the passenger gets")} />
            </label>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 14 }}>
            {FIELDS(tx).map((fl) => {
              const off = fl.key === "per_min_wait" && !billWait;
              return (
                <label key={fl.key} className="tm-field" style={{ opacity: off ? 0.5 : 1 }}>
                  <span>{fl.label} {fl.unit && <small>{fl.unit}</small>}</span>
                  <span className="tm-money">
                    <input
                      className="tm-input"
                      name={fl.key}
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      value={raw[fl.key]}
                      onChange={(e) => setRaw({ ...raw, [fl.key]: e.target.value })}
                    />
                  </span>
                  <small>{off ? tx("La espera no se cobra (Ajustes)", "Waiting isn't charged (Settings)") : fl.hint}</small>
                </label>
              );
            })}
          </div>
          <div style={{ marginTop: 20 }}>
            <SubmitButton icon="check" done={tx(`${name}: guardado. Los teléfonos lo reciben al conectarse`, `${name}: saved. Phones get it when they connect`)}>{tx("Guardar ", "Save ")}{name}</SubmitButton>
          </div>
        </div>

        {/* the meter preview */}
        <div className="tm-stage tm-fare-meter">
          <div style={{ position: "relative", zIndex: 1 }}>
            <div className="tm-eyebrow" style={{ color: "var(--street-muted)" }}>{tx("Prueba una carrera", "Try a ride")}</div>
            <div className="tm-meter" style={{ fontSize: 46, color: "var(--accent)", margin: "6px 0 2px", textShadow: "0 0 22px rgba(245,179,1,.45)" }}>
              ${q.total.toFixed(2)}
            </div>
            <div style={{ fontSize: 12.5, color: "var(--street-muted)", minHeight: 18 }}>
              {q.floored ? tx("Se aplica la carrera mínima", "The minimum fare applies") : `${name}, ${km} km`}
            </div>

            <div style={{ display: "grid", gap: 12, marginTop: 16 }}>
              <label style={{ display: "grid", gap: 4, fontSize: 12.5 }}>
                <span style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>{tx("Distancia", "Distance")}</span><span className="mono">{km} km</span>
                </span>
                <input type="range" min={0.5} max={30} step={0.5} value={km} onChange={(e) => setKm(Number(e.target.value))} />
              </label>
              {billWait && (
                <label style={{ display: "grid", gap: 4, fontSize: 12.5 }}>
                  <span style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>{tx("Espera", "Waiting")}</span><span className="mono">{wait} min</span>
                  </span>
                  <input type="range" min={0} max={30} step={1} value={wait} onChange={(e) => setWait(Number(e.target.value))} />
                </label>
              )}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" className={`tm-toggle${booked ? " on" : ""}`} onClick={() => setBooked(!booked)}>
                  <Icon name="phone" size={14} />{tx(" Pedida por la app", " Ordered in the app")}
                </button>
                <button type="button" className={`tm-toggle${night ? " on" : ""}`} onClick={() => setNight(!night)}>
                  <Icon name="clock" size={14} />{tx(" De noche", " At night")}
                </button>
              </div>
            </div>

            <div style={{ marginTop: 16, borderTop: "1px dashed var(--asphalt-line)", paddingTop: 12, display: "grid", gap: 5 }}>
              {q.parts.map((p) => (
                <div key={p.label} style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: "var(--street-muted)" }}>
                  <span>{p.label}</span><span className="mono">${p.v.toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
