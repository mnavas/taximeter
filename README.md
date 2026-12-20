# Taximeter

**Self-hosted fleet dispatch and taxi-metering platform. One installation = one taxi company.**

A taxi company clones this repository, starts Docker, and immediately has its own server to
register its taxis, configure its own fares, dispatch rides, and monitor its fleet. Drivers and
passengers use two dedicated mobile apps that sync to *that company's* server.

> **Open server, free to self-host.** This server platform is MIT licensed — run it yourself at no
> cost. The project is funded by **paid setup/hosting help** and the **companion driver & passenger
> apps** (free to use; their source is commercial). No commissions, ever.

![Live map](docs/screenshots/map.png)

| | |
|---|---|
| ![Overview](docs/screenshots/overview.png) | ![Fares with a live meter preview](docs/screenshots/fares.png) |
| **Overview**: who's on duty, free, on a trip, and today's takings | **Fares**: every amount, with a meter that prices a sample ride as you type |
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

---

## What the company gets

- **Live fleet monitoring** — every active taxi on a map with its current route and last-update time.
- **Per-driver route history** — distance, hours worked, earnings, and *which fare/tier was applied* on every trip.
- **Company-owned fare engine** — the admin sets the amount for each metering parameter and defines service tiers (Economy, Shared, SUV, Luxury) with optional time-of-day rules.
- **Dispatch** — incoming ride requests are routed to available drivers; the passenger is notified when one accepts.

---

## Documentation

| Guide | For |
|---|---|
| [Installation & First-Time Setup](docs/install.md) | Standing up your server and configuring your company |
| [Daily Use](docs/daily-use.md) | Running dispatch: fleet map, requests, trips, settlement, trust |
| [Fleet & Fares](docs/fleet-and-fares.md) | Tiers, fare amounts, time rules, taxis, drivers, QR pairing |
| [Administration & Maintenance](docs/admin.md) | Backups, updates, SMTP, troubleshooting, CLI reference |
| [Phone-app API](docs/app-api.md) | The endpoints the driver and rider apps call |

---

## Status

v0.3.0: the self-hosted stack, management CLI, company dashboard (overview, live map, taxis, drivers
with QR phone linking, fares, settings with a printable rider QR), dispatch (ride request → accept
with ETA → rider's code check) and the **meter**: the driver app prices each ride with your tiers,
the server recalculates and saves it with its route, and the rider gets a receipt. Riders without
the app scan the same QR and get your phone number. Reports arrive in v0.4. See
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

## License

The server platform (this repository) is **MIT licensed** — see [LICENSE](LICENSE).

The driver and passenger apps are free to use, but their source is commercial and not included here.
