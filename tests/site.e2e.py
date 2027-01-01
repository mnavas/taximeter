"""The public pages in a phone-sized browser, with a simulated drive.
Run: python3 -m http.server 8099 &  then  python3 tests/site.e2e.py [folder for screenshots]"""
import re
import sys
import time
from playwright.sync_api import sync_playwright

W, SHOTS = "http://localhost:8099", sys.argv[1] if len(sys.argv) > 1 else None
errors = []
north = lambda m: {"latitude": -2.9001 + m / 111195, "longitude": -79.0059, "accuracy": 5}

with sync_playwright() as pw:
    b = pw.chromium.launch(channel=None, executable_path=sys.argv[2] if len(sys.argv) > 2 else None)
    ctx = b.new_context(viewport={"width": 390, "height": 844}, permissions=["geolocation"], geolocation=north(0), locale="es-EC", timezone_id="America/Guayaquil")
    p = ctx.new_page()
    p.set_default_timeout(8000)
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("response", lambda r: r.status >= 400 and errors.append(f"{r.status} {r.url}"))
    def shot(n, full=False):
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"), f"{n}: scrolls sideways"
        if SHOTS: p.screenshot(path=f"{SHOTS}/{n}.png", full_page=full)

    p.goto(W + "/index.html"); p.wait_for_function("document.querySelector('#c-total').textContent.includes('$')")
    p.select_option("#c-city", "cuenca"); p.select_option("#c-rate", "Día")
    assert p.inner_text("#c-total") == "$2.24"
    p.select_option("#c-city", "bogota"); assert "." in p.inner_text("#c-total"); p.select_option("#c-city", "cuenca"); shot("home", True)
    for path in ["empresas.html", "privacidad.html", "tarifas/index.html", "tarifas/quito.html", "tarifas/bogota.html"]:
        p.goto(f"{W}/{path}"); p.wait_for_timeout(300); shot(re.sub(r"\W", "_", path), True)
    assert "sin confirmar" in open("tarifas/quito.html").read()

    p.goto(W + "/medidor.html"); p.wait_for_selector("#setup:not([hidden])"); p.click("#find"); p.wait_for_selector("text=Estás en Cuenca"); shot("m_setup")
    p.click("#start"); p.wait_for_selector("text=Midiendo"); pos = 0
    def drive(n, v):
        global pos
        for _ in range(n):
            pos += v; ctx.set_geolocation(north(pos)); time.sleep(0.5)
    drive(16, 6)  # 12 m/s
    km = float(p.inner_text("#r-km")); assert 0.07 < km < 0.11, km
    shot("m_running")
    p.reload(); p.wait_for_selector("#running:not([hidden])"); drive(8, 6)
    km = float(p.inner_text("#r-km")); assert 0.12 < km < 0.17, f"after reload {km}"
    time.sleep(5); w = p.inner_text("#r-wait"); assert w != "0:00", w
    p.click("#stop"); total = float(p.inner_text("#d-total").strip("$")); assert total in (1.39, 1.67)
    p.fill("#charged", "3,50"); assert "más que la referencia" in p.inner_text("#verdict"); shot("m_done", True)
    p.fill("#charged", str(total)); assert "Coincide" in p.inner_text("#verdict")
    p.click("#again"); p.wait_for_selector("#log:not([hidden])"); p.click("#clear"); p.wait_for_selector("#log", state="hidden"); p.click("text=Deshacer"); p.wait_for_selector("#log:not([hidden])")
    p.select_option("#city", "+"); p.click("#start"); assert "cuatro valores" in p.inner_text("#msg")
    for i, v in {"o-flag": "0,50", "o-km": "0.35", "o-min": "0.08", "o-minf": "1.5"}.items(): p.fill("#" + i, v)
    p.click("#start"); p.wait_for_selector("#running:not([hidden])"); assert p.inner_text("#r-total") == "$1.50"; p.click("#stop")
    # The English copy: same sums, its own words, and a link back
    p.goto(W + "/en/index.html"); p.wait_for_function("document.querySelector('#c-total').textContent.includes('$')"); p.select_option("#c-rate", "Día"); assert p.inner_text("#c-total") == "$2.24"
    assert "Starting fare" in p.inner_text("#c-lines") and "Day (" in p.inner_text("#c-rate"); shot("home_en", True)
    p.click("a.lang"); p.wait_for_url("**/index.html"); assert p.evaluate("document.documentElement.lang") == "es"
    # Without signal the page still opens
    p.evaluate("navigator.serviceWorker.ready.then(()=>1)"); time.sleep(1); ctx.set_offline(True)
    p.goto(W + "/medidor.html?ciudad=cali"); p.wait_for_selector("#start"); assert p.input_value("#city") == "cali"; ctx.set_offline(False)
    # Location refused: says what to do, no dead end
    c2 = b.new_context(viewport={"width": 390, "height": 844}); q = c2.new_page(); q.goto(W + "/medidor.html"); q.click("#start"); q.wait_for_selector("text=permiso de ubicación"); assert q.is_visible("#start")
    d = b.new_context(viewport={"width": 1280, "height": 800}).new_page(); d.goto(W + "/index.html"); d.wait_for_timeout(600)
    if SHOTS: d.screenshot(path=SHOTS + "/desktop.png")
    b.close()
assert not errors, errors
print("ok")
