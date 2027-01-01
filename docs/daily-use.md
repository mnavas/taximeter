# Daily Use Guide

How you run dispatch day-to-day with Taximeter: monitoring the fleet, handling ride requests,
trips, settlement, and passenger trust.

---

## The dashboard at a glance

The dashboard is in Spanish and English: the button at the bottom of the menu changes it, and **Settings → Language**
sets it for the office. This guide uses the English names; in Spanish the menu shows them as **Resumen**
(Overview), **Mapa en vivo** (Live map), **Taxis**, **Conductores** (Drivers), **Tarifas** (Fares),
**Reportes** (Reports) and **Ajustes** (Settings).

After signing in you land on **Overview**:

- Four live numbers: taxis **on duty** (and how many lost signal), **free now**, **on a trip**, and
  **takings today** (trips and kilometres). Click any of them to open the live map.
- **Trips today**: every trip running now and every one finished today, with driver, plate, tier,
  how it was paid and what it cost.
- **Get on the road**: a setup checklist (name your company, set fares, add taxis, add drivers, link
  a driver's phone) that ticks itself off and disappears once everything is done.

The menu on the left takes you to each area:

| Area | What it's for |
|---|---|
| **Live map** | Every on-duty taxi, where it is, and when it last reported in |
| **Taxis** | Your vehicles, the tiers each serves, and whether it's free, on a trip or off duty |
| **Drivers** | Your drivers, whose phone is linked, and the pairing code |
| **Fares** | Every amount the meter charges, per tier, with a live price preview |
| **Reports** | Takings, trips and kilometres per driver, taxi and tier, for any dates, with a CSV file |
| **Settings** | Company, finding a taxi, the meter, payments, riders, and the rider QR poster |

---

## Monitoring the fleet (Live map)

Each on-duty taxi shows on the map as a label with its plate:

- **Yellow** = free for a ride, **white** = on a trip, **faded grey** = no signal for 2 minutes.
- The list on the right shows every taxi on duty, free ones first, with speed and when it last
  reported in. Click one to fly to it; **Show all** frames the whole fleet again.
- The map refreshes every 4 seconds by itself; you never need to reload.

A faded taxi usually means that driver lost signal. Their trips are not lost: they sync when the
phone reconnects.

---

## The ride request flow

1. A passenger requests a ride (optionally choosing a tier).
2. Taximeter offers it to eligible, available, nearby drivers.
3. The first driver to **accept** gets the trip — **declaring an estimated time to reach the
   pickup** — and the passenger is notified and shown the taxi's plate, the driver's photo and name,
   the car's color and model, and a **verification code**.
4. The passenger sees that **ETA as a countdown** (from the driver's declared time + the pickup
   distance) — not a live map. The declared ETA vs. the actual pickup time is recorded so you can
   check driver punctuality.

Passengers only ever see **how many** taxis are near and available — never a live map of individual
taxis. Only their assigned taxi's position is shared, and only after a driver accepts.

---

## Tiers at pickup

When the driver starts a trip they pick the **tier**. The app pre-selects the right tier for the
current time (using your time rules) and the driver can switch among the tiers that vehicle is
allowed to serve. Optionally the driver confirms the passenger's **verification code** before the
meter starts — this guards against picking up the wrong person.

Because every trip stores the **tier that was applied** plus a snapshot of its amounts, you can
always see which tier a driver used on any route, at what time, and whether the fare matched.

---

## Settlement: cash or QR

At the end of a trip the driver app shows the fare. The driver chooses how it's paid:

- **Cash** — the driver taps "paid cash." Done.
- **QR** — the driver shows their payment QR (DeUna, Produbanco, or another Ecuador wallet) with the
  amount. The passenger pays in their own bank app and shows the driver the receipt; the driver taps
  "Ya pagó."

If a payment never completes, the driver can leave the trip **unpaid** and **mark** the passenger
(see below). Taximeter never holds or moves money — it only records how each trip was settled.

---

## Passenger trust: marks

- **New passengers** can request and ride. Drivers see that they have no history and decide.
- Passengers build a record: rides completed, and any marks. The driver sees it before accepting.
- When a booked ride isn't paid, the driver can **mark** the passenger ("no pagó"). The mark stays
  with that passenger's app registration, and later drivers see it.

Not built yet: star ratings, and clearing marks from the dashboard.

---

## Reports (Reportes)

Pick the days (today, yesterday, this week, this month, last month, or any two dates up to a year)
and see:

- **Takings**, split into cash, QR and unpaid, with trips, kilometres and hours on the meter,
- totals **per day** (per month for long periods) and trips **per hour of the day**,
- the same totals **per driver**, **per taxi** and **per tier**, with takings per kilometre,
- the latest 50 trips. **Descargar para Excel (CSV)** has every trip of the period.

A trip belongs to the day it **ended**, in your company's time zone. Cancelled trips aren't counted.
"Km" are kilometres with a passenger; time on duty and empty kilometres aren't recorded by the server.

---

## A normal shift

1. Drivers go **on duty** in the driver app; they appear on your Live map.
2. Requests come in and drivers accept them; passengers are matched and tracked.
3. Trips run on your fares; drivers settle each by cash or QR.
4. You watch the map, keep an eye on last-update times, and see which rides were left unpaid.
5. At day's end (or any range), you pull per-driver reports.

> **Availability:** the server, admin dashboard, live fleet map, QR pairing, availability counts, and
> dispatch (request → accept with ETA) are built. The driver and passenger apps are rolling out; the
> in-trip meter and settlement land next. This guide describes the full workflow end to end.
