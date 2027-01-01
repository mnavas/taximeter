#!/usr/bin/env python3
"""Taximeter CLI — install, start, stop, update, and manage your company server."""

import base64
import getpass
import hashlib
import hmac
import json
import os
import platform
import re
import secrets
import shutil
import socket
import subprocess
import sys
import tarfile
import tempfile
import time
from pathlib import Path
from urllib.parse import urlparse

# ── Platform ──────────────────────────────────────────────────────────────────

def _cmd():
    return "taximeter" if platform.system() == "Windows" else "./taximeter"

# ── Colors ────────────────────────────────────────────────────────────────────

def _supports_color():
    if platform.system() == "Windows":
        try:
            import ctypes
            ctypes.windll.kernel32.SetConsoleMode(
                ctypes.windll.kernel32.GetStdHandle(-11), 7)
            return True
        except Exception:
            return False
    return sys.stdout.isatty()

_COLOR = _supports_color()

for _stream in (sys.stdout, sys.stderr):          # ✓ and accents, also when Windows redirects the output
    if hasattr(_stream, "reconfigure"):
        _stream.reconfigure(encoding="utf-8", errors="replace")

def _c(text, code): return f"\033[{code}m{text}\033[0m" if _COLOR else text
def green(t):  return _c(t, "32")
def yellow(t): return _c(t, "33")
def red(t):    return _c(t, "31")
def cyan(t):   return _c(t, "36")
def bold(t):   return _c(t, "1")
def dim(t):    return _c(t, "2")

def ok(msg):      print(green("✓ ") + msg)
def warn(msg):    print(yellow("⚠ ") + msg)
def err(msg):     print(red("✗ ") + msg)
def info(msg):    print(cyan("→ ") + msg)
def step(n, msg): print(f"\n{bold(str(n) + '.')} {msg}")

# ── Helpers ───────────────────────────────────────────────────────────────────

HERE = Path(__file__).parent.resolve()

# Files are always UTF-8 with Unix line endings: Windows would otherwise use its own.
def _read(path) -> str:
    return path.read_text(encoding="utf-8")

def _write(path, text: str):
    path.write_bytes(text.encode("utf-8"))

def run(cmd, check=True):
    subprocess.run(cmd, shell=True, check=check, cwd=HERE)

def run_ok(cmd):
    r = subprocess.run(cmd, shell=True, capture_output=True, cwd=HERE)
    return r.returncode == 0

def ask(prompt, default=None):
    suffix = f" [{default}]" if default else ""
    val = input(f"  {prompt}{suffix}: ").strip()
    return val or default or ""

def ask_password(prompt="Password (min 6 chars)"):
    while True:
        pw = getpass.getpass(f"  {prompt}: ")
        if len(pw) < 6:
            print(f"  {red('Password must be at least 6 characters — try again.')}")
            continue
        pw2 = getpass.getpass(f"  Confirm password: ")
        if pw == pw2:
            return pw
        print(f"  {red('Passwords do not match — try again.')}")

def ask_email(prompt="Admin email"):
    while True:
        email = ask(prompt).strip()
        if re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
            return email
        print(f"  {red('That does not look like a valid email — try again.')}")

def ask_yes(prompt, default=True):
    suffix = "[Y/n]" if default else "[y/N]"
    val = input(f"  {prompt} {suffix} ").strip().lower()
    return (val in ("y", "yes")) if val else default

def pick(prompt, options):
    print(f"\n  {prompt}")
    for i, label in enumerate(options):
        print(f"  {bold(str(i + 1) + '.')} {label}")
    print()
    while True:
        raw = input(f"  Enter number (1–{len(options)}): ").strip()
        try:
            n = int(raw)
            if 1 <= n <= len(options):
                return n - 1
        except ValueError:
            pass
        print(f"  Please enter a number between 1 and {len(options)}.")

# ── JWT generation (pure Python — no Node.js needed on host) ─────────────────

def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()

