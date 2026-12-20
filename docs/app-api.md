# Phone-app API

The endpoints the driver and rider apps call on a company's server (v0.3.0). All of them
take and return JSON. Except pairing, each needs `Authorization: Bearer <device token>`; a
driver token can't use rider endpoints and the other way round. These routes allow
cross-origin calls (`Access-Control-Allow-Origin: *`): they use tokens, never cookies.

## Pairing

`POST /api/pair`

- Driver: `{ "kind": "driver", "pairing_token": "K7Q2-M9XD" }`. The code comes from
  Drivers → Link a driver's phone and works once. Typed codes are accepted in any case,
  with or without the dash. 400 `invalid or expired pairing code`.
- Rider: `{ "kind": "passenger" }`. An anonymous device, no code needed.
- Returns `{ token, company, taxi?, driver? }`.

The rider QR (Settings → Your rider QR) is the link `http://<server>/rider`. The app takes
the server address from it; a phone camera opens the `/rider` page with the company's
phone number instead.

`GET /api/health` → `{ ok: true }` (no token).

## Driver

| Call | Returns / does |
|---|---|
| `GET /api/driver/config` | company billing rules (`wait_billing`, `wait_speed_threshold` km/h, `timezone`, `currency`), the driver and taxi, the tiers this taxi may use with their parameters and time rules, `payment { qr_url, label }` (per driver or company, as set in Settings), and a `version` hash |
| `POST /api/driver/location` `{ lat, lng, heading, speed, on_duty, available }` | updates the taxi's live position |
| `GET /api/driver/requests` | pending requests near the taxi: `id, distance_m, expires_at, desired_tier_id, rider { registered, rides_completed, flags }`. Never the rider's code. |
| `POST /api/requests/accept` `{ request_id, eta_min }` | `{ ok, trip_id }`; 409 if another taxi took it. The taxi stops being available. |
| `GET /api/driver/dispatch?trip=` | a booked trip's state, pickup point and `request_status` (shows a rider's cancel). Without `trip`: the driver's open booked trip. |
| `POST /api/driver/verify` `{ trip_id, code }` | `{ ok }`; marks the code checked when right |
| `PUT /api/driver/trips` | creates or updates a trip (below) |
| `GET /api/driver/trips` | the last 60 trips and today's totals in the company's time zone (`trips, takings, cash, qr, unpaid, km`) |

### `PUT /api/driver/trips`

```json
{ "client_id": "made on the phone", "trip_id": "for booked rides, else null", "tier_id": "…",
  "status": "active | completed | cancelled", "started_at": "ISO", "ended_at": "ISO | null",
  "distance_m": 4200, "billed_distance_m": 3900, "wait_s": 150, "duration_s": 540,
  "payment_method": "cash | qr | null", "settlement_status": "unpaid | pending | settled",
  "mark_non_payment": false, "app_fare": 2.76,
  "route": [[lat, lng, unix_ms, speed_kmh_or_null]] }
```

- The same `client_id` (or `trip_id`) updates the same trip, so the app can resend safely
  after losing signal. Without a `trip_id` it's a street hail.
- **The server prices the trip** with `lib/meter/fare.ts` (flagfall, per km on the billed
  distance, waiting minutes if billed, booking fee for booked rides, night surcharge by
  start time in the company's time zone, minimum fare). It stores the total, its lines and
  a snapshot of the tier. `app_fare` is only kept for comparison.
- `status: active` with a booked trip sets the pickup time (the rider sees "riding"). Any
  other status frees the taxi. Route points replace earlier ones.
- `mark_non_payment` on a booked ride adds a mark to the rider's record.
- Returns `{ id, fare_total, lines }`. Errors: 409 `{ cancelled: true }` (the rider
  cancelled), 403 (another driver's trip), 422 (tier not allowed for this taxi).

## Rider

| Call | Returns / does |
|---|---|
| `GET /api/passenger/config` | `company { name, contact, currency }`, `request_timeout_s`, the tiers available now (`flagfall, per_km, minimum_fare, booking_fee`), `open_ride` |
| `GET /api/availability?lat=&lng=` | `{ near, available }`: counts only, never positions |
| `POST /api/requests` `{ lat, lng, tier_id? }` | `{ id, code, expires_at }`. An open ride is returned instead with `existing: true`. 422 if the tier isn't available now. |
| `GET /api/requests/status?id=` | the ride's state (below) |
| `POST /api/requests/cancel` `{ id }` | while searching or while the taxi is coming; frees the taxi. 409 once riding. |
| `GET /api/passenger/trips` | the rider's finished rides (figures, no route) |

### Ride state

`phase` is one of `searching` → `coming` → `riding` → `done`, or `cancelled` / `expired`.
A pending request past its time becomes `expired` on the next check.

```json
{ "id": "…", "phase": "coming", "status": "accepted", "created_at": "…", "expires_at": "…",
  "accepted_at": "…", "eta_declared_min": 4, "pickup_distance_m": 220,
  "verification_code": "867185", "driver_name": "…", "driver_photo": null,
  "plate": "ABC-1234", "car": "Chevrolet Sail amarillo", "trip": null }
```

Taxi details and the code appear only once a taxi accepts; `trip` (total, lines, distance,
time, waiting, tier, payment) only when `done`. `status` keeps the request's own value for
older apps.
