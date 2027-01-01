# Installation & First-Time Setup

This guide walks you through installing Taximeter and getting your company server ready. No
programming knowledge required.

> **One install = one taxi company.** Everything runs on your own server; there is no shared cloud
> and no per-ride commission.

---

## What you need

### The server

Taximeter runs in Docker on any machine that stays on 24/7. Because drivers and passengers connect
over the internet, the server must be **reachable from outside your local network** — a small VPS
(cloud server) with a public address is the simplest option, or an on-premises machine with a
fixed public IP / port-forwarding.

| | Minimum | Recommended |
|---|---|---|
| RAM | 4 GB | 8 GB |
| Storage | 20 GB free | 40 GB free |
| System | Ubuntu 22, Debian 12, or any Docker host | A small cloud VPS |
| Network | A public address drivers/passengers can reach | A domain name + HTTPS |

### Reachability

- Drivers and passengers pair their phones to your server by scanning a **QR code** that contains
  your server URL, so that URL must work from a phone on mobile data — not just your office WiFi.
- A domain name (e.g. `dispatch.mitaxi.com`) with HTTPS is strongly recommended for production.
- For a first test you can run everything on your laptop and reach it at `http://localhost:3000`.

> **Tip:** Give the server a fixed address (static IP or a domain) so the pairing QR codes never
> stop working.

---

## Step 1 — Download Taximeter

Open a terminal on the server and run:

```bash
git clone https://github.com/mnavas/taximeter
cd taximeter
```

The server platform is free and open source (MIT). If you don't have Git, download the ZIP from
GitHub and extract it to a folder named `taximeter`.

---

## Step 2 — Run the install wizard

**Linux / Mac:**
```bash
./taximeter install
```

**Windows:** double-click `install.bat` in the folder. If Windows says it protected your PC, click
**More info**, then **Run anyway**. (Or type `taximeter install` in Command Prompt.)

**After that, on Windows:** open the folder, click its address bar, type `cmd` and press Enter. In the window that opens, type `taximeter start` (it prints the address to open), `taximeter stop` or `taximeter update`. After restarting the computer, just open Docker Desktop: the server comes back by itself, unless you had stopped it.

The wizard asks a few questions, then does everything automatically:

**Question 1 — Server URL**
It shows a numbered list of your machine's addresses. Pick the one drivers and passengers will
reach (for a cloud server, the public address or your domain). If unsure on a laptop test, pick
`http://localhost:3000`.

**Question 2 — Company name**
Shown in the dashboard and the apps. You can change it later in Settings.

**Question 3 — Admin email and password**
Your login for the Taximeter dashboard. Use a real email you own; the password must be at least 6
characters and is entered twice to confirm.

After answering, the wizard:
- Installs Docker if needed (first time only),
- Builds and starts all services (a few minutes the first time),
- Creates the database, your company, and your admin account.

When it finishes you'll see something like:

```
✓ Taximeter is running!

  On this computer:  http://localhost:3000/dashboard        company dashboard
  On your network:   http://192.168.1.20:3000/dashboard     from another computer or tablet
                     http://192.168.1.20:3000               the server address the driver and passenger apps use
  Database admin:    http://localhost:3001                  keep private
```

Open a dashboard link and sign in. `./taximeter hostname` prints these links again any time.

The **On your network** address is the one inside every QR code, so phones must be able to open it.
If it isn't right, see [admin.md → Troubleshooting](admin.md#troubleshooting).

---

## Step 3 — Configure your company

Go to **Settings** (**Ajustes** in Spanish) in the dashboard. **Language** is there too. Everything here is yours to control:

