import { officeLang, officeTx } from "@/lib/lang";
import QRCode from "qrcode";
import { createAdminClient } from "@/lib/supabase/admin";
import { updateCompany } from "@/lib/actions";
import { Icon, TaxiMark, type IconName } from "@/components/brand";
import { PrintButton, SubmitButton } from "@/components/forms";
import { APPS_URL } from "@/lib/apps";
import type { Company } from "@/lib/types";

export const dynamic = "force-dynamic";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
/** Phones can't open these: they mean "this computer". */
const UNREACHABLE = /\/\/(localhost|127\.)/.test(APP_URL);

function Group({ icon, title, hint, children }: { icon: IconName; title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="tm-settings-group">
      <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
        <span className="tm-tile yellow" style={{ width: 34, height: 34, borderRadius: 10 }}><Icon name={icon} size={17} /></span>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>{title}</div>
          <div className="tm-muted" style={{ fontSize: 13, lineHeight: 1.45, marginTop: 2 }}>{hint}</div>
        </div>
      </div>
      <div style={{ display: "grid", gap: 14 }}>{children}</div>
    </div>
  );
}

function Toggle({ name, checked, label, hint }: { name: string; checked: boolean; label: string; hint: string }) {
  return (
    <label style={{ display: "flex", gap: 12, alignItems: "flex-start", cursor: "pointer" }}>
      <input type="checkbox" name={name} defaultChecked={checked} style={{ marginTop: 2 }} />
      <span>
        <span style={{ display: "block", fontWeight: 600, fontSize: 14 }}>{label}</span>
        <span className="tm-muted" style={{ display: "block", fontSize: 12.5, marginTop: 2, lineHeight: 1.45 }}>{hint}</span>
      </span>
    </label>
  );
}

