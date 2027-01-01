"use client";

import { LangButton, useTx } from "@/components/lang";
import type { Tx } from "@/lib/i18n";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Icon, TaxiMark } from "@/components/brand";

/** Turn the sign-in service's answers into words an office manager understands. */
function friendly(tx: Tx, message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login") || m.includes("invalid credentials"))
    return tx("Ese correo y esa contraseña no coinciden. Revísalos, o pide a quien instaló Taximeter que los cambie.", "That email and password don't match. Check them, or ask whoever installed Taximeter to change them.");
  if (m.includes("email not confirmed")) return tx("Esta cuenta todavía no está confirmada.", "This account isn't confirmed yet.");
  if (m.includes("fetch") || m.includes("network") || m.includes("load failed"))
    return tx("No se puede conectar con el servidor de Taximeter. ¿Está encendido? (./taximeter status)", "Can't connect to the Taximeter server. Is it on? (./taximeter status)");
  if (m.includes("rate") || m.includes("too many")) return tx("Demasiados intentos. Espera un minuto y prueba otra vez.", "Too many attempts. Wait a minute and try again.");
  return message;
}

function LoginForm() {
  const tx = useTx();
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    params.get("denied")
      ? tx("Esta cuenta no puede abrir el panel. Entra con una cuenta de administrador.", "This account can't open the dashboard. Sign in with an administrator account.")
      : null
  );
  const [loading, setLoading] = useState(false);

  // A non-admin who was turned away is still signed in: sign them out quietly.
  useEffect(() => {
    if (params.get("denied")) createClient().auth.signOut();
  }, [params]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { error } = await createClient().auth.signInWithPassword({ email, password });
      if (error) {
        setError(friendly(tx, error.message));
        setLoading(false);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(friendly(tx, err instanceof Error ? err.message : "network"));
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} style={{ display: "grid", gap: 16, marginTop: 26 }}>
      <label className="tm-field">
        <span>{tx("Correo", "Email")}</span>
        <input
          className="tm-input"
          type="email"
          autoComplete="email"
          autoFocus
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label className="tm-field">
        <span>{tx("Contraseña", "Password")}</span>
        <input
          className="tm-input"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>

      {error && (
        <div
          role="alert"
          className="tm-in"
          style={{
            display: "flex",
            gap: 10,
            alignItems: "flex-start",
            background: "var(--stop-soft)",
            color: "#8f2a2a",
            borderRadius: 11,
            padding: "11px 13px",
            fontSize: 13.5,
            lineHeight: 1.45,
          }}
        >
          <span style={{ marginTop: 1 }}><Icon name="lock" size={16} /></span>
          {error}
        </div>
      )}

      <button className="tm-btn" type="submit" disabled={loading} style={{ padding: "13px 16px", fontSize: 15, marginTop: 4 }}>
        {loading ? tx("Entrando…", "Signing in…") : <>{tx("Entrar ", "Sign in ")}<Icon name="arrow" size={17} /></>}
      </button>
      <p className="tm-muted" style={{ fontSize: 12.5, margin: 0, lineHeight: 1.5 }}>
        {tx("¿La olvidaste? En el servidor, ejecuta ", "Forgot it? On the server, run ")}<code>./taximeter add-admin</code>{tx(" para crear otra cuenta de administrador.", " to make another administrator account.")}
      </p>
      <LangButton />
    </form>
  );
}