| Setting | What it does |
|---|---|
| **Company info** | Name, timezone, contact. |
| **Availability radius** | How close a taxi must be to count as "near" a passenger (default 3 km). |
| **Request timeout** | How long a ride request stays offerable before it expires (default 60 s). |
| **Waiting-time billing** | Turn on to bill waiting time; set the speed threshold below which time is billed instead of distance. Off = distance only. |
| **Payment QR scope** | Whether each **driver** shows their own payment QR, or the whole company uses one **company** QR. |
| **Payment fraud check** | Optionally OCR-check shared payment proofs for duplicates. |
| **Require passenger accounts** | Off by default (anonymous rides allowed). Turn on to require every passenger to have a verified account. |

> Passenger accounts are email-verified. If you enable them, configure SMTP so verification emails
> can be sent — see [admin.md](admin.md).

---

## Step 4 — Set your fares and tiers

Go to **Fares**. You decide every amount. Taximeter ships with example **Económico** and **SUV**
tiers so you have a starting point.

For each tier (e.g. Economy, Shared, SUV, Luxury) set:

| Parameter | Meaning |
|---|---|
| **Flagfall** | Base amount at the start of a trip |
| **Per km** | Charge per kilometre |
| **Per min wait** | Charge per minute of waiting (only if waiting-time billing is on) |
| **Night surcharge** | Extra during a night window |
| **Booking fee** | Extra for a dispatched (requested) ride |
| **Minimum fare** | The floor — a trip never costs less |

You can also add **time rules** — for example, make *Luxury* only available after 20:00, or apply a
night surcharge from 22:00 to 06:00. See [fleet-and-fares.md](fleet-and-fares.md) for details.

---

## Step 5 — Register drivers and taxis

Go to **Taxis** and **Drivers** and use **Add a taxi** / **Add a driver**:

- **Taxis**: plate, make/model, colour, photo, and which tiers each vehicle may serve.
- **Drivers**: name, photo, licence, phone, and (if you use per-driver payment) their payment account.

Then, in **Drivers → Link a driver's phone**, pick the driver and taxi and click **Show code**. The driver scans it once in the driver app to link
their phone to your server and their taxi. If the camera can't read it, the driver taps **Escribir el código** and types the
server address and the short code shown under the QR (like `K7Q2-M9XD`). See [fleet-and-fares.md](fleet-and-fares.md).

---

## Step 6 — Share your passenger QR

Passengers hail your company by scanning your **public company QR**. In **Settings → Your rider QR**,
click **Print poster** and put it inside taxis, at stands and on your website. The QR is a link to your server's
`/rider` page:

- Scanned in the **Taximeter app**, it adds your company. From there riders see how many taxis are free nearby,
  request one, follow it, and get a receipt at the end.
- Scanned with the **phone's own camera**, it opens a page with your company's phone number. Nobody has to install
  anything to get a taxi.

Set your company's phone number in **Settings** so that page (and the app's "Llamar a la central") can show it.

---

## Step 7 — Test before going live

1. Open the Dashboard and confirm your fares, tiers, drivers, and taxis look right.
2. Pair one driver phone and bring it on duty — confirm the taxi appears on the **Live map** with a
   recent update time, and the Overview's checklist reaches the end.
3. From the rider app, request a ride and confirm the driver receives and can accept it, and that the rider sees
   the plate and the code.
4. Run a short trip on the driver's meter, take payment, and confirm the rider's receipt shows the same total.

---

## Auto-start on boot

All services use `restart: unless-stopped`, so Taximeter comes back automatically after a reboot or
power loss. Wait a couple of minutes after the machine starts, then check the Dashboard.

---

## Where to next

- Running dispatch day-to-day → [daily-use.md](daily-use.md)
- Fares, tiers, drivers, taxis, pairing → [fleet-and-fares.md](fleet-and-fares.md)
- Backups, updates, SMTP, troubleshooting, CLI → [admin.md](admin.md)

> **Note on availability:** the server, dashboard, live map, QR pairing, dispatch, the driver's meter
> and payment, and the rider's request-to-receipt flow are built (server 0.3.0, apps 1.0.0). Trip
> lists and reports on the dashboard arrive in v0.4.