export default async function SettingsPage() {
  const tx = await officeTx(), lang = await officeLang();
  const supa = createAdminClient();
  const { data } = await supa.from("company").select("*").limit(1).maybeSingle();
  const c = (data ?? {}) as Partial<Company>;
  const company = c.name ?? tx("Empresa de taxis", "Taxi company");

  // A link, not JSON: a phone's own camera opens the /rider page (how to get a
  // taxi, the phone number); the Taximeter app reads the same link and connects.
  const passengerQr = await QRCode.toDataURL(
    `${APP_URL.replace(/\/+$/, "")}/rider`,
    { width: 520, margin: 1, color: { dark: "#121419", light: "#ffffff" } }
  );

  const appsQr = await QRCode.toDataURL(APPS_URL, { width: 264, margin: 2 });

  return (
    <section>
      <div className="tm-page-head tm-in">
        <div>
          <h1 className="tm-h1">{tx("Ajustes", "Settings")}</h1>
          <p>{tx("Cómo trabaja tu empresa. Los cambios llegan a las apps la próxima vez que se conecten.", "How your company works. Changes reach the apps the next time they connect.")}</p>
        </div>
      </div>

      <form action={updateCompany} className="tm-card tm-in tm-in-1" style={{ overflow: "hidden" }}>
        <Group icon="settings" title={tx("Tu empresa", "Your company")} hint={tx("Los pasajeros ven este nombre al escanear tu QR.", "Passengers see this name when they scan your QR.")}>
          <div className="tm-2col">
            <label className="tm-field"><span>{tx("Nombre de la empresa", "Company name")}</span><input className="tm-input" name="name" defaultValue={c.name ?? ""} required /></label>
            <label className="tm-field"><span>{tx("Contacto", "Contact")}</span><input className="tm-input" name="contact" defaultValue={c.contact ?? ""} placeholder={tx("Teléfono o correo para los pasajeros", "Phone or email for passengers")} /></label>
            <label className="tm-field"><span>{tx("Idioma", "Language")}</span>
              <select className="tm-input" name="language" defaultValue={lang}><option value="es">Español</option><option value="en">English</option></select>
              <small className="tm-muted">{tx("El de este panel. Cada conductor y pasajero lee en el idioma de su teléfono.", "For this dashboard. Each driver and passenger reads in their phone's language.")}</small></label>
          </div>
        </Group>

        <Group icon="pin" title={tx("Buscar un taxi", "Finding a taxi")} hint={tx("Cuando un pasajero pide un taxi, el pedido llega a los taxis libres cercanos.", "When a passenger asks for a taxi, the request goes to the free taxis nearby.")}>
          <div className="tm-2col">
            <label className="tm-field">
              <span>{tx("Radio de búsqueda ", "Search radius ")}<small>{tx("metros", "metres")}</small></span>
              <input className="tm-input mono" name="availability_radius_m" type="number" min={100} step={100} defaultValue={c.availability_radius_m ?? 3000} />
              <small>{tx("Hasta qué distancia del pasajero se buscan taxis libres.", "How far from the passenger to look for free taxis.")}</small>
            </label>
            <label className="tm-field">
              <span>{tx("Tiempo para aceptar ", "Time to accept ")}<small>{tx("segundos", "seconds")}</small></span>
              <input className="tm-input mono" name="request_timeout_s" type="number" min={10} defaultValue={c.request_timeout_s ?? 60} />
              <small>{tx("Si nadie acepta en ese tiempo, el pedido vence.", "If nobody accepts in that time, the request expires.")}</small>
            </label>
          </div>
        </Group>

        <Group icon="fare" title={tx("El taxímetro", "The meter")} hint={tx("Cómo se cobra la espera durante la carrera.", "How waiting is charged during the ride.")}>
          <Toggle
            name="wait_time_billing"
            checked={c.wait_time_billing ?? true}
            label={tx("Cobrar el tiempo de espera", "Charge for waiting time")}
            hint={tx("A menos velocidad que la indicada abajo, se cobra por minuto y no por km.", "Below the speed set here, it charges by the minute and not by the km.")}
          />
          <label className="tm-field" style={{ maxWidth: 320 }}>
            <span>{tx("Es espera a menos de ", "It's waiting below ")}<small>km/h</small></span>
            <input className="tm-input mono" name="wait_speed_threshold" type="number" min={0} defaultValue={c.wait_speed_threshold ?? 10} />
          </label>
        </Group>

        <Group icon="cash" title={tx("Pagos", "Payments")} hint={tx("A dónde llega el pago con QR.", "Where a QR payment goes.")}>
          <div style={{ display: "grid", gap: 8 }}>
            {[
              ["per_driver", tx("A cada conductor", "To each driver"), tx("Cada conductor muestra su propio QR y cobra directamente.", "Each driver shows their own QR and is paid directly.")],
              ["company", tx("A la empresa", "To the company"), tx("Todos los taxis muestran el QR de la empresa.", "Every taxi shows the company's QR.")],
            ].map(([value, label, hint]) => (
              <label key={value} className="tm-radio-card">
                <input type="radio" name="payment_qr_scope" value={value} defaultChecked={(c.payment_qr_scope ?? "per_driver") === value} />
                <span>
                  <span style={{ display: "block", fontWeight: 650, fontSize: 14 }}>{label}</span>
                  <span className="tm-muted" style={{ display: "block", fontSize: 12.5, marginTop: 2 }}>{hint}</span>
                </span>
              </label>
            ))}
          </div>
        </Group>

        <Group icon="driver" title={tx("Pasajeros", "Passengers")} hint={tx("Quién puede pedir un taxi.", "Who can ask for a taxi.")}>
          <Toggle
            name="require_passenger_accounts"
            checked={!!c.require_passenger_accounts}
            label={tx("El pasajero necesita una cuenta", "Passengers need an account")}
            hint={tx("Apagado: quien escanea tu QR puede pedir. Encendido: primero debe registrarse y confirmar su correo.", "Off: whoever scans your QR can ask. On: they first have to sign up and confirm their email.")}
          />
        </Group>

        <div style={{ padding: "16px 22px", background: "var(--field)", borderTop: "1px solid var(--border)" }}>
          <SubmitButton icon="check" done={tx("Ajustes guardados", "Settings saved")}>{tx("Guardar ajustes", "Save settings")}</SubmitButton>
        </div>
      </form>

      {/* The phone apps: one page to download both, always the newest version */}
      <div id="apps" className="tm-card tm-card-pad tm-in tm-in-2" style={{ marginTop: 18 }}>
        <div style={{ display: "flex", gap: 22, flexWrap: "wrap", alignItems: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={appsQr} alt={tx("QR para descargar las apps", "QR to download the apps")} width={132} height={132} style={{ display: "block", borderRadius: 10, border: "1px solid var(--border)" }} />
          <div style={{ flex: "1 1 300px", display: "grid", gap: 14 }}>
            <div>
              <h2 className="tm-h2" style={{ margin: 0 }}>{tx("Apps para el teléfono", "Phone apps")}</h2>
              <p className="tm-muted" style={{ margin: "4px 0 0", fontSize: 14, lineHeight: 1.5 }}>{tx("Escanea este código con el teléfono, o abre la página. Son gratis y para Android; no están en Google Play.", "Scan this code with the phone, or open the page. They're free and for Android; they aren't on Google Play.")}</p>
            </div>
            <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
              <div style={{ flex: "1 1 240px" }}>
                <div style={{ fontWeight: 700, fontSize: 15 }}>Taximeter Conductor</div>
                <div className="tm-muted" style={{ fontSize: 13.5, lineHeight: 1.5, marginTop: 2 }}>{tx("Mide las carreras y recibe los pedidos. Después, vincula el teléfono en Conductores.", "Meters the rides and receives the requests. Then link the phone in Drivers.")}</div>
              </div>
              <div style={{ flex: "1 1 240px" }}>
                <div style={{ fontWeight: 700, fontSize: 15 }}>Taximeter Pasajero</div>
                <div className="tm-muted" style={{ fontSize: 13.5, lineHeight: 1.5, marginTop: 2 }}>{tx("Para pedir un taxi. El pasajero la conecta con tu QR de abajo.", "To ask for a taxi. The passenger connects it with your QR below.")}</div>
              </div>
            </div>
            <div><a className="tm-btn-ghost" href={APPS_URL} target="_blank" rel="noreferrer">{tx("Descargar las apps", "Download the apps")}</a></div>
          </div>
        </div>
      </div>

      {/* Rider QR poster */}
      <div className="tm-card tm-in tm-in-2" style={{ marginTop: 18, overflow: "hidden" }}>
        <div className="tm-card-pad" style={{ display: "flex", gap: 14, alignItems: "flex-start", flexWrap: "wrap" }}>
          <span className="tm-tile ink"><Icon name="qr" size={20} /></span>
          <div style={{ flex: 1, minWidth: 240 }}>
            <h2 className="tm-h2">{tx("Tu QR para pasajeros", "Your QR for passengers")}</h2>
            <p className="tm-muted" style={{ margin: "4px 0 0", fontSize: 14, lineHeight: 1.5 }}>
              {tx("Imprímelo para tus taxis, paradas y vitrinas. El pasajero lo escanea con la app Taximeter para pedir un taxi, o con la cámara para descargar la app y ver tu teléfono.", "Print it for your taxis, ranks and shop windows. Passengers scan it with the Taximeter app to ask for a taxi, or with the camera to download the app and see your phone number.")}
            </p>
          </div>
          <PrintButton label={tx("Imprimir afiche", "Print poster")} />
        </div>

        {UNREACHABLE && (
          <div role="alert" style={{ margin: "0 22px 18px", display: "flex", gap: 10, background: "var(--stop-soft)", color: "#8f2a2a", borderRadius: 12, padding: "12px 14px", fontSize: 13.5, lineHeight: 1.5 }}>
            <span style={{ marginTop: 2 }}><Icon name="signal" size={16} /></span>
            <span>
              <strong>{tx("Los teléfonos no pueden abrir esta dirección", "Phones can't open this address")}</strong> (<code>{APP_URL}</code>{tx("): solo funciona en esta computadora. En el servidor, ejecuta ", "): it only works on this computer. On the server, run ")}<code>./taximeter hostname</code>{tx(" para ver la dirección correcta, ponla en ", " to see the right address, put it in ")}<code>.env</code>{tx("y ejecuta", "and run")}{" "}
              <code>./taximeter update</code>{tx(". Después imprime el afiche.", ". Then print the poster.")}
            </span>
          </div>
        )}

        <div style={{ padding: "0 22px 22px", display: "grid", placeItems: "center", background: "linear-gradient(180deg, transparent, var(--field))" }}>
          <div className="tm-print tm-poster">
            <div className="tm-checker" style={{ height: 14, backgroundSize: "14px 14px", backgroundPosition: "0 0, 7px 7px" }} />
            <div style={{ padding: "26px 28px 24px", textAlign: "center" }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
                <TaxiMark size={34} />
                <span className="tm-display" style={{ fontSize: 22 }}>{company}</span>
              </div>
              <div className="tm-display" style={{ fontSize: 29, lineHeight: 1.05, margin: "18px 0 6px" }}>{tx("¿Necesitas un taxi?", "Need a taxi?")}</div>
              <div style={{ fontSize: 15, color: "#4a4e57" }}>{tx("Escanea con la app Taximeter o con la cámara.", "Scan with the Taximeter app or the camera.")}</div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={passengerQr} alt={tx("QR para pasajeros", "QR for passengers")} width={240} height={240} style={{ display: "block", margin: "18px auto 10px" }} />
              {c.contact && <div className="mono" style={{ fontSize: 14, fontWeight: 600 }}>{c.contact}</div>}
            </div>
            <div className="tm-checker" style={{ height: 14, backgroundSize: "14px 14px", backgroundPosition: "0 0, 7px 7px" }} />
          </div>
        </div>
      </div>
    </section>
  );
}
