# Taximeter

**Self-hosted fleet dispatch and taxi-metering platform. One installation = one taxi company.**

A taxi company clones this repository, starts Docker, and immediately has its own server to
register its taxis, configure its own fares, dispatch rides, and monitor its fleet. Drivers and
passengers use two dedicated mobile apps that sync to *that company's* server.

> **En español:** [¿cuánto debería costar tu taxi?](https://mnavas.github.io/taximeter/) (tarifas con su
> fuente y un medidor para pasajeros) · [para cooperativas](https://mnavas.github.io/taximeter/empresas.html) ·
> [guía rápida de la central](docs/guia-cooperativas.md)

> **Open server, free to self-host.** This server platform is MIT licensed — run it yourself at no
> cost. The project is funded by **paid setup/hosting help** and the **companion driver & passenger
> apps** (free to use; their source is commercial). No commissions, ever.

![Live map](docs/screenshots/en/map.png)

| | |
|---|---|
| ![Overview](docs/screenshots/en/overview.png) | ![Fares with a live meter preview](docs/screenshots/fares.png) |
| **Overview**: who's on duty, free, on a trip, and today's takings | **Fares**: every amount, with a meter that prices a sample ride as you type |
| ![Reports](docs/screenshots/en/reports.png) | ![Taxis](docs/screenshots/fleet.png) |
| **Reports**: what each driver and taxi took, for any dates | **Taxis**: the fleet and what each serves |
| ![Linking a driver's phone](docs/screenshots/pairing.png) | ![Sign-in](docs/screenshots/login.png) |
| **Link a phone**: pick driver and taxi, the driver scans once | **Sign-in** |

---

## The three pieces

| Piece | What it is | Who runs it |
|---|---|---|
| **Server** | Docker Compose stack: web dashboard + database + realtime + API | The taxi company (self-hosted) |
| **Driver app** | Mobile app — accept ride requests, pick/confirm tier, run the meter | Each driver |
| **Passenger app** | Mobile app — see availability nearby, request a ride, track the assigned taxi | The riding public |

A phone pairs to a company's server by scanning a **QR code** — no app-store account linking, no
central cloud. Each install is an island.

**Android apps (Spanish and English):**

- Drivers: [download `taximeter-conductor.apk`](https://github.com/mnavas/taximeter/releases/download/conductor-v2.2.0/taximeter-conductor.apk).
  Works with a company, or alone with the published fares of 24 cities.
- Passengers: [download `taximeter-pasajero.apk`](https://github.com/mnavas/taximeter/releases/download/pasajero-v1.2.0/taximeter-pasajero.apk).
  They scan your company's code once.

With a company, both need server 0.3.0 or newer.

---

## What the company gets

- **Live fleet monitoring** — every active taxi on a map with its current route and last-update time.
- **Reports** — takings, trips and kilometres per driver, per taxi and per tier, for any dates, and a CSV file for Excel.
- **Every trip on record** — distance, waiting, route, payment, and *which fare/tier was applied*.
- **Company-owned fare engine** — the admin sets the amount for each metering parameter and defines service tiers (Económico, SUV, Lujo…).
- **Dispatch** — incoming ride requests are routed to available drivers; the passenger is notified when one accepts.

---

## Install it

**Windows 10 or 11**

1. Install [Docker Desktop](https://www.docker.com/products/docker-desktop/) and open it once.
2. [Download the ZIP](https://github.com/mnavas/taximeter/archive/refs/heads/main.zip), right-click it, choose **Extract All**, and put the folder where it can stay.
3. Double-click **install.bat** and answer its questions. If Windows says it protected your PC, click **More info**, then **Run anyway**.

**After that, on Windows:** open the folder, click its address bar, type `cmd` and press Enter. In the window that opens, type `taximeter start` (it prints the address to open), `taximeter stop` or `taximeter update`. After restarting the computer, just open Docker Desktop: the server comes back by itself, unless you had stopped it.

**Mac**

Install [Docker Desktop](https://www.docker.com/products/docker-desktop/) and open it once. Then in Terminal:

```bash
curl -fsSL https://github.com/mnavas/taximeter/archive/main.tar.gz | tar xz && cd taximeter-main && ./taximeter install
```

**Linux**

```bash
git clone https://github.com/mnavas/taximeter.git
cd taximeter
./taximeter install
```

The full walkthrough is in [Installation & First-Time Setup](docs/install.md).

---

## Documentation

| Guide | For |
|---|---|
| [Guía rápida para la central](docs/guia-cooperativas.md) (español) | Quien atiende la central: turnos, carreras y cuentas |
| [Installation & First-Time Setup](docs/install.md) | Standing up your server and configuring your company |
| [Daily Use](docs/daily-use.md) | Running dispatch: fleet map, requests, trips, settlement, trust |
| [Fleet & Fares](docs/fleet-and-fares.md) | Tiers, fare amounts, time rules, taxis, drivers, QR pairing |
| [Administration & Maintenance](docs/admin.md) | Backups, updates, SMTP, troubleshooting, CLI reference |
| [Phone-app API](docs/app-api.md) | The endpoints the driver and rider apps call |

---

## Status

v0.4.1: the self-hosted stack, management CLI, company dashboard (overview, live map, taxis, drivers
with QR phone linking, fares, settings with a printable rider QR), dispatch (ride request → accept
with ETA → rider's code check) and the **meter**: the driver app prices each ride with your tiers,
the server recalculates and saves it with its route, and the rider gets a receipt. Riders without
the app scan the same QR and get your phone number. **Reports** add up takings, trips and
kilometres per driver, taxi and tier for any dates, with a CSV file. The dashboard is in Spanish and English. See
[CHANGELOG.md](CHANGELOG.md).

Start it with `./taximeter start`: it prints a link for this computer and one for phones and other
devices on your network.

---

## How this is funded

The server platform (this repository) is **free and open** to self-host. The project is funded by:

- **Setup & hosting help** — paid assistance deploying, configuring, and running your instance.
- **Driver & passenger apps** — the companion mobile apps are free to use; their source is
  commercial and provided with paid plans (incl. custom-branded builds for your company).

No per-ride commission — ever.

## The public pages

`index.html`, `medidor.html`, `empresas.html` and `tarifas/` are the project's website: official taxi
fares with their sources, and a ride checker that runs in the phone's browser and sends nothing. They
aren't part of the server. Fares live in [tarifas/tarifas.json](tarifas/tarifas.json); every fare needs
a source. The website and the driver app both read that file, so changing it there is enough:

1. Edit the city in `tarifas/tarifas.json` and put today's date in `updated` at the top and in the city's `checked`.
2. Run `npm test` and `python3 site/build.py`.
3. Commit and push. The website changes in a few minutes; the driver app downloads the new fares by itself
   (twice a day at most, never during a ride), and tells the driver if their city changed.

An increase with a date can be written ahead in `next` (see Buenos Aires): it takes over on its day.

Tests: `npm test` (fares and reports), `tests/site.e2e.py` (the pages in a phone-sized browser).

## License

The server platform (this repository) is **MIT licensed** — see [LICENSE](LICENSE).

The driver and passenger apps are free to use, but their source is commercial and not included here.
