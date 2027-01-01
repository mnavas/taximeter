"use client";

import { useTx } from "@/components/lang";
import { useEffect, useState } from "react";
import { generateDriverPairing, type PairingResult } from "@/lib/actions";
import { Icon } from "@/components/brand";
import { PrintButton } from "@/components/forms";
import { APPS_URL } from "@/lib/apps";

interface Opt { id: string; label: string }

function useCountdown(until: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [until]);
  if (!until) return null;
  const s = Math.max(0, Math.round((new Date(until).getTime() - now) / 1000));
  return s;
}

function fmt(s: number) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h > 0 ? `${h} h ${m} min` : `${m}:${String(sec).padStart(2, "0")}`;
}

export default function PairingTool({ drivers, taxis }: { drivers: Opt[]; taxis: Opt[] }) {
  const tx = useTx();
  const [driverId, setDriverId] = useState(drivers[0]?.id ?? "");
  const [taxiId, setTaxiId] = useState(taxis[0]?.id ?? "");
  const [result, setResult] = useState<PairingResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const left = useCountdown(result?.expiresAt ?? null);

  async function onGenerate() {
    if (!driverId || !taxiId) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(await generateDriverPairing(driverId, taxiId));
    } catch {
      setError(tx("No se pudo crear el código. Revisa que el servidor esté encendido e inténtalo de nuevo.", "The code couldn't be made. Check that the server is on and try again."));
    } finally {
      setBusy(false);
    }
  }

  if (drivers.length === 0 || taxis.length === 0) {
    return (
      <div style={{ background: "var(--field)", borderRadius: 12, padding: "14px 16px", fontSize: 14 }} className="tm-muted">
        {tx("Primero necesitas al menos un conductor y un taxi activos.", "You first need at least one active driver and one active taxi.")}{" "}
        {taxis.length === 0 && <a href="/dashboard/fleet">{tx("Agregar un taxi →", "Add a taxi →")}</a>}
      </div>
    );
  }

  const driverName = drivers.find((d) => d.id === driverId)?.label;
  const taxiName = taxis.find((t) => t.id === taxiId)?.label;
  const expired = left === 0;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr) auto", gap: 12, alignItems: "end" }}>
        <label className="tm-field">
          <span>{tx("Conductor", "Driver")}</span>
          <select className="tm-input" value={driverId} onChange={(e) => { setDriverId(e.target.value); setResult(null); }}>
            {drivers.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
          </select>
        </label>
        <label className="tm-field">
          <span>Taxi</span>
          <select className="tm-input" value={taxiId} onChange={(e) => { setTaxiId(e.target.value); setResult(null); }}>
            {taxis.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </label>
        <button className="tm-btn" onClick={onGenerate} disabled={busy}>
          <Icon name="qr" size={17} /> {busy ? tx("Creando código…", "Making the code…") : result ? tx("Código nuevo", "New code") : tx("Mostrar código", "Show code")}
        </button>
      </div>

      {error && <div role="alert" style={{ color: "#a83232", background: "var(--stop-soft)", borderRadius: 10, padding: "10px 12px", fontSize: 13.5 }}>{error}</div>}

      {result && (
        <div
          className="tm-print tm-in"
          style={{
            display: "flex", gap: 26, flexWrap: "wrap", alignItems: "center",
            background: "var(--asphalt)", color: "var(--street-ink)", borderRadius: 16, padding: 22,
            position: "relative", overflow: "hidden",
          }}
        >
          <div style={{ background: "#fff", padding: 10, borderRadius: 14, opacity: expired ? 0.25 : 1, boxShadow: "0 0 0 6px rgba(245,179,1,.25)" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={result.qrDataUrl} alt={tx("Código para vincular", "Code for linking")} width={210} height={210} style={{ display: "block" }} />
          </div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <div className="tm-eyebrow" style={{ color: "var(--accent)" }}>{result.company}</div>
            <div className="tm-display" style={{ fontSize: 22, margin: "6px 0 4px", color: "#fff" }}>{driverName}</div>
            <div style={{ color: "var(--street-muted)", fontSize: 14 }}>
              {tx("maneja ", "drives ")}<span className="mono" style={{ color: "var(--street-ink)" }}>{taxiName}</span>
            </div>
            <ol style={{ margin: "16px 0 0", paddingLeft: 18, color: "var(--street-ink)", fontSize: 14, lineHeight: 1.7 }}>
              <li>{tx("Abre ", "Open ")}<strong>Taximeter Conductor</strong>{tx(" en el teléfono. ¿No la tiene? Descárgala en ", " on the phone. Don't have it? Download it at ")}<a href={APPS_URL} target="_blank" rel="noreferrer" style={{ color: "var(--accent)" }}>mnavas.github.io/taximeter</a>{tx(", en “Apps”", ", under “Apps”")}</li>
              <li>{tx("Se abre la cámara: ", "The camera opens: ")}<em>{tx("“Escanea el QR de tu central”", "“Scan your dispatch QR”")}</em></li>
              <li>{tx("Apunta a este código y listo", "Point at this code and that's it")}</li>
            </ol>
            <div style={{ marginTop: 14, fontSize: 13, color: "var(--street-muted)" }}>
              {tx("¿La cámara no lo lee? Toca ", "The camera can't read it? Tap ")}<em>{tx("“Escribir el código”", "“Type the code”")}</em>{tx(" y escribe:", " and type:")}
              <div style={{ display: "flex", gap: 18, flexWrap: "wrap", marginTop: 6 }}>
                <span>{tx("Servidor ", "Server ")}<span className="mono" style={{ color: "#fff", fontSize: 15 }}>{result.server.replace(/^https?:\/\//, "")}</span></span>
                <span>{tx("Código ", "Code ")}<span className="mono" style={{ color: "var(--accent)", fontSize: 19, fontWeight: 700, letterSpacing: 1 }}>{result.code}</span></span>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 16, flexWrap: "wrap" }}>
              <span className={`tm-chip ${expired ? "stop" : "yellow"}`}>
                <Icon name="clock" size={13} /> {expired ? tx("Venció. Crea uno nuevo", "Expired. Make a new one") : tx(`Vence en ${fmt(left ?? 0)}`, `Expires in ${fmt(left ?? 0)}`)}
              </span>
              <span className="tm-muted" style={{ fontSize: 12 }}>{tx("Sirve una sola vez", "Works once")}</span>
              <span style={{ marginLeft: "auto" }}><PrintButton /></span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