/** The street scene: a meter that counts up, and the fleet at a glance. */
function Scene() {
  const tx = useTx();
  const [cents, setCents] = useState(50);
  useEffect(() => {
    const t = setInterval(() => setCents((c) => (c >= 1490 ? 50 : c + 7)), 160);
    return () => clearInterval(t);
  }, []);
  return (
    <div style={{ position: "relative", zIndex: 1, width: "100%", maxWidth: 460 }}>
      <div className="tm-eyebrow" style={{ color: "var(--accent)" }}>{tx("Tu central de taxis", "Your taxi dispatch")}</div>
      <h2 className="tm-display" style={{ fontSize: "clamp(28px, 3.1vw, 40px)", lineHeight: 1.08, margin: "12px 0 14px", color: "#fff" }}>
        {tx("Tu flota, tus tarifas,", "Your fleet, your fares,")}<br />{tx("tu servidor.", "your server.")}
      </h2>
      <p style={{ color: "var(--street-muted)", fontSize: 15.5, lineHeight: 1.6, margin: 0, maxWidth: 400 }}>
        {tx("Mira cada taxi en vivo, define cada valor del taxímetro y vincula el teléfono de un conductor con un escaneo.", "See every taxi live, set every amount on the meter and link a driver's phone with one scan.")}
      </p>

      {/* the meter */}
      <div
        style={{
          marginTop: 34,
          borderRadius: 18,
          background: "linear-gradient(180deg, #0b0c10, #15171d)",
          border: "1px solid var(--asphalt-line)",
          padding: "18px 22px",
          boxShadow: "0 30px 60px -30px rgba(0,0,0,.8), inset 0 1px 0 rgba(255,255,255,.05)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span className="tm-eyebrow" style={{ color: "var(--street-muted)" }}>{tx("Tarifa · Económico", "Fare · Economy")}</span>
          <span className="tm-chip go" style={{ background: "rgba(31,157,97,.16)", color: "#4fd197" }}>
            <span className="tm-dot live" />{tx(" En carrera", " On a ride")}
          </span>
        </div>
        <div
          className="tm-meter"
          style={{ fontSize: 58, color: "var(--accent)", marginTop: 6, animation: "tm-glow 3s ease-in-out infinite" }}
        >
          ${(cents / 100).toFixed(2)}
        </div>
        <div style={{ display: "flex", gap: 22, color: "var(--street-muted)", fontSize: 13, marginTop: 2 }}>
          <span className="mono">{(cents / 45).toFixed(1)} km</span>
          <span className="mono">{Math.floor(cents / 60)} min</span>
          <span className="tm-plate" style={{ marginLeft: "auto", transform: "scale(.9)" }}>GBA-1024</span>
        </div>
        {/* road */}
        <div style={{ position: "relative", height: 22, marginTop: 16, overflow: "hidden", borderRadius: 6, background: "#0b0c10" }}>
          <div
            style={{
              position: "absolute", inset: "10px 0 auto", height: 2,
              backgroundImage: "repeating-linear-gradient(90deg, rgba(255,255,255,.22) 0 18px, transparent 18px 34px)",
            }}
          />
          <div style={{ position: "absolute", top: 2, left: 0, animation: "tm-drive 5.5s linear infinite", color: "var(--accent)" }}>
            <Icon name="taxi" size={18} />
          </div>
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
        {[
          ["map", tx("Mapa en vivo", "Live map")],
          ["qr", tx("Vincula con QR", "Link with QR")],
          ["fare", tx("Tus tarifas", "Your fares")],
        ].map(([icon, label]) => (
          <span
            key={label}
            style={{
              display: "inline-flex", alignItems: "center", gap: 7, padding: "7px 12px", borderRadius: 999,
              border: "1px solid var(--asphalt-line)", color: "var(--street-ink)", fontSize: 13,
              background: "rgba(255,255,255,.03)",
            }}
          >
            <span style={{ color: "var(--accent)" }}><Icon name={icon as "map"} size={15} /></span>
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function LoginPage() {
  const tx = useTx();
  return (
    <main className="tm-login">
      <section className="tm-login-scene tm-stage">
        <Scene />
        <div className="tm-checker" style={{ position: "absolute", left: 0, right: 0, bottom: 0 }} />
      </section>
      <section className="tm-login-form">
        <div style={{ width: "100%", maxWidth: 380 }} className="tm-in">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <TaxiMark size={44} />
            <div>
              <h1 className="tm-display" style={{ fontSize: 24, margin: 0 }}>
                Taxi<span style={{ color: "var(--accent-strong)" }}>meter</span>
              </h1>
              <div className="tm-muted" style={{ fontSize: 13.5 }}>{tx("Panel de la empresa", "Company dashboard")}</div>
            </div>
          </div>
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
      </section>
    </main>
  );
}
