# Changelog

## 0.5.0 — 2027-01-01 · Two languages

Run `./taximeter update`. Your data stays, and your dashboard stays in Spanish until you change it in **Ajustes**.

- **Taximeter in English too:** the dashboard, the page riders open, the downloaded reports and the public pages
  with the fares. Phones use their own language, with a button to change it. The office chooses its own in
  **Ajustes → Idioma**.
- The notes on each city's fare are in both languages (`note_en` in `tarifas.json`).
- **Driver app 2.2.0 and passenger app 1.2.0**, in both languages. Older ones keep working, in Spanish.
- **The phone apps can be downloaded from inside Taximeter:** the page riders open from your poster's QR,
  and a line beside the driver's pairing code. **Ajustes** has a card with both apps and a QR to scan.
- **Driver app 2.1.1: update if you have 2.1.0.** With the phone locked, the fare could include waiting that never happened, or measure a straight line.

## Public pages — 2026-12-31

- **Fares of 18 more cities** in Argentina, Chile, Mexico and Uruguay (24 in all), each with its source. Cities are grouped by country.
- The start of the fare can include the first metres (Uruguay), and an increase already decreed takes over on its day (Buenos Aires, 1 February 2027).
- The driver app reads its fares from this site's `tarifas.json`. How to change one: README, "The public pages".
- The driver and passenger apps for Android can be downloaded from the releases page.

## 0.4.1 — 2026-12-29 · Security

**Update now: `./taximeter update`.** Your data stays.

- **The database admin (port 3001) answered to the whole network, without a password.** Anyone on the
  same Wi-Fi could read and change everything, accounts included. Now it opens only on the server itself.
- **`restore` said it worked and changed nothing** on a server with data. It is new: database and photos in
  one file, all or nothing, with a copy of what you had. `update` makes a backup first.
- Any signed-in account could replace the photos of drivers and taxis, and anyone could list them. Only the
  office can now.

## 0.4.0 — "Cuentas claras" (2026-12-27)

After pulling, run `./taximeter update` once: it applies a database migration that Reports needs.

### Reports
- **Reportes** replaces the "Soon" page: takings (cash, QR, unpaid), trips, kilometres and hours on
  the meter, per driver, per taxi and per tier, for any dates up to a year. Totals per day and trips
  per hour of the day.
- **CSV download** of every trip in the period, for Excel.

### The dashboard is in Spanish
- Every page, message and form. It was in English, which most taxi cooperatives in the countries it's
  made for can't use. New installs get the example tiers "Económico" and "SUV".

### New public pages
- **[¿Cuánto debería costar tu taxi?](https://mnavas.github.io/taximeter/)**: fares of six cities in
  Ecuador and Colombia, each with its source and the date it was checked, and a calculator.
- **A ride checker** for passengers: measures a ride with the phone's GPS and compares it with what
  was charged. No account; location never leaves the phone; works offline.
- The page for taxi companies moved to `empresas.html`.
- `privacidad.html`: what the driver app keeps, where, and how to delete it.

### Corrected
- The documentation and website promised passenger ratings, clearing marks from the dashboard, sending
  a payment receipt to the driver, and an editor for time-of-day rules. None of these exist yet, and
  the text now says so.
- Plates are escaped on the live map.

## 0.3.0 — "On the meter" (2026-12-20)

The driver and rider apps (1.0.0, private) now run a whole ride on this server: request,
pickup, meter, payment, receipt. After pulling, run `./taximeter update` once (it applies
the new database migration and saves your network address for the startup links).

### Rides and the meter
- **Trips are saved from the driver's phone** (`PUT /api/driver/trips`): street hails and
  booked rides, sent again safely after a dead zone. **The server prices every trip** from
  your tiers (flagfall, km, waiting, booking fee, night surcharge in your time zone, minimum
  fare) and keeps the total, how it was made, the tier, the payment and the route.
- **Rider's code check:** riders read a 6-digit code aloud; the driver types it in the app.
  Drivers never receive the code.
- **Riders follow their ride** by phase (searching, coming, riding, done, cancelled,
  expired), can **cancel** until they get in, and get a **receipt** and a ride history.
- Requests now expire on time, carry the tier the rider wants, and show drivers the
  rider's record (rides done, unpaid marks). A rider can't open two rides at once.
- Drivers see today's takings (cash, QR, unpaid) in their time zone.
- New endpoints, documented in [docs/app-api.md](docs/app-api.md): driver config,
  dispatch, verify, trips; rider config, trips, cancel; health.

### The app is optional for riders
- The rider QR is now a link to your server's **`/rider` page**. In the Taximeter app it
  adds your company; with a plain phone camera it shows your company's phone number to call.

### Linking drivers' phones
- The pairing code is short (`K7Q2-M9XD`) and shown under the QR with the server address,
  so a driver can type it when the camera can't read it. Case and the dash don't matter.

### Install and update
- **Free ports:** the installer takes the next free port when 3000, 8000, 3001 or 8443 is
  in use, and saves it in `.env` (`WEB_PORT`, `API_PORT`, `STUDIO_PORT`, `API_HTTPS_PORT`).
- **Startup links:** the container prints the link for this computer and the network
  address phones use.
- The "Supabase did not become ready" warning on every install is gone (the check didn't
  send the API key). The database admin panel (Studio) can open tables again.
- `.env` is no longer copied into the image (`.dockerignore`), and is readable only by
  its owner. The public settings reach the build properly.
- Fonts are bundled instead of fetched from Google at build time, so builds work offline.
- `npm run lint` works again.
- A health check for the web container (`/api/health`).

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
