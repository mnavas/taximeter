# Fleet & Fares

Everything about the pieces you control as the company: service tiers, fare amounts, time rules,
taxis, drivers, and pairing phones by QR.

---

## Service tiers

A **tier** is a class of service — for example **Económico**, **Shared**, **SUV**, **Luxury**. You
define as many as you like in **Fares**. Taximeter seeds **Económico** and **SUV** as examples on
install.

Each taxi declares which tiers it may serve (an SUV might serve both *SUV* and *Economy*). A driver
can only apply a tier the vehicle is allowed to serve.

---

## Fare parameters

You set the amount for each parameter, per tier. Nothing is charged that you didn't configure.

| Parameter | Meaning |
|---|---|
| `flagfall` | Base amount charged at the start of the trip |
| `per_km` | Charge per kilometre travelled |
| `per_min_wait` | Charge per minute of waiting / slow traffic |
| `night_surcharge` | Extra applied during a night window |
| `booking_fee` | Extra for a dispatched (requested) ride vs. a street hail |
| `minimum_fare` | The floor — the trip never costs less than this |

The meter computes:

```
fare = flagfall
     + per_km       × distance
     + per_min_wait × waiting   (only if waiting-time billing is on)
     + booking_fee              (if the ride was dispatched)
     + night_surcharge          (if a night window is active)
fare = max(fare, minimum_fare)
```

### Waiting-time billing

In **Settings** you choose whether to bill waiting time at all:

- **Off** — the meter bills distance only.
- **On** — a *speed-threshold* model: below your configured speed (e.g. 10 km/h) the meter bills
  **time** (`per_min_wait`); above it, **distance** (`per_km`). Never both at once, so stop-and-go
  traffic is billed fairly. The per-minute rate is each tier's `per_min_wait`.

---

## Time rules

> The dashboard has no editor for these rules yet; they are rows in the `tier_time_rule` table
> (Studio, port 3001). Without rules, a tier is always offered, and its night surcharge applies from
> 22:00 to 06:00.

Rules make a tier's availability or surcharge depend on the hour and day:

- **Availability window** — the tier is only offerable within the window.
  *Example:* `Luxury` available `20:00–04:00`.
- **Surcharge window** — a surcharge applies within the window.
  *Example:* night surcharge active `22:00–06:00`, every day.

When a driver starts a trip, the app resolves the default tier for the current time from these
rules, and the driver may override to any other tier that's currently eligible for that vehicle.

---

## Taxis

In **Taxis**, click **Add a taxi** and fill in:

| Field | Notes |
|---|---|
| Plate | Required |
| Make / Model | Shown to the passenger after assignment |
| Color | Shown to the passenger (helps them spot the car) |
| Photo | Vehicle photo |
| Allowed tiers | Which tiers this vehicle may serve |

The list shows each taxi's plate, vehicle, tiers, and whether it's **free**, **on a trip**, **off
duty** or has **no signal**. **Suspend** takes a taxi out of service without deleting its history;
**Reactivate** brings it back.

---

## Drivers

In **Drivers**, click **Add a driver** and fill in:

| Field | Notes |
|---|---|
| Name | Shown to the passenger after assignment |
| Photo | Shown to the passenger |
| Licence | Your records |
| Phone | Contact |
| Payment QR | Their wallet/bank QR, used when payment scope is *per-driver* |

The list shows whether each driver's phone is linked, to which taxi, and when it was last seen.
Suspend a driver to block them from going on duty without deleting their trips.

### Per-driver vs. company payment QR

In **Settings → Payments**:

- **To each driver** (default): each driver shows their own QR; fares go to the driver's account.
- **To the company**: all digital payments use one company QR you configure.

---

## Pairing a driver's phone (QR)

Phones join your server by scanning a QR — no app-store account linking, no central cloud.

1. In **Drivers**, go to **Link a driver's phone** (or click **Link a phone** at the top).
2. Pick the driver and the taxi they'll drive, then click **Show code**.
3. The driver opens **Taximeter Driver**. A phone that isn't linked yet opens straight to the camera
   ("Escanea el QR de tu central"); they point it at the code. **Print** gives a paper copy.
4. The app receives a scoped token, learns which taxi it's bound to, and downloads your current fare
   config (so the meter works even offline). The driver's row now says **Phone linked**.

Camera can't read it? Under the QR the dashboard shows the server address and a short code
(`K7Q2-M9XD`); the driver taps **Escribir el código** and types both. Case and the dash don't matter.

A code works once and shows a countdown until it expires; **New code** makes another. The phone's
token is long-lived. Revoking one lost phone from the dashboard isn't built yet.

---

## The public passenger QR

Your company has one **public QR** passengers scan to hail your fleet. **Settings → Your rider QR**
shows it as a ready-to-print poster ("¿Necesitas un taxi?") with your name and contact; click **Print
poster**. Put it in taxis, at stands and on your website. It only lets the passenger app see
availability counts and create requests, never your fleet's positions.

If the dashboard warns **"Phones can't reach this server address"**, the address inside the QR is
one only this computer can open (`localhost` or `127.…`). Fix it before printing: see
[admin.md](admin.md#troubleshooting).

## Editing fares

In **Fares**, each tier is one card: its name, description and all six amounts, with one **Save**
button. Next to it, a meter shows what a sample ride costs as you type. Drag **Distance** and
**Waiting**, and toggle **Booked in app** and **At night** to see the booking fee and night
surcharge added. If waiting-time billing is off in Settings, the waiting amount is greyed out.
**Add a tier** is at the bottom; then tick the new tier on the taxis that may serve it.

> **Availability:** fare editing, fleet/driver registration, and driver pairing-QR generation are
> built into the dashboard today (example tiers are seeded on install). Time-of-day tier rules and
> driver/car photo refinements are still being polished.