def _make_jwt(payload: dict, secret: str) -> str:
    header = _b64url(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    body   = _b64url(json.dumps(payload, separators=(",", ":")).encode())
    signing_input = f"{header}.{body}"
    sig = _b64url(
        hmac.new(secret.encode("utf-8"), signing_input.encode("utf-8"), hashlib.sha256).digest()
    )
    return f"{signing_input}.{sig}"

def generate_supabase_keys(jwt_secret: str):
    iat = int(time.time())
    exp = iat + 5 * 365 * 24 * 60 * 60
    anon_key    = _make_jwt({"role": "anon",         "iss": "supabase-demo", "iat": iat, "exp": exp}, jwt_secret)
    service_key = _make_jwt({"role": "service_role", "iss": "supabase-demo", "iat": iat, "exp": exp}, jwt_secret)
    return anon_key, service_key

# ── Docker ────────────────────────────────────────────────────────────────────

def ensure_docker():
    if not run_ok("docker --version"):
        err("Docker is not installed.")
        if platform.system() == "Linux":
            if ask_yes("Install Docker now?"):
                info("Running the official Docker install script…")
                run("curl -fsSL https://get.docker.com | sh")
                user = os.environ.get("USER", "")
                if user:
                    run(f"sudo usermod -aG docker {user}", check=False)
                ok("Docker installed.")
                print("  " + dim(f"You may need to log out and back in, then run: {_cmd()} install"))
                sys.exit(0)
        else:
            print(f"  Download Docker Desktop: {cyan('https://www.docker.com/products/docker-desktop/')}")
        sys.exit(1)

    if not run_ok("docker info"):
        err("Docker is installed but not running.")
        if platform.system() == "Linux":
            if ask_yes("Start Docker now?"):
                run("sudo systemctl start docker", check=False)
                time.sleep(2)
                if not run_ok("docker info"):
                    err("Could not start Docker. Try: sudo systemctl start docker")
                    sys.exit(1)
                ok("Docker started.")
                return
        else:
            print("  Please open Docker Desktop and wait for it to start, then try again.")
        sys.exit(1)

    if not run_ok("docker compose version"):
        err("Docker Compose plugin not found. Please update Docker Desktop.")
        sys.exit(1)

    ok("Docker is ready.")

# ── Git ───────────────────────────────────────────────────────────────────────

def ensure_git():
    if run_ok("git --version"):
        ok("Git is ready.")
        return
    err("Git is not installed.")
    print(f"  Install Git from: {cyan('https://git-scm.com/downloads')}")
    sys.exit(1)

def _get_latest():
    """Bring this folder up to date: with git if it was cloned, else by download."""
    if (HERE / ".git").exists():
        ensure_git()
        run("git pull origin main")
        return
    import shutil, tarfile, tempfile
    info("Downloading the latest version…")
    with tempfile.TemporaryDirectory() as tmp:
        file = Path(tmp) / "latest.tar.gz"
        subprocess.run(["curl", "-fsSL", "-o", str(file),
                        "https://github.com/mnavas/taximeter/archive/refs/heads/main.tar.gz"], check=True)
        with tarfile.open(file) as t:
            t.extractall(tmp)
        new = next(p for p in Path(tmp).iterdir() if p.is_dir())
        shutil.copytree(new, HERE, dirs_exist_ok=True)   # your settings and data are not in it

# ── Network ───────────────────────────────────────────────────────────────────

def get_local_ips():
    ips = set()
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.settimeout(0)
        s.connect(("10.254.254.254", 1))
        ips.add(s.getsockname()[0])
        s.close()
    except Exception:
        pass
    try:
        for info_t in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ips.add(info_t[4][0])
    except Exception:
        pass
    # Drop every loopback address: Ubuntu maps the hostname to 127.0.1.1, which
    # looks real but no phone or other computer can open.
    return sorted(ip for ip in ips if not ip.startswith("127."))

# ── .env helpers ──────────────────────────────────────────────────────────────

def port_free(port: int) -> bool:
    """True if nothing on this computer is listening on the port."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.3)
        return s.connect_ex(("127.0.0.1", port)) != 0


def pick_port(name: str, default: int, taken=()) -> int:
    """The default port, or the next free one if another app (ElGatoMenu,
    QuizBuilder…) already uses it."""
    port = default
    while port in taken or not port_free(port):
        port += 1
    if port != default:
        warn(f"Port {default} is in use by another app; {name} will use {bold(str(port))}.")
    return port


def _env_file():
    return HERE / ".env"

def _check_installed():
    if not _env_file().exists():
        err("Taximeter is not set up yet.")
        print("  Run " + bold(f"{_cmd()} install") + " first.")
        sys.exit(1)

def _print_urls(app_url=None):
    """Both links, every time: this computer, and the address phones on the network use."""
    web_port = _read_env_value("WEB_PORT") or "3000"
    studio_port = _read_env_value("STUDIO_PORT") or "3001"
    if not app_url or "127." in app_url:
        ips = get_local_ips()
        app_url = f"http://{ips[0]}:{web_port}" if ips else None
    print()
    print("  On this computer:  " + bold(cyan(f"http://localhost:{web_port}/dashboard")) + "   company dashboard")
    if app_url and "localhost" not in app_url:
        print("  On your network:   " + bold(cyan(app_url.rstrip("/") + "/dashboard")) + "   from another computer or tablet")
        print("                     " + cyan(app_url) + "   the server address the driver and passenger apps use")
    else:
        print("  On your network:   " + yellow("not set") + f" — run {bold(_cmd() + ' hostname')}")
    print("  Database admin:    " + cyan(f"http://localhost:{studio_port}") + dim("   only on this computer"))
    print()

def _read_env_value(key: str) -> str:
    env = _env_file()
    if not env.exists():
        return ""
    # Last match wins, matching docker-compose's handling of duplicate keys.
    val = ""
    for line in _read(env).splitlines():
        if line.startswith(f"{key}="):
            val = line[len(key) + 1:].strip()
    return val

def _sql_str(val: str) -> str:
    if not val:
        return "NULL"
    return "'" + val.replace("'", "''") + "'"

def _sql_bool(val: str) -> str:
    return "true" if str(val).strip().lower() in ("on", "true", "yes", "1") else "false"

def _sql_num(val: str, default: str) -> str:
    try:
        float(val)
        return val
    except (TypeError, ValueError):
        return default

# ── Commands ──────────────────────────────────────────────────────────────────

def _local_api_url() -> str:
    """The Supabase API as this computer reaches it (the CLI runs here, so
    localhost always works, even if the network address has changed)."""
    return f"http://localhost:{_read_env_value('API_PORT') or '8000'}"


def _wait_for_supabase(max_wait=120):
    import urllib.request
    health_url = f"{_local_api_url()}/auth/v1/health"
    info("Waiting for Supabase to be ready…")
    # The gateway answers 401 without the public key, which looked like "not ready"
    anon = _read_env_value("ANON_KEY")
    req = urllib.request.Request(health_url, headers={"apikey": anon} if anon else {})
    for _ in range(max_wait // 3):
        try:
            urllib.request.urlopen(req, timeout=2)
            ok("Supabase is ready.")
            return
        except Exception:
            time.sleep(3)
    warn("Supabase did not become ready in time. You may need to run seed/add-admin manually.")


def _company_seed_sql() -> str:
    """INSERT the single company row from .env (idempotent)."""
    name     = _read_env_value("COMPANY_NAME") or "My Taxi Company"
    tz       = _read_env_value("COMPANY_TIMEZONE") or "America/Guayaquil"
    contact  = _read_env_value("COMPANY_CONTACT")
    radius   = _sql_num(_read_env_value("AVAILABILITY_RADIUS_M"), "3000")
    timeout  = _sql_num(_read_env_value("REQUEST_TIMEOUT_S"), "60")
    wait_on  = _sql_bool(_read_env_value("WAIT_TIME_BILLING"))
    wait_thr = _sql_num(_read_env_value("WAIT_SPEED_THRESHOLD"), "10")
    qr_scope = _read_env_value("PAYMENT_QR_SCOPE") or "per_driver"
    fraud    = _sql_bool(_read_env_value("PAYMENT_FRAUD_CHECK"))
    req_acct = _sql_bool(_read_env_value("REQUIRE_PASSENGER_ACCOUNTS"))
    return (
        "INSERT INTO company ("
        "  name, timezone, contact, availability_radius_m, request_timeout_s,"
        "  wait_time_billing, wait_speed_threshold, payment_qr_scope,"
        "  payment_fraud_check, require_passenger_accounts"
        ") VALUES ("
        f"  {_sql_str(name)}, {_sql_str(tz)}, {_sql_str(contact)}, {radius}, {timeout},"
        f"  {wait_on}, {wait_thr}, {_sql_str(qr_scope)}, {fraud}, {req_acct}"
        ") ON CONFLICT (only_one) DO NOTHING;"
    )


def _psql(sql, check=True):
    """Runs SQL as the database owner; returns what it printed."""
    r = subprocess.run(
        ["docker", "compose", "exec", "-T", "-e", "PGOPTIONS=--client-min-messages=warning", "db",
         "psql", "-qtAX", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres"],
        input=sql if isinstance(sql, bytes) else sql.encode(), cwd=HERE,
        stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if check and r.returncode != 0:
        raise RuntimeError(r.stderr.decode(errors="replace").strip()[-600:])
    return r.stdout.decode(errors="replace").strip()


def cmd_seed():
    _check_installed()
    name = _read_env_value("COMPANY_NAME")
    if not name:
        warn("COMPANY_NAME not set in .env — seeding with a default name.")
    _psql(_company_seed_sql())
    ok(f"Company row seeded: {bold(name or 'My Taxi Company')}")


# Storage needs post-boot setup: its tables are created by the storage service on
# first start (after initdb), so the bucket, grants, and policies can't live in a
# migration. The role memberships are in 0000_roles.sh; the rest is applied here.
_STORAGE_SQL = """
grant anon, authenticated, service_role to supabase_storage_admin;
grant usage on schema storage to anon, authenticated, service_role;
grant all on all tables in schema storage to anon, authenticated, service_role;
grant all on all sequences in schema storage to anon, authenticated, service_role;
insert into storage.buckets (id, name, public) values ('media','media',true) on conflict (id) do nothing;
do $$ begin
  drop policy if exists tm_media_read on storage.objects;
  drop policy if exists tm_media_write on storage.objects;
  drop policy if exists tm_media_admin on storage.objects;
  create policy tm_media_admin on storage.objects for all to authenticated
    using (bucket_id='media' and auth.jwt()->'app_metadata'->>'role' = 'admin')
    with check (bucket_id='media' and auth.jwt()->'app_metadata'->>'role' = 'admin');
end $$;
"""


def _storage_setup(check_fail=True):
    try:
        _psql(_STORAGE_SQL)
        ok("Storage configured (media bucket + policies).")
    except Exception as e:
        (warn if not check_fail else err)(f"Storage setup failed: {e}")
        if check_fail:
            sys.exit(1)


def cmd_storage_setup():
    _check_installed()
    _storage_setup()


def _create_admin(email, password, service_key, supa_url):
    import urllib.request, urllib.error
    api_url = f"{supa_url}/auth/v1/admin/users"
    # app_metadata.role = admin is what lets an account into the dashboard (lib/auth.ts)
    payload = json.dumps({"email": email, "password": password, "email_confirm": True,
                          "app_metadata": {"role": "admin"}}).encode()
    req = urllib.request.Request(
        api_url, data=payload,
        headers={"Content-Type": "application/json",
                 "Authorization": f"Bearer {service_key}",
                 "apikey": service_key},
        method="POST",
    )
    with urllib.request.urlopen(req) as resp:
        return json.loads(resp.read())


def cmd_add_admin():
    _check_installed()
    print()
    print(bold("Add a dashboard admin account"))
    print()
    email    = ask_email()
    password = ask_password()
    service_key = _read_env_value("SERVICE_ROLE_KEY") or _read_env_value("SUPABASE_SERVICE_ROLE_KEY")
    try:
        data = _create_admin(email, password, service_key, _local_api_url())
        ok(f"Admin account created: {bold(email)}  (id: {data.get('id', '?')})")
    except Exception as e:
        err(f"Could not create admin account: {e}")
        sys.exit(1)


def cmd_install():
    print(f"\n{bold('Taximeter — Installation')}\n")

    env_file = _env_file()
    if env_file.exists():
        ok("Taximeter is already installed.")
        print("  Run " + bold(f"{_cmd()} start") + "   to start the server.")
        print("  Run " + bold(f"{_cmd()} status") + "  to check containers.")
        return

    step(1, "Checking Docker…")
    ensure_docker()

    env_example = HERE / ".env.example"
    if not env_example.exists():
        err(".env.example not found. Make sure you're in the Taximeter folder.")
        sys.exit(1)

    step(2, "Server URL")
    # Other apps on this computer may already use 3000/8000: take the next free ports.
    web_port    = pick_port("the dashboard", 3000)
    api_port    = pick_port("the Supabase API", 8000, taken=(web_port,))
    studio_port = pick_port("Supabase Studio", 3001, taken=(web_port, api_port))
    https_port  = pick_port("the HTTPS API", 8443, taken=(web_port, api_port, studio_port))
    print(f"  {dim('The address drivers and passengers reach this server on.')}")
    ips = get_local_ips()
    url_options = [f"http://{ip}:{web_port}" for ip in ips] + [f"http://localhost:{web_port}", "Enter manually"]
    idx = pick("Select the server URL:", url_options)
    if url_options[idx] == "Enter manually":
        app_url = ask("Server URL").rstrip("/")
    else:
        app_url = url_options[idx]
        ok(f"Using: {cyan(app_url)}")

    print()
    step(3, "Company name")
    company_name = ask("Taxi company name", default="My Taxi Company")

    print()
    step(4, "Admin account")
    print(f"  {dim('The login for the Taximeter dashboard.')}")
    print()
    admin_email    = ask_email()
    admin_password = ask_password()

    print()
    step(5, "Generating secrets…")
    postgres_password = secrets.token_urlsafe(20)
    jwt_secret        = secrets.token_hex(32)
    internal_secret   = secrets.token_urlsafe(20)
    anon_key, service_key = generate_supabase_keys(jwt_secret)
    ok("Secrets generated (Postgres password, JWT secret, Supabase keys).")

    parsed = urlparse(app_url)
    supa_url = f"{parsed.scheme or 'http'}://{parsed.hostname or 'localhost'}:{api_port}"
    lan_ip = parsed.hostname if re.match(r"^\d+\.\d+\.\d+\.\d+$", parsed.hostname or "") else ""
    env_content = (
        _read(env_example)
        .replace("change-me-strong-password", postgres_password)
        .replace("change-me-at-least-32-chars-random-string", jwt_secret)
        .replace("change-me-random-string", internal_secret)
        .replace("${ANON_KEY}",         anon_key)
        .replace("${SERVICE_ROLE_KEY}", service_key)
        .replace("\nANON_KEY=",         f"\nANON_KEY={anon_key}")
        .replace("\nSERVICE_ROLE_KEY=", f"\nSERVICE_ROLE_KEY={service_key}")
        .replace("http://localhost:3000", app_url)
        .replace("http://localhost:8000", supa_url)
        # Fill the empty placeholders in-place (don't append duplicate keys).
        .replace("\nCOMPANY_NAME=\n", f"\nCOMPANY_NAME={company_name}\n")
        .replace("\nADMIN_EMAIL=\n", f"\nADMIN_EMAIL={admin_email}\n")
    )
    if not env_content.endswith("\n"):
        env_content += "\n"
    env_content += (
        "\n# --- Ports on this computer (chosen at install; change here, then rebuild) ---\n"
        f"WEB_PORT={web_port}\nAPI_PORT={api_port}\nSTUDIO_PORT={studio_port}\nAPI_HTTPS_PORT={https_port}\n"
        "\n# --- This computer's network address, for the startup message ---\n"
        f"HOST_LAN_IP={lan_ip}\n"
    )
    _write(env_file, env_content)
    os.chmod(env_file, 0o600)   # secrets: readable by you only
    ok(".env saved.")

    kong_template = HERE / "docker" / "kong.yml.template"
    kong_out      = HERE / "docker" / "kong.yml"
    if kong_template.exists():
        _write(kong_out,
            _read(kong_template)
            .replace("${SUPABASE_ANON_KEY}",   anon_key)
            .replace("${SUPABASE_SERVICE_KEY}", service_key)
        )
        ok("docker/kong.yml written.")

    step(6, "Building and starting Taximeter…")
    print(f"  {dim('First run downloads images and builds the app — a few minutes.')}")
    run("docker compose up -d --build")

    step(7, "Initializing database…")
    _wait_for_supabase()
    db_ok = True
    try:
        _psql(_company_seed_sql())
        ok("Database initialized (company row seeded).")
    except Exception as e:
        db_ok = False
        warn(f"DB init failed: {e}. Run {bold(_cmd() + ' seed')} later.")

    # Storage setup (bucket + policies live outside migrations — see _storage_setup).
    _storage_setup(check_fail=False)

    step(8, "Creating admin account…")
    admin_ok = True
    try:
        _create_admin(admin_email, admin_password, service_key, f"http://localhost:{api_port}")
        ok(f"Admin account created: {bold(admin_email)}")
    except Exception as e:
        admin_ok = False
        warn(f"Could not create admin account: {e}")

    print()
    print("─" * 56)
    ok(bold("Taximeter is running!"))
    print()
    _print_urls(app_url)
    print()
    if not admin_ok:
        warn(bold("The admin account was NOT created."))
        print(f"  Run {bold(_cmd() + ' add-admin')} to create it, then log in.")
        print()
    if not db_ok:
        warn(bold("The database was NOT initialized."))
        print(f"  Run {bold(_cmd() + ' seed')} to initialize it.")
        print()
    print(f"  Run {bold(_cmd() + ' help')} to see all available commands.")
    print()


def cmd_start():
    _check_installed()
    info("Starting Taximeter…")
    run("docker compose up -d")
    print()
    ok(bold("Taximeter started."))
    print()
    _print_urls(_read_env_value("NEXT_PUBLIC_APP_URL"))
    print()


def cmd_stop():
    info("Stopping Taximeter…")
    run("docker compose down")
    ok("Taximeter stopped.")


def cmd_restart():
    _check_installed()
    info("Restarting Taximeter…")
    run("docker compose restart")
    ok(bold("Taximeter restarted."))
    _print_urls(_read_env_value("NEXT_PUBLIC_APP_URL"))


def cmd_logs():
    svc = sys.argv[2] if len(sys.argv) > 2 else ""
    run(f"docker compose logs -f {svc}".strip(), check=False)


def cmd_status():
    run("docker compose ps")


def _patch_kong() -> bool:
    """Bring an existing docker/kong.yml (generated once at install) up to date with template fixes."""
    kong = HERE / "docker" / "kong.yml"
    if not kong.exists():
        return False
    text = _read(kong)
    fixed = text.replace("url: http://realtime:4000/socket/",
                         "url: http://realtime-dev.supabase-realtime:4000/socket/")
    if fixed == text:
        return False
    _write(kong, fixed)
    ok("docker/kong.yml updated (live updates).")
    return True


def _apply_migrations():
    """Apply database changes added after the first install.

    supabase/migrations only runs by itself when the database is first created.
    From 0012 on, every migration is written to be safe to run again, so each
    update re-applies them all; 0000-0011 (the original schema) are skipped.
    """
    failed = []
    for f in sorted((HERE / "supabase" / "migrations").glob("*.sql")):
        if f.name[:4] < "0012":
            continue
        try:
            subprocess.run(
                ["docker", "compose", "exec", "-T", "-e", "PGOPTIONS=--client-min-messages=warning", "db",
             "bash", "-c", "PGPASSWORD=$POSTGRES_PASSWORD psql -q -v ON_ERROR_STOP=1 -U postgres -d postgres"],
                input=f.read_bytes(), check=True, cwd=HERE, stdout=subprocess.DEVNULL,
            )
            ok(f"Database: {f.name}")
        except subprocess.CalledProcessError:
            failed.append(f.name)
            err(f"Could not apply {f.name}. Run {bold(_cmd() + ' logs db')} to see why.")
    # PostgREST caches the schema: refresh it so new tables/functions are visible
    run("docker compose restart rest", check=False)
    return failed


def cmd_update():
    _check_installed()
    print(f"\n{bold('Taximeter — Update')}\n")
    step(1, "Saving a copy of your data, then pulling the latest version…")
    try:
        ok(f"Backup: backups/{_backup('_before-update').name}")
    except (RuntimeError, OSError) as e:
        warn(f"No backup was made ({e}).")
        if not ask_yes("Update anyway?", default=False):
            return
    _get_latest()
    # The rest runs from the file just downloaded: this process still holds the old one
    sys.exit(subprocess.run([sys.executable, str(HERE / "taximeter.py"), "_finish-update"], cwd=HERE).returncode)


def _finish_update():
    step(2, "Rebuilding app image…")
    run("docker compose build taximeter")
    step(3, "Restarting…")
    kong_changed = _patch_kong()
    run("docker compose up -d")
    if kong_changed:
        run("docker compose restart kong")
    step(4, "Updating the database…")
    _fill_env_defaults()
    _wait_for_supabase()
    _storage_setup(check_fail=False)
    failed = _apply_migrations()
    print()
    if failed:
        err(bold(f"The update is not complete: {', '.join(failed)} could not be applied."))
        print("  Your data is as it was. The backup made before the update is in backups/.")
        sys.exit(1)
    ok(bold("Taximeter updated and restarted."))
    _print_urls(_read_env_value("NEXT_PUBLIC_APP_URL"))


def _fill_env_defaults():
    """Installs from before 0.3.0 lack HOST_LAN_IP, which the app uses to print the
    'On your network' link at startup. Take it from the server address they chose."""
    if _read_env_value("HOST_LAN_IP"):
        return
    host = urlparse(_read_env_value("NEXT_PUBLIC_APP_URL")).hostname or ""
    if re.match(r"^\d+\.\d+\.\d+\.\d+$", host) and not host.startswith("127."):
        env = _env_file()
        text = _read(env)
        if not text.endswith("\n"):
            text += "\n"
        _write(env, text + f"\n# --- Network address (added by ./taximeter update) ---\nHOST_LAN_IP={host}\n")
        ok(f"Saved the network address ({host}) for the startup links.")
        run("docker compose up -d taximeter")


def cmd_hostname():
    ips = get_local_ips()
    print()
    if not ips:
        warn("No network addresses detected.")
        return
    print(bold("Taximeter is reachable at:"))
    web_port = _read_env_value("WEB_PORT") or "3000"
    _print_urls(f"http://{ips[0]}:{web_port}")
    for ip in ips[1:]:
        print("  Also:              " + cyan(f"http://{ip}:{web_port}"))
    print(dim("  If the network address above differs from NEXT_PUBLIC_APP_URL in .env, phones"))
    print(dim("  can't reach the server: set it (and NEXT_PUBLIC_SUPABASE_URL) and run update."))
    print()


_AUTH_TABLES    = ("auth.users", "auth.identities")
_STORAGE_TABLES = ("storage.buckets", "storage.objects")


def _backup(label=""):
    """Writes backups/taximeter_<time>.tar.gz with the database and every photo."""
    backup_dir = HERE / "backups"
    backup_dir.mkdir(exist_ok=True)
    out = backup_dir / f"taximeter_{time.strftime('%Y%m%d_%H%M%S')}{label}.tar.gz"
    tmp = Path(tempfile.mkdtemp(prefix=".tmp-", dir=backup_dir))
    try:
        dump, files = tmp / "database.sql", tmp / "files.tar"
        with open(dump, "wb") as f:
            r = subprocess.run(["docker", "compose", "exec", "-T", "db", "pg_dump", "-U", "postgres", "-d", "postgres",
                                "-n", "public", "-n", "auth", "-n", "storage"],
                               cwd=HERE, stdout=f, stderr=subprocess.PIPE)
        # pg_dump writes this line last: without it the file is cut short
        with open(dump, "rb") as f:
            f.seek(max(0, dump.stat().st_size - 400))
            whole = b"PostgreSQL database dump complete" in f.read()
        if r.returncode != 0 or not whole:
            raise RuntimeError("the database could not be read. Is Taximeter running?\n  "
                               + r.stderr.decode(errors="replace").strip()[-300:])
        with open(files, "wb") as f:
            r = subprocess.run(["docker", "compose", "exec", "-T", "storage", "tar", "-C", "/var/lib/storage", "-cf", "-", "."],
                               cwd=HERE, stdout=f, stderr=subprocess.PIPE)
        if r.returncode != 0:
            raise RuntimeError("the photos could not be read: " + r.stderr.decode(errors="replace").strip()[-300:])
        with tarfile.open(tmp / "all.tar.gz", "w:gz") as t:
            t.add(dump, "database.sql")
            t.add(files, "files.tar")
        try:
            os.chmod(tmp / "all.tar.gz", 0o600)   # it holds customers' data and accounts
        except OSError:
            pass
        os.replace(tmp / "all.tar.gz", out)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return out


def cmd_backup():
    _check_installed()
    info("Saving the database and the photos…")
    try:
        out = _backup()
    except (RuntimeError, OSError) as e:
        err(f"Backup failed: {e}")
        sys.exit(1)
    ok(f"Backup saved: {bold('backups/' + out.name)}  ({out.stat().st_size / 1e6:.1f} MB)")
    print(dim("  Copy it to a USB drive or another computer: a backup on this disk is lost with it."))


def _copy_blocks(dump):
    """Yields (table, columns, start, end) for every COPY block of a pg_dump file."""
    head = re.compile(rb'^COPY ([a-z_]+\.[a-z_0-9]+) \((.*)\) FROM stdin;$')
    with open(dump, "rb") as f:
        while True:
            line = f.readline()
            if not line:
                return
            m = head.match(line.rstrip(b"\r\n"))
            if not m:
                continue
            start = f.tell()
            while True:
                pos = f.tell()
                row = f.readline()
                if not row:
                    raise RuntimeError("this backup is cut short; use another one")
                if row.rstrip(b"\r\n") == b"\\.":
                    break
            yield m.group(1).decode(), m.group(2).decode(), start, pos


def _restore_sql(dump, with_files, out):
    """Writes one transaction to `out` that swaps today's data for the backup's.

    Only the rows are taken from the dump, never its CREATE statements: those fail on
    a database that already has the tables, which is why restoring used to change
    nothing. It also lets a backup from an older version go into a newer one.
    """
    # Not the tables an extension brings (PostGIS): they aren't the company's data
    live = set(_psql("select 'public.'||c.relname from pg_class c where c.relnamespace='public'::regnamespace and c.relkind='r' "
                     "and not exists (select 1 from pg_depend d where d.objid=c.oid and d.deptype='e')").split())
    columns = {}
    for row in _psql("select table_schema||'.'||table_name||'|'||column_name from information_schema.columns "
                     "where table_schema in ('public','auth','storage') and is_generated='NEVER'").splitlines():
        t, c = row.split("|", 1)
        columns.setdefault(t, set()).add(c)
    wanted = live | set(_AUTH_TABLES) | (set(_STORAGE_TABLES) if with_files else set())
    blocks = [b for b in _copy_blocks(dump) if b[0] in wanted]
    if not any(t == "public.company" for t, *_ in blocks):
        raise RuntimeError("this file is not a Taximeter backup")
    for t, cols, *_ in blocks:
        extra = [c for c in (x.strip().strip('"') for x in cols.split(",")) if c not in columns.get(t, ())]
        if extra:
            raise RuntimeError(f"this backup is from a newer version ({t} has {', '.join(extra)}). Run ./taximeter update first")
    clear = sorted(live | {t for t, *_ in blocks})
    counts = {}
    # Triggers and foreign keys rest while the rows go in, whatever their order
    out.write(b"BEGIN;\nSET LOCAL session_replication_role = replica;\n")
    for t in clear:
        out.write(f"DELETE FROM {t};\n".encode())
    with open(dump, "rb") as f:
        for t, cols, start, end in blocks:
            out.write(f"COPY {t} ({cols}) FROM stdin;\n".encode())
            f.seek(start)
            data = f.read(end - start)
            counts[t] = data.count(b"\n")
            out.write(data + b"\\.\n")
    # Numbered rows continue after the last one
    for t in ("route_point",):
        out.write(f"SELECT setval(pg_get_serial_sequence('public.{t}','id'), GREATEST((SELECT max(id) FROM {t}), 1), "
                  f"(SELECT count(*) > 0 FROM {t}));\n".encode())
    out.write(b"COMMIT;\n")
    return counts


# Run inside the storage container: the storage service keeps each file's type in
# extended attributes, which tar drops, and refuses to serve a file without them.
_FIX_FILE_TYPES = r"""
const x=require("fs-xattr"),fs=require("fs");let ok=0,bad=0;
for(const l of fs.readFileSync(0,"utf8").split("\n").filter(Boolean)){
  const o=JSON.parse(l),f="/var/lib/storage/stub/stub/"+o.b+"/"+o.n+"/"+o.v;
  try{x.setSync(f,"user.supabase.content-type",o.t||"image/jpeg");x.setSync(f,"user.supabase.cache-control",o.c||"max-age=3600");ok++}catch(e){bad++}
}
console.log(ok+" "+bad)
"""


def _fix_file_types():
    """Returns (photos ready, photos listed in the database but missing from the backup)."""
    rows = _psql("select json_build_object('b',bucket_id,'n',name,'v',version,'t',metadata->>'mimetype','c',metadata->>'cacheControl') "
                 "from storage.objects where version is not null")
    r = subprocess.run(["docker", "compose", "exec", "-T", "-w", "/app", "storage", "node", "-e", _FIX_FILE_TYPES],
                       input=(rows + "\n").encode(), cwd=HERE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if r.returncode != 0:
        raise RuntimeError("the data is back, but the photos can't be opened: " + r.stderr.decode(errors="replace").strip()[-300:])
    good, missing = r.stdout.split()
    return int(good), int(missing)


def cmd_restore():
    if len(sys.argv) < 3:
        err("Usage: taximeter restore <backup file>")
        sys.exit(1)
    path = Path(sys.argv[2])
    if not path.exists():
        err(f"File not found: {path}")
        sys.exit(1)
    _check_installed()
    warn(f"This replaces today's drivers, taxis, trips, accounts and photos with the ones in {bold(path.name)}.")
    print(dim("  What you have now is saved first, so you can go back."))
    if not ask_yes("Are you sure?", default=False):
        info("Nothing was changed.")
        return

    tmp = Path(tempfile.mkdtemp(prefix="taximeter-restore-"))
    try:
        files, photos, missing = None, 0, 0
        if path.name.endswith((".tar.gz", ".tgz")):
            with tarfile.open(path) as t:
                for name in ("database.sql", "files.tar"):
                    src = t.extractfile(name)   # by name: nothing else in the file is touched
                    with open(tmp / name, "wb") as f:
                        shutil.copyfileobj(src, f)
            dump, files = tmp / "database.sql", tmp / "files.tar"
        else:
            dump = path
            warn("This is an older backup (.sql): it has no photos. The ones here now stay.")

        with open(tmp / "restore.sql", "wb") as f:
            counts = _restore_sql(dump, files is not None, f)
        info("Saving what you have now…")
        safety = _backup("_before-restore")
        ok(f"Saved: backups/{safety.name}")

        info("Putting the backup in place…")
        with open(tmp / "restore.sql", "rb") as f:
            r = subprocess.run(["docker", "compose", "exec", "-T", "db", "psql", "-qX", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres"],
                               stdin=f, cwd=HERE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        if r.returncode != 0:
            raise RuntimeError("the database refused it, so nothing was changed.\n  " + r.stderr.decode(errors="replace").strip()[-400:])
        if files is not None:
            with open(files, "rb") as f:
                r = subprocess.run(["docker", "compose", "exec", "-T", "storage", "tar", "-C", "/var/lib/storage", "-xf", "-"],
                                   stdin=f, cwd=HERE, stderr=subprocess.PIPE)
            if r.returncode != 0:
                raise RuntimeError("the data is back, but the photos are not: " + r.stderr.decode(errors="replace").strip()[-300:])
            photos, missing = _fix_file_types()
        _apply_migrations()   # fills in columns the backup didn't have
        run("docker compose restart taximeter")
        have = _psql("select (select count(*) from driver)||' '||(select count(*) from trip)").split()
        if [int(x) for x in have] != [counts.get("public.driver", 0), counts.get("public.trip", 0)]:
            raise RuntimeError(f"the counts don't match the backup. Go back with: {_cmd()} restore backups/{safety.name}")
        ok(bold(f"Restored: {have[0]} drivers and {have[1]} trips" + (f" and {photos} photos." if files is not None else ".")))
        if missing:
            warn(f"{missing} photos were not in the backup.")
        print(f"  To undo:  {_cmd()} restore backups/{safety.name}")
    except (EOFError, KeyError, tarfile.TarError):
        err("This file is damaged or is not a Taximeter backup. Nothing was changed.")
        sys.exit(1)
    except (RuntimeError, OSError) as e:
        err(f"Restore failed: {e}")
        sys.exit(1)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def cmd_keys():
    _check_installed()
    print()
    print(bold("Taximeter — current secrets"))
    print()
    for key in ("POSTGRES_PASSWORD", "JWT_SECRET", "INTERNAL_SECRET",
                "ANON_KEY", "SERVICE_ROLE_KEY"):
        val = _read_env_value(key)
        display = val[:24] + "…" if len(val) > 28 else val
        print(f"  {key:<30} {dim(display)}")
    print()
    print(dim("  Full values are in .env — keep that file private."))
    print()


def cmd_help():
    print(f"""
{bold('Taximeter')} — self-hosted taxi dispatch, metering & fleet monitoring

{bold('USAGE')}
  ./taximeter <command>        (Linux / Mac)
  taximeter <command>          (Windows)

{bold('COMMANDS')}
  {green('install')}      First-time setup: server URL, company name, admin account,
                 then builds and starts everything.
  {green('start')}        Start all containers
  {green('stop')}         Stop all containers
  {green('restart')}      Restart all containers
  {green('update')}       Save a backup, get the latest version and restart
  {green('logs')}         View live logs  (Ctrl+C to stop)
                 Optional: {dim('./taximeter logs taximeter')}  — app only
  {green('status')}       Show container status
  {green('seed')}         Insert/update the company row from .env values
  {green('storage-setup')} Configure the media storage bucket + policies (idempotent)
  {green('add-admin')}    Create a dashboard admin account (email + password)
  {green('backup')}       Save the database and the photos to backups/
  {green('restore')}      Bring a backup back: {dim('./taximeter restore backups/file.tar.gz')}
  {green('hostname')}     List all URLs where Taximeter is reachable
  {green('keys')}         Show the generated secrets (truncated)
  {green('help')}         Show this message

{bold('PORTS')}  (defaults; install takes the next free one, saved in .env)
  3000  WEB_PORT     Taximeter dashboard and the app API
  3001  STUDIO_PORT  Database admin, only on this computer (no password)
  8000  API_PORT     Supabase API (dashboard sign-in)
""")


# ── Entry point ───────────────────────────────────────────────────────────────

COMMANDS = {
    "install":   cmd_install,
    "start":     cmd_start,
    "stop":      cmd_stop,
    "restart":   cmd_restart,
    "logs":      cmd_logs,
    "status":    cmd_status,
    "update":    cmd_update,
    "_finish-update": _finish_update,
    "seed":      cmd_seed,
    "storage-setup": cmd_storage_setup,
    "add-admin": cmd_add_admin,
    "hostname":  cmd_hostname,
    "backup":    cmd_backup,
    "restore":   cmd_restore,
    "keys":      cmd_keys,
    "help":      cmd_help,
    "-h":        cmd_help,
    "--help":    cmd_help,
}

def main():
    if len(sys.argv) < 2:
        cmd_help()
        sys.exit(0)
    cmd = sys.argv[1].lower()
    if cmd not in COMMANDS:
        err(f"Unknown command: {cmd}")
        print("  Run " + bold(f"{_cmd()} help") + " for available commands.")
        sys.exit(1)
    COMMANDS[cmd]()

if __name__ == "__main__":
    main()
