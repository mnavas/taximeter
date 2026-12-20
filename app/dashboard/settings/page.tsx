import QRCode from "qrcode";
import { createAdminClient } from "@/lib/supabase/admin";
import { updateCompany } from "@/lib/actions";
import { Icon, TaxiMark, type IconName } from "@/components/brand";
import { PrintButton, SubmitButton } from "@/components/forms";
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
  const supa = createAdminClient();
  const { data } = await supa.from("company").select("*").limit(1).maybeSingle();
  const c = (data ?? {}) as Partial<Company>;
  const company = c.name ?? "Taxi company";

  // A link, not JSON: a phone's own camera opens the /rider page (how to get a
  // taxi, the phone number); the Taximeter app reads the same link and connects.
  const passengerQr = await QRCode.toDataURL(
    `${APP_URL.replace(/\/+$/, "")}/rider`,
    { width: 520, margin: 1, color: { dark: "#121419", light: "#ffffff" } }
  );

  return (
    <section>
      <div className="tm-page-head tm-in">
        <div>
          <h1 className="tm-h1">Settings</h1>
          <p>How your company works. Changes reach the driver and rider apps on their next sync.</p>
        </div>
      </div>

      <form action={updateCompany} className="tm-card tm-in tm-in-1" style={{ overflow: "hidden" }}>
        <Group icon="settings" title="Your company" hint="Riders see this name when they scan your QR.">
          <div className="tm-2col">
            <label className="tm-field"><span>Company name</span><input className="tm-input" name="name" defaultValue={c.name ?? ""} required /></label>
            <label className="tm-field"><span>Contact</span><input className="tm-input" name="contact" defaultValue={c.contact ?? ""} placeholder="Phone or email for riders" /></label>
          </div>
        </Group>

        <Group icon="pin" title="Finding a taxi" hint="When a rider asks for a taxi, nearby free taxis get the request.">
          <div className="tm-2col">
            <label className="tm-field">
              <span>Search radius <small>metres</small></span>
              <input className="tm-input mono" name="availability_radius_m" type="number" min={100} step={100} defaultValue={c.availability_radius_m ?? 3000} />
              <small>How far from the rider to look for free taxis.</small>
            </label>
            <label className="tm-field">
              <span>Time to accept <small>seconds</small></span>
              <input className="tm-input mono" name="request_timeout_s" type="number" min={10} defaultValue={c.request_timeout_s ?? 60} />
              <small>If no driver accepts by then, the request expires.</small>
            </label>
          </div>
        </Group>

        <Group icon="fare" title="The meter" hint="How waiting is charged during a trip.">
          <Toggle
            name="wait_time_billing"
            checked={c.wait_time_billing ?? true}
            label="Charge for waiting time"
            hint="Below the speed below, the meter charges per minute instead of per km."
          />
          <label className="tm-field" style={{ maxWidth: 320 }}>
            <span>Counts as waiting below <small>km/h</small></span>
            <input className="tm-input mono" name="wait_speed_threshold" type="number" min={0} defaultValue={c.wait_speed_threshold ?? 10} />
          </label>
        </Group>

        <Group icon="cash" title="Payments" hint="Where a rider's QR payment goes.">
          <div style={{ display: "grid", gap: 8 }}>
            {[
              ["per_driver", "To each driver", "Each driver shows their own payment QR. Fares go straight to them."],
              ["company", "To the company", "Every taxi shows the company's payment QR."],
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

        <Group icon="driver" title="Riders" hint="Who may request a taxi.">
          <Toggle
            name="require_passenger_accounts"
            checked={!!c.require_passenger_accounts}
            label="Riders need an account"
            hint="Off: anyone who scans your QR can request a ride. On: they must sign up with a confirmed email first."
          />
        </Group>

        <div style={{ padding: "16px 22px", background: "var(--field)", borderTop: "1px solid var(--border)" }}>
          <SubmitButton icon="check" done="Settings saved">Save settings</SubmitButton>
        </div>
      </form>

      {/* Rider QR poster */}
      <div className="tm-card tm-in tm-in-2" style={{ marginTop: 18, overflow: "hidden" }}>
        <div className="tm-card-pad" style={{ display: "flex", gap: 14, alignItems: "flex-start", flexWrap: "wrap" }}>
          <span className="tm-tile ink"><Icon name="qr" size={20} /></span>
          <div style={{ flex: 1, minWidth: 240 }}>
            <h2 className="tm-h2">Your rider QR</h2>
            <p className="tm-muted" style={{ margin: "4px 0 0", fontSize: 14, lineHeight: 1.5 }}>
              Print it for your taxis, stands and shop windows. Riders scan it in the Taximeter app to call one of your taxis.
            </p>
          </div>
          <PrintButton label="Print poster" />
        </div>

        {UNREACHABLE && (
          <div role="alert" style={{ margin: "0 22px 18px", display: "flex", gap: 10, background: "var(--stop-soft)", color: "#8f2a2a", borderRadius: 12, padding: "12px 14px", fontSize: 13.5, lineHeight: 1.5 }}>
            <span style={{ marginTop: 2 }}><Icon name="signal" size={16} /></span>
            <span>
              <strong>Phones can&apos;t reach this server address</strong> (<code>{APP_URL}</code>): it only works on this computer.
              On the server, run <code>./taximeter hostname</code> to see the right address, put it in <code>.env</code>, and run{" "}
              <code>./taximeter update</code>. Then print the poster.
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
              <div className="tm-display" style={{ fontSize: 29, lineHeight: 1.05, margin: "18px 0 6px" }}>¿Necesitas un taxi?</div>
              <div style={{ fontSize: 15, color: "#4a4e57" }}>Escanea con la app Taximeter o con la cámara.</div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={passengerQr} alt="Rider QR" width={240} height={240} style={{ display: "block", margin: "18px auto 10px" }} />
              {c.contact && <div className="mono" style={{ fontSize: 14, fontWeight: 600 }}>{c.contact}</div>}
            </div>
            <div className="tm-checker" style={{ height: 14, backgroundSize: "14px 14px", backgroundPosition: "0 0, 7px 7px" }} />
          </div>
        </div>
      </div>
    </section>
  );
}
