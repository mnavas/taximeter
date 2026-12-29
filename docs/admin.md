# Administration & Maintenance

Backups, updates, email (SMTP), troubleshooting, and the full CLI reference.

---

## The `./taximeter` CLI

All management runs through one command (`taximeter` on Windows):

```
./taximeter install      First-time setup (server URL, company, admin)
./taximeter start        Start all containers
./taximeter stop         Stop all containers
./taximeter restart      Restart all containers
./taximeter update       Pull the latest version, rebuild, and restart
./taximeter logs         Live logs (Ctrl+C to stop) — e.g. ./taximeter logs taximeter
./taximeter status       Show container status
./taximeter seed         Insert/update the company row from .env
./taximeter storage-setup Configure the media storage bucket + policies (idempotent)
./taximeter add-admin    Create a dashboard admin (email + password)
./taximeter backup       Save the database and the photos to backups/
./taximeter restore      Bring a backup back: ./taximeter restore backups/file.tar.gz
./taximeter hostname     List the URLs the server is reachable at
./taximeter keys         Show the generated secrets (truncated)
./taximeter help         Show all commands
```

---

## Ports

| Default port | Service | Access | Setting in `.env` |
|---|---|---|---|
| 3000 | Taximeter dashboard and the phone apps' API | Staff, drivers' and riders' phones | `WEB_PORT` |
| 3001 | Supabase Studio | Database admin. **No password**: only on the server itself | `STUDIO_PORT` |
| 8000 | Supabase API (Kong) | Used by the dashboard | `API_PORT` |
| 8443 | Supabase API over https | Optional | `API_HTTPS_PORT` |

If a port is already taken when you install, the installer picks the next free one and saves it
in `.env`; `./taximeter start` prints the links with the ports in use. Expose the dashboard port
to the internet for the apps to reach from mobile data.

To open Studio from another computer, make a tunnel: `ssh -L 3001:localhost:3001 you@server`, then
`http://localhost:3001`. Up to 0.4.0 it answered to the whole network: update if you run one of those.

---

## Backups

```bash
./taximeter backup
```

Saves the database (drivers, taxis, trips, accounts) and the photos in one
`backups/taximeter_<time>.tar.gz`. **Copy it to another computer or a USB drive**, somewhere only you
can open: it holds your customers' data.

```bash
./taximeter restore backups/taximeter_20270115_180000.tar.gz
```

Restoring replaces today's data with the backup's. It saves what you have now first and prints how to
undo it; if the database refuses the backup, nothing changes. Backups from older versions (`.sql`) work too.

> Up to 0.4.0, `restore` said "Database restored" and changed nothing on a server that already had
> data. If you relied on it, update and restore again.

---

## Updating

```bash
./taximeter update
```

This pulls the latest version (`git pull origin main`), rebuilds the app image, restarts, and then:

- updates `docker/kong.yml` (generated once at install) with any gateway fixes, and
- applies the database changes added since the first install (`supabase/migrations/0012` onwards;
  each is safe to run again, so `update` simply re-applies them all).

**Back up first.** After the v0.2.1 update, staff may need to sign in again once.

---

## Admin accounts

Create another dashboard admin:

```bash
./taximeter add-admin
```

Admin logins are managed by the auth service (GoTrue). On an accounts-off install, no email server
is needed — admins are created directly.

Only accounts marked **admin** can open the dashboard: `install` and `add-admin` mark them, and the
first `update` to v0.2.1 marks every account that existed before. **Public sign-up is off**: nobody
can create an account through the API, so the only way in is an account you made. Forgot the
password? Run `./taximeter add-admin` to make a new admin account.

---

## Email (SMTP) — only if you enable passenger accounts

Passenger accounts are **email-verified**. If you turn on optional or required passenger accounts,
GoTrue needs an SMTP sender to send verification emails. Set these in `.env` and restart:

```
SMTP_HOST=smtp.yourprovider.com
SMTP_PORT=587
SMTP_USER=...
SMTP_PASS=...
SMTP_SENDER_NAME=YourCompany
SMTP_ADMIN_EMAIL=you@yourcompany.com
```

Anonymous-only installs need no SMTP at all.

---

## Passenger marks

Drivers can mark a passenger who didn't pay for a booked ride. The dashboard has no page to review or
clear marks yet; they are in the `mark` table (Studio, port 3001).

---

## Security

- All secrets (`POSTGRES_PASSWORD`, `JWT_SECRET`, Supabase keys) are generated at install into
  `.env`. **Keep `.env` private** and never commit it — it's git-ignored.
- `docker/kong.yml` is generated from the template with your real keys and is also git-ignored.
- Put the server behind HTTPS (a reverse proxy such as Caddy or Nginx with a certificate) for
  production; phones should pair over `https://`.
- Never remove `127.0.0.1` from Studio's port in `docker-compose.yml`: it has no password.

---

## Troubleshooting

**A service keeps restarting.** Check its logs:
```bash
./taximeter logs auth
./taximeter logs rest
./taximeter logs db
```

**`password authentication failed` for `supabase_auth_admin` / `authenticator`.** The service roles
weren't created — the database was initialised before the role bootstrap ran. On a fresh install
this is handled automatically; if you hit it, you have stale data: back up anything you need, then
reset the database volume and reinstall:
```bash
docker compose down -v
./taximeter install
```
⚠️ `down -v` **erases the database** — only do this on an install with no data you need.

**`realtime` keeps restarting on `ulimit`.** The container needs a higher open-file limit; this is
set in `docker-compose.yml` (`ulimits: nofile`). Ensure your Docker daemon allows it.

**Studio shows "unhealthy".** Cosmetic — Studio's healthcheck expects a `pg-meta` service that
isn't part of this stack. Studio still works.

**Can't reach the dashboard from a phone, or the Settings page warns "Phones can't reach this server
address".** The server URL in the QR codes comes from `NEXT_PUBLIC_APP_URL` and
`NEXT_PUBLIC_SUPABASE_URL` in `.env`. If they say `localhost` or `127.0.1.1`, only this computer can
open them. Run `./taximeter hostname` to see this computer's network address, put it in both values
(ports 3000 and 8000), and run `./taximeter update`. For riders on mobile data, use a public address
or domain and open the ports / set up your reverse proxy. (Before v0.2.1 the installer could pick
`127.0.1.1` by mistake on Ubuntu.)

**Signing in does nothing / bounces back to the sign-in page.** Fixed in v0.2.1: update with
`./taximeter update`. (The server looked for the session under a different name than the browser
saved it.)

**Check everything is up:**
```bash
./taximeter status
```

---

## Where things live

| Path | What |
|---|---|
| `.env` | All configuration and secrets (git-ignored) |
| `docker/kong.yml` | Generated gateway config (git-ignored) |
| `supabase/migrations/` | Database schema, run in order on a fresh DB |
| `backups/` | Your backups: private, copy them elsewhere |
