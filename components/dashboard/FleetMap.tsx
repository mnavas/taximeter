"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useTx } from "@/components/lang";
import type { Tx } from "@/lib/i18n";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/brand";

interface Pos {
  taxi_id: string;
  plate: string;
  lat: number;
  lng: number;
  speed: number | null;
  available: boolean;
  updated_at: string;
}

/** Leaflet takes HTML strings, and plates are typed by people. */
const escapeHtml = (t: string) =>
  t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const STALE_MS = 120_000;
const POLL_MS = 4000;

function state(p: Pos): "free" | "busy" | "stale" {
  if (Date.now() - new Date(p.updated_at).getTime() > STALE_MS) return "stale";
  return p.available ? "free" : "busy";
}
function ago(tx: Tx, iso: string) {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return tx(`hace ${s} s`, `${s} s ago`);
  const m = Math.round(s / 60);
  return m < 60 ? tx(`hace ${m} min`, `${m} min ago`) : tx(`hace ${Math.round(m / 60)} h`, `${Math.round(m / 60)} h ago`);
}
const LABEL = (tx: Tx) => ({ free: tx("Libre", "Free"), busy: tx("En carrera", "On a ride"), stale: tx("Sin señal", "No signal") } as const);
const CHIP = { free: "go", busy: "busy", stale: "" } as const;

