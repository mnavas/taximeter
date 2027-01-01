import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { TaxiMark } from "@/components/brand";
import { APPS_URL } from "@/lib/apps";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pide un taxi", robots: { index: false } };

/**
 * What a rider sees when they scan the company's poster QR with the phone's own
 * camera instead of the Taximeter app: how to get a taxi, including calling.
 * The app reads the same QR and connects to this server.
 */
export default async function RiderPage() {
  const { data } = await createAdminClient().from("company").select("name, contact").limit(1).maybeSingle();
  const name = data?.name ?? "Taxi";
  const contact = data?.contact?.trim() || null;
  const tel = contact && /^[+\d][\d\s()-]{5,}$/.test(contact) ? contact.replace(/[^\d+]/g, "") : null;

  return (
    <main style={{ minHeight: "100dvh", background: "var(--asphalt)", color: "var(--street-ink)", display: "grid", placeItems: "center", padding: "28px 20px" }}>
      <div style={{ width: "100%", maxWidth: 420 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <TaxiMark size={44} />
          <span className="tm-display" style={{ fontSize: 24, color: "#fff" }}>{name}</span>
        </div>
        <div className="tm-checker" style={{ margin: "22px 0 26px", height: 10, backgroundSize: "10px 10px", backgroundPosition: "0 0, 5px 5px" }} />
        <h1 className="tm-display" style={{ fontSize: 38, lineHeight: 1.02, color: "#fff", margin: 0 }}>¿Necesitas un taxi?</h1>

        <ol style={{ listStyle: "none", padding: 0, margin: "24px 0 0", display: "grid", gap: 14 }}>
          {[
            ["Abre la app Taximeter", <>¿Aún no la tienes? <a key="app" href={APPS_URL} target="_blank" rel="noreferrer" style={{ color: "var(--accent)", fontWeight: 700, display: "inline-block", padding: "6px 0" }}>Descárgala para Android</a></>],
            ["Toca “Escanear el código” y apunta a este mismo QR", `La app queda conectada con ${name}.`],
            ["Pide tu taxi", "Verás cuántos hay cerca, quién te recoge y en cuántos minutos llega."],
          ].map(([t, s], i) => (
            <li key={i} style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
              <span style={{ flex: "0 0 32px", height: 32, borderRadius: 999, background: "var(--accent)", color: "var(--accent-ink)", display: "grid", placeItems: "center", fontWeight: 800 }}>{i + 1}</span>
              <span>
                <span style={{ display: "block", fontWeight: 700, fontSize: 16, color: "#fff" }}>{t}</span>
                <span style={{ display: "block", fontSize: 14, color: "var(--street-muted)", marginTop: 2 }}>{s}</span>
              </span>
            </li>
          ))}
        </ol>

        {contact && (
          <div style={{ marginTop: 30, padding: 18, borderRadius: 16, background: "var(--asphalt-2)", border: "1px solid var(--asphalt-line)" }}>
            <div style={{ fontSize: 14, color: "var(--street-muted)" }}>¿Sin la app? Llama y te enviamos un taxi:</div>
            {tel ? (
              <a href={`tel:${tel}`} style={{ display: "block", marginTop: 12, textAlign: "center", padding: "15px 18px", borderRadius: 14, background: "var(--accent)", color: "var(--accent-ink)", fontWeight: 800, fontSize: 18, textDecoration: "none" }}>
                Llamar · {contact}
              </a>
            ) : (
              <div className="mono" style={{ marginTop: 8, fontSize: 18, fontWeight: 700, color: "#fff" }}>{contact}</div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
