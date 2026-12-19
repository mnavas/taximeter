# Changelog

## 0.2.1 — "Night shift" (2026-12-19)

A new look for the company dashboard, and fixes that matter for every real install.
After pulling, run `./taximeter update` once (it now also updates the gateway settings and the
database). Staff may need to sign in again.

### Security and sign-in
- **Sign-in works on real installs.** The server looked for the session under a different name
  (`sb-kong-…`) than the browser saved it (`sb-192-…`), so signing in bounced back to the sign-in
  page whenever the browser and server used different addresses.
- **Public sign-up is off.** Anyone who could reach port 8000 could create an account, and any
  account could open the dashboard. Now only accounts marked admin get in (`install` and `add-admin`
  mark them; the update marks every account that existed before).
- Sign-in tokens now carry the `authenticated` role (needed by the database and live updates).
- Plain-word sign-in errors ("That email and password don't match…").

### Dashboard ("Night shift" look)
- Asphalt-and-taxi-yellow identity: a drawn roof-sign logo, the checker band, meter-style digits,
  Archivo / Geist / Geist Mono fonts, a dark sidebar, and a sign-in page with a running meter.
- **Overview** shows real numbers: on duty (and lost signal), free now, on a trip, takings today,
  today's trips, and a setup checklist that ticks itself off.
- **Live map**: plate-label markers (yellow free, white on a trip, faded no signal), a side list
  to jump to any taxi, a legend, auto-framing of the fleet, English throughout.
- **Taxis** (was Fleet) and **Drivers**: list first, "Add" opens a panel; live status per taxi; which
  drivers have a linked phone and when it was last seen.
- **Link a driver's phone**: big code card with the steps the driver sees, an expiry countdown, and
  Print.
- **Fares**: one Save per tier instead of six, and a meter that prices a sample ride as you type
  (distance, waiting, booked in app, at night).
- **Settings**: grouped and explained; the rider QR is a printable poster, with a warning when its
  server address is one phones can't open.
- Buttons show progress and "Saved"; works on phones (scrollable top menu).
- Reports shows what's coming in v0.4.

### Server and CLI
- `start` / `hostname` print both links: this computer and the network address. The installer no
  longer picks Ubuntu's `127.0.1.1` (which phones can't open) as the server address.
- `update` now patches `docker/kong.yml` and applies database changes from `0012` on.
- Live updates (Realtime) are reachable through the gateway (tenant alias).

## 0.2.0 and earlier
Dispatch (ride requests, accept with ETA), driver pairing, live fleet map, fares, fleet and drivers,
the self-hosted stack and CLI. See the git history.
