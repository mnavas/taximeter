"use client";

import { useState } from "react";
import { saveTier } from "@/lib/actions";
import { Icon } from "@/components/brand";
import { SubmitButton } from "@/components/forms";

export type FareValues = Record<
  "flagfall" | "per_km" | "per_min_wait" | "night_surcharge" | "booking_fee" | "minimum_fare",
  number
>;

const FIELDS: { key: keyof FareValues; label: string; hint: string; unit?: string }[] = [
  { key: "flagfall", label: "Arranque", hint: "Se cobra al encender el taxímetro" },
  { key: "per_km", label: "Por km", hint: "Por cada kilómetro recorrido", unit: "/ km" },
  { key: "per_min_wait", label: "Espera", hint: "Por minuto en tráfico o detenido", unit: "/ min" },
  { key: "minimum_fare", label: "Carrera mínima", hint: "Ninguna carrera cuesta menos" },
  { key: "booking_fee", label: "Recargo por pedido", hint: "Se suma si se pidió por la app" },
  { key: "night_surcharge", label: "Recargo nocturno", hint: "Se suma en la noche" },
];

/** The same formula the driver app's meter uses (docs/fleet-and-fares.md). */
function quote(f: FareValues, km: number, waitMin: number, booked: boolean, night: boolean, billWait: boolean) {
  const parts = [
    { label: "Arranque", v: f.flagfall },
    { label: `${km} km`, v: f.per_km * km },
    ...(billWait ? [{ label: `${waitMin} min de espera`, v: f.per_min_wait * waitMin }] : []),
    ...(booked ? [{ label: "Recargo por pedido", v: f.booking_fee }] : []),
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
  const q = quote(f, km, wait, booked, night, billWait);

  return (
    <form action={saveTier} className={`tm-card tm-in tm-in-${Math.min(index + 1, 5)}`} style={{ overflow: "hidden" }}>
      <input type="hidden" name="tier_id" value={tierId} />
      <div className="tm-fare-grid">
        <div style={{ padding: "20px 22px 22px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1.6fr)", gap: 12, marginBottom: 18 }}>
            <label className="tm-field">
              <span>Nombre de la categoría</span>
              <input className="tm-input" name="name" defaultValue={name} required style={{ fontWeight: 700 }} />
            </label>
            <label className="tm-field">
              <span>Descripción</span>
              <input className="tm-input" name="description" defaultValue={description ?? ""} placeholder="Qué recibe el pasajero" />
            </label>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 14 }}>
            {FIELDS.map((fl) => {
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
                  <small>{off ? "La espera no se cobra (Ajustes)" : fl.hint}</small>
                </label>
              );
            })}
          </div>
          <div style={{ marginTop: 20 }}>
            <SubmitButton icon="check" done={`${name}: guardado. Los teléfonos lo reciben al conectarse`}>Guardar {name}</SubmitButton>
          </div>
        </div>

        {/* the meter preview */}
        <div className="tm-stage tm-fare-meter">
          <div style={{ position: "relative", zIndex: 1 }}>
            <div className="tm-eyebrow" style={{ color: "var(--street-muted)" }}>Prueba una carrera</div>
            <div className="tm-meter" style={{ fontSize: 46, color: "var(--accent)", margin: "6px 0 2px", textShadow: "0 0 22px rgba(245,179,1,.45)" }}>
              ${q.total.toFixed(2)}
            </div>
            <div style={{ fontSize: 12.5, color: "var(--street-muted)", minHeight: 18 }}>
              {q.floored ? "Se aplica la carrera mínima" : `${name}, ${km} km`}
            </div>

            <div style={{ display: "grid", gap: 12, marginTop: 16 }}>
              <label style={{ display: "grid", gap: 4, fontSize: 12.5 }}>
                <span style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>Distancia</span><span className="mono">{km} km</span>
                </span>
                <input type="range" min={0.5} max={30} step={0.5} value={km} onChange={(e) => setKm(Number(e.target.value))} />
              </label>
              {billWait && (
                <label style={{ display: "grid", gap: 4, fontSize: 12.5 }}>
                  <span style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>Espera</span><span className="mono">{wait} min</span>
                  </span>
                  <input type="range" min={0} max={30} step={1} value={wait} onChange={(e) => setWait(Number(e.target.value))} />
                </label>
              )}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" className={`tm-toggle${booked ? " on" : ""}`} onClick={() => setBooked(!booked)}>
                  <Icon name="phone" size={14} /> Pedida por la app
                </button>
                <button type="button" className={`tm-toggle${night ? " on" : ""}`} onClick={() => setNight(!night)}>
                  <Icon name="clock" size={14} /> De noche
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