export default function FleetMap() {
  const tx = useTx();
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markers = useRef<Record<string, any>>({});
  const LRef = useRef<any>(null);
  const fitted = useRef(false);
  const [list, setList] = useState<Pos[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, tick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;

    // Leaflet CSS from CDN (avoids bundler global-CSS constraints).
    if (!document.getElementById("leaflet-css")) {
      const link = document.createElement("link");
      link.id = "leaflet-css";
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
    }

    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !mapEl.current) return;
      LRef.current = L;

      if (!mapRef.current) {
        mapRef.current = L.map(mapEl.current, { zoomControl: false }).setView([-2.17, -79.92], 13);
        L.control.zoom({ position: "bottomright" }).addTo(mapRef.current);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "© OpenStreetMap",
          maxZoom: 19,
          className: "tm-tiles",
        }).addTo(mapRef.current);
      }

      const render = (positions: Pos[]) => {
        const map = mapRef.current;
        const seen = new Set<string>();
        for (const p of positions) {
          seen.add(p.taxi_id);
          const st = state(p);
          const html = `<div class="tm-marker ${st === "busy" ? "busy" : ""} ${st === "stale" ? "stale" : ""}"><span class="tm-dot" style="color:${st === "free" ? "#1f9d61" : st === "busy" ? "#4f6bd8" : "#8b909c"}"></span>${escapeHtml(p.plate)}</div>`;
          const icon = L.divIcon({ html, className: "", iconSize: [0, 0] });
          const popup = tx(`<b style="font-family:var(--font-mono)">${escapeHtml(p.plate)}</b><br>${LABEL(tx)[st]}${p.speed ? ` · ${Math.round(Number(p.speed))} km/h` : ""}<br><span style="color:#6b6f7a">Actualizado ${ago(tx, p.updated_at)}</span>`, `<b style="font-family:var(--font-mono)">${escapeHtml(p.plate)}</b><br>${LABEL(tx)[st]}${p.speed ? ` · ${Math.round(Number(p.speed))} km/h` : ""}<br><span style="color:#6b6f7a">Updated ${ago(tx, p.updated_at)}</span>`);
          if (markers.current[p.taxi_id]) {
            markers.current[p.taxi_id].setLatLng([p.lat, p.lng]).setIcon(icon).setPopupContent(popup);
          } else {
            markers.current[p.taxi_id] = L.marker([p.lat, p.lng], { icon }).addTo(map).bindPopup(popup);
          }
        }
        for (const id of Object.keys(markers.current)) {
          if (!seen.has(id)) {
            map.removeLayer(markers.current[id]);
            delete markers.current[id];
          }
        }
        // First time we see taxis, frame them all.
        if (!fitted.current && positions.length > 0) {
          fitted.current = true;
          const b = L.latLngBounds(positions.map((p) => [p.lat, p.lng]));
          map.fitBounds(b, { padding: [60, 60], maxZoom: 15 });
        }
        setList(positions);
      };

      const poll = async () => {
        try {
          const res = await fetch("/api/fleet/positions", { cache: "no-store" });
          if (res.status === 401) {
            setError(tx("Tu sesión terminó. Recarga la página y entra de nuevo.", "Your session ended. Reload the page and sign in again."));
            return;
          }
          if (!res.ok) {
            setError(tx("No se pudieron cargar las posiciones. Reintentando…", "The positions couldn't be loaded. Trying again…"));
            return;
          }
          const { positions } = await res.json();
          setError(null);
          if (!cancelled) render(positions as Pos[]);
        } catch {
          setError(tx("Se perdió la conexión con el servidor. Reintentando…", "The connection to the server was lost. Trying again…"));
        }
      };

      await poll();
      timer = setInterval(poll, POLL_MS);
    })();

    const clock = setInterval(() => tick((n) => n + 1), 5000);
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      clearInterval(clock);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      markers.current = {};
    };
  }, [tx]);

  function focus(p: Pos) {
    mapRef.current?.flyTo([p.lat, p.lng], 16, { duration: 0.8 });
    markers.current[p.taxi_id]?.openPopup();
  }
  function fitAll() {
    const ps = list ?? [];
    if (!mapRef.current || ps.length === 0) return;
    const L = LRef.current;
    if (L) mapRef.current.fitBounds(L.latLngBounds(ps.map((p) => [p.lat, p.lng])), { padding: [60, 60], maxZoom: 15 });
  }

  const order = { free: 0, busy: 1, stale: 2 };
  const sorted = [...(list ?? [])].sort((a, b) => order[state(a)] - order[state(b)] || a.plate.localeCompare(b.plate));
  const counts = { free: 0, busy: 0, stale: 0 };
  for (const p of list ?? []) counts[state(p)]++;

  return (
    <div className="tm-map-wrap">
      <div className="tm-map-frame">
        <div ref={mapEl} style={{ position: "absolute", inset: 0 }} />
        <div className="tm-map-legend">
          <span><span className="tm-dot" style={{ color: "#1f9d61" }} />{tx(" Libre ", " Free ")}{counts.free}</span>
          <span><span className="tm-dot" style={{ color: "#4f6bd8" }} />{tx(" En carrera ", " On a ride ")}{counts.busy}</span>
          <span><span className="tm-dot" style={{ color: "#8b909c" }} />{tx(" Sin señal ", " No signal ")}{counts.stale}</span>
        </div>
        {error && <div className="tm-map-error" role="alert">{error}</div>}
      </div>

      <aside className="tm-map-side tm-stage">
        <div style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 16px 10px" }}>
          <div>
            <div className="tm-eyebrow" style={{ color: "var(--street-muted)" }}>{tx("En servicio", "On duty")}</div>
            <div className="tm-meter" style={{ fontSize: 30, color: "var(--accent)", lineHeight: 1.1 }}>{list ? list.length : "–"}</div>
          </div>
          <button type="button" onClick={fitAll} className="tm-toggle" title={tx("Mostrar todos los taxis", "Show all the taxis")}>
            <Icon name="overview" size={14} />{tx(" Ver todos", " See all")}
          </button>
        </div>
        <div style={{ position: "relative", zIndex: 1, overflowY: "auto", padding: "0 8px 12px", flex: 1 }}>
          {list === null ? (
            <div style={{ padding: 16, color: "var(--street-muted)", fontSize: 13 }}>{tx("Cargando…", "Loading…")}</div>
          ) : list.length === 0 ? (
            <div style={{ padding: "20px 12px", color: "var(--street-muted)", fontSize: 13.5, lineHeight: 1.5 }}>
              <div style={{ color: "var(--accent)", marginBottom: 8 }}><Icon name="taxi" size={26} /></div>
              {tx("No hay taxis en servicio. Aparecen aquí cuando un conductor empieza su turno en la app.", "No taxis on duty. They appear here when a driver starts their shift in the app.")}
            </div>
          ) : (
            sorted.map((p) => {
              const st = state(p);
              return (
                <button key={p.taxi_id} type="button" onClick={() => focus(p)} className="tm-map-item">
                  <span className="tm-plate" style={{ transform: "scale(.92)", transformOrigin: "left" }}>{p.plate}</span>
                  <span style={{ marginLeft: "auto", textAlign: "right" }}>
                    <span className={`tm-chip ${CHIP[st]}`} style={st === "stale" ? { background: "#2a2e37", color: "#8b909c" } : undefined}>
                      {LABEL(tx)[st]}
                    </span>
                    <span style={{ display: "block", fontSize: 11.5, color: "var(--street-muted)", marginTop: 4 }}>
                      {p.speed ? `${Math.round(Number(p.speed))} km/h · ` : ""}{ago(tx, p.updated_at)}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
        <div style={{ position: "relative", zIndex: 1, padding: "10px 16px 14px", fontSize: 11.5, color: "var(--street-muted)", borderTop: "1px solid var(--asphalt-line)" }}>
          <span className="tm-dot live" style={{ display: "inline-block", color: "#4fd197", marginRight: 7, verticalAlign: "middle" }} />
          {tx("En vivo · se actualiza cada ", "Live · refreshes every ")}{POLL_MS / 1000} s
        </div>
      </aside>
    </div>
  );
}
