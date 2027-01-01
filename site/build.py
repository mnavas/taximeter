#!/usr/bin/env python3
"""Builds the public pages, in Spanish and in English (en/), from tarifas/tarifas.json.
Run after changing a fare or a text: python3 site/build.py. The English of each text is in site/english.py."""
import datetime
import html
import json
import re
from pathlib import Path

import english
import translate

ROOT = Path(__file__).resolve().parent.parent
BASE = "https://mnavas.github.io/taximeter/"
DATA = json.loads((ROOT / "tarifas/tarifas.json").read_text())
TODAY = datetime.date.today().isoformat()
# An increase already decreed (`next`) takes over on its day: run this again then.
CITIES = [{**c, **c["next"]} if c.get("next") and TODAY >= c["next"]["from"] else c for c in DATA["cities"]]
COUNTRIES = list(dict.fromkeys(c["country"] for c in CITIES))
MAIL = "mailto:warionv@gmail.com?subject="
FIX = "https://github.com/mnavas/taximeter/issues/new?title=Tarifa%20de%20"
e = html.escape
# What the pages take from the fare file: names stay, notes have their own translation there.
NOTES = {n["note"]: n["note_en"] for c in DATA["cities"] for n in (c, c.get("next") or {}) if "note" in n}
PLACES = {x: english.place(x) for c in CITIES for x in (c["city"], c["country"], f'{c["city"]}, {c["country"]}')}
SOURCES = {c[k]["name"] for c in CITIES for k in ("source", "source2") if k in c}


def in_english(path, out):
    """The same page under en/: files shared by both languages are one folder up, links between pages don't change."""
    out, missing = translate.english(out, {**english.PAIRS, **NOTES, **PLACES}, english.RULES, english.KEEP | SOURCES)
    if missing:
        raise SystemExit(f"{path}: no English in site/english.py for:\n  " + "\n  ".join(missing))
    out = re.sub(r'((?:src|href)=")((?:\.\./)?)(assets/|docs/screenshots/)', r"\1../\2\3", out).replace("docs/screenshots/", "docs/screenshots/en/")
    out = out.replace('href="tarifas.json"', 'href="../../tarifas/tarifas.json"').replace(f'rel="canonical" href="{BASE}', f'rel="canonical" href="{BASE}en/')
    up = "../" * path.count("/")
    out = re.sub(r'<a class="lang"[^>]*>English</a>', f'<a class="lang" lang="es" hreflang="es" href="{up}../{path}">Español</a>', out)
    (ROOT / "en" / path).parent.mkdir(parents=True, exist_ok=True)
    (ROOT / "en" / path).write_text(out)


def money(n, c):
    if c["decimals"]:
        return f'{c["symbol"]}{n:.2f}'
    return c["symbol"] + f"{round(n):,}".replace(",", ".")


def page(path, title, desc, body, stage="", up="", app=False, extra=""):
    nav = f'''<nav aria-label="Principal"><a class="brand" href="{up}index.html"><img src="{up}assets/icon.svg" width="32" height="32" alt="">Taxímetro</a>
<a href="{up}medidor.html">Medir un viaje</a><a href="{up}tarifas/index.html">Tarifas</a><a href="{up}empresas.html">Cooperativas</a><a href="{up}index.html#apps">Apps</a><a href="https://mnavas.github.io/">Developer</a><a class="lang" lang="en" hreflang="en" href="{up}en/{path}">English</a></nav>'''
    foot = f'''<footer><div class="wrap"><p>Los valores son una referencia. El único cobro válido es el del taxímetro autorizado del taxi o la tarifa oficial de tu ciudad.</p>
<p><a href="{up}tarifas/index.html">Tarifas y fuentes</a> · <a href="https://github.com/mnavas/taximeter">Código abierto (MIT)</a> · <a href="{up}privacidad.html">Privacidad de la app</a> · <a href="{MAIL}Tax%C3%ADmetro">Escríbeme</a></p></div></footer>'''
    out = f'''<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}</title><meta name="description" content="{e(desc)}"><link rel="canonical" href="{BASE}{path.replace('index.html', '')}">
<link rel="alternate" hreflang="es" href="{BASE}{path.replace('index.html', '')}"><link rel="alternate" hreflang="en" href="{BASE}en/{path.replace('index.html', '')}">
<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:image" content="{BASE}assets/icon-512.png">
<meta name="theme-color" content="#121419"><link rel="icon" href="{up}assets/icon.svg"><link rel="apple-touch-icon" href="{up}assets/icon-192.png"><link rel="manifest" href="{up}manifest.webmanifest"><link rel="stylesheet" href="{up}assets/site.css"></head>
<body>{f'<div class="stage app"><div class="wrap" style="width:100%">{nav}</div>{body}</div>' if app else f'<header class="stage"><div class="wrap">{nav}{stage}</div></header><div class="checker"></div>{body}{foot}'}
{extra}</body></html>
'''
    (ROOT / path).write_text(out)
    in_english(path, out)


def calc(up, city=""):
    return f'''<div class="meter" data-calc="{city}"><label for="c-city">Ciudad</label><select id="c-city"></select>
<label for="c-rate">Horario</label><select id="c-rate"></select>
<label class="lab" for="c-km"><span>Distancia</span><b id="v-km">5 km</b></label><input type="range" id="c-km" min="0.5" max="30" step="0.5" value="5">
<label class="lab" for="c-min"><span>Tiempo detenido o en tráfico lento</span><b id="v-min">4 min</b></label><input type="range" id="c-min" min="0" max="40" value="4">
<div class="digits" id="c-total" aria-live="polite">—</div><p class="muted" id="c-status"></p><ul class="lines" id="c-lines"></ul>
<a class="btn wide" style="margin-top:14px" id="c-measure" data-base="{up}medidor.html" href="{up}medidor.html">Medir un viaje de verdad</a></div>'''


def chip(c):
    return '<span class="chip">Fuente de 2025 o 2026</span>' if c["status"] == "confirmada" else f'<span class="chip old">De {c["since"]}, sin confirmar</span>'


def cards(up, country):
    return "".join(f'''<a class="card" href="{up}tarifas/{c["id"]}.html"><h3>{e(c["city"])}, {e(c["country"])}</h3><p class="price">{money(c["rates"][0]["minimum"], c)}</p><p>carrera mínima{"" if len(c["rates"]) == 1 else " de día"}</p><p style="margin-top:10px">{chip(c)}</p></a>''' for c in CITIES if c["country"] == country)


def by_country(up):
    return "".join(f'<h3 style="margin-top:30px">{n}</h3><div class="grid" style="margin-top:12px">{cards(up, n)}</div>' for n in COUNTRIES)


SCRIPT = '<script type="module" src="{}assets/calc.js"></script>'

page("index.html", "¿Cuánto cuesta el taxi? Tarifas y taxímetro para comprobar tu viaje",
     "Calcula cuánto debería costar tu viaje en taxi con la tarifa de tu ciudad y su fuente, o mídelo con el GPS del teléfono. Gratis y sin instalar nada.",
     f'''<section><div class="wrap"><h2>Tarifas por ciudad, con su fuente</h2><p>Cada tarifa enlaza al documento o la noticia de donde sale y dice cuándo se revisó. Si no la pudimos confirmar, también lo dice.</p>{by_country("")}</div></section>
<section style="background:#F3EEE0"><div class="wrap"><h2>Mide tu viaje</h2><p>Abre la página al subir y toca Empezar. Al llegar, compara lo que te cobraron con la referencia.</p>
<div class="grid"><div class="card"><h3>1. Elige tu ciudad</h3><p>Usa la hora de la ciudad para aplicar la tarifa de día o de noche. Si tu ciudad no está, escribe la tarifa.</p></div>
<div class="card"><h3>2. Deja la pantalla encendida</h3><p>El navegador deja de medir si la apagas. La página la mantiene encendida cuando el teléfono lo permite.</p></div>
<div class="card"><h3>3. Compara</h3><p>Escribe lo que te cobraron. Si hay diferencia, pregunta primero: puede ser un recargo o un precio acordado.</p></div></div>
<p style="margin-top:22px"><strong>Tu ubicación no sale del teléfono.</strong> No hay cuentas, anuncios ni registro de viajes.</p><p style="margin-top:18px"><a class="btn dark" href="medidor.html">Medir un viaje</a></p></div></section>
<section id="apps"><div class="wrap"><h2>Apps para Android</h2><div class="grid two" style="margin-top:22px">
<div class="card"><h3>Para conductores</h3><p>Mide cada carrera con la tarifa de tu ciudad, anota tus gastos y tus kilómetros, y te dice cuánto te queda al final del mes. Funciona sin internet y sin pertenecer a ninguna central. No reemplaza al taxímetro homologado; lo acompaña.</p><p style="margin-top:16px"><a class="btn" href="https://github.com/mnavas/taximeter/releases/download/conductor-v2.2.0/taximeter-conductor.apk">Descargar app de conductores</a></p></div>
<div class="card"><h3>Para pasajeros</h3><p>Pide un taxi a tu cooperativa y recibe la placa, el nombre y un código para subir al taxi correcto. Solo sirve si tu cooperativa usa este sistema: escaneas su QR. Para medir un viaje no la necesitas.</p><p style="margin-top:16px"><a class="btn" href="https://github.com/mnavas/taximeter/releases/download/pasajero-v1.2.0/taximeter-pasajero.apk">Descargar app de pasajeros</a></p></div></div>
<p style="margin-top:18px;font-size:15px">En español e inglés, gratis. Abre el archivo en tu teléfono y, si Android lo pide, permite instalar apps desde tu navegador. Android 7 o más nuevo. No están en Google Play ni para iPhone.</p></div></section>
<section class="stage"><div class="wrap"><h2>Para cooperativas y empresas</h2><p style="color:#C5C9D3">Un panel propio con mapa en vivo, pedidos, carreras y reportes por conductor. Sin comisión por carrera.</p><p style="margin-top:18px"><a class="btn" href="empresas.html">Ver el sistema para cooperativas</a></p></div></section>''',
     f'''<div class="hero"><div><h1>¿Cuánto debería <em>costar</em> tu taxi?</h1><p>Calcula el viaje con la tarifa de tu ciudad, o mídelo con el GPS de tu teléfono y compara lo que te cobran.</p><div class="row"><a class="btn" href="medidor.html">Medir un viaje</a><a class="btn line" href="tarifas/index.html">Ver tarifas</a></div></div>{calc("")}</div>''',
     extra=SCRIPT.format(""))

page("medidor.html", "Medir un viaje en taxi con el GPS", "Mide la distancia y la espera de tu viaje y compara el cobro con la tarifa de tu ciudad. Tu ubicación no sale del teléfono.",
     '''<main><p id="msg" class="note" role="status" hidden></p>
<div id="setup" class="stack" hidden><h1>Medir un viaje</h1><div class="meter"><label for="city">Tarifa</label><select id="city"></select>
<button class="link" id="find">Buscar mi ciudad con el GPS</button><p class="muted" id="info"></p>
<div id="own" hidden><label for="o-flag">Arranque o banderazo</label><input type="text" inputmode="decimal" id="o-flag" placeholder="0.50"><label for="o-km">Cada kilómetro</label><input type="text" inputmode="decimal" id="o-km" placeholder="0.35"><label for="o-min">Cada minuto de espera</label><input type="text" inputmode="decimal" id="o-min" placeholder="0.08"><label for="o-minf">Carrera mínima</label><input type="text" inputmode="decimal" id="o-minf" placeholder="1.50"></div></div>
<button class="btn wide" id="start">Empezar</button><p class="muted">Deja la pantalla encendida durante el viaje. Tu ubicación no sale de este teléfono.</p>
<div id="log" hidden><h2 style="font-size:20px;margin-top:28px">Tus viajes en este teléfono</h2><ul class="lines" id="log-list"></ul><button class="link" id="clear">Borrar todos</button></div></div>
<div id="running" hidden><p class="muted" style="margin-top:14px" id="r-city"></p><div class="digits" id="r-total">—</div><p class="muted" id="gps" role="status"></p>
<div class="stats"><div><b id="r-km">0.00</b><span>km</span></div><div><b id="r-wait">0:00</b><span>espera</span></div><div><b id="r-time">0:00</b><span>tiempo</span></div></div>
<p class="note" id="awake" hidden>Este teléfono no deja mantener la pantalla encendida. Tócala de vez en cuando: si se apaga, la medición se detiene.</p><button class="btn wide" id="stop">Terminar viaje</button>
<p class="muted" style="margin-top:14px">Es una referencia. Vale lo que marca el taxímetro autorizado.</p></div>
<div id="done" hidden><p class="muted" style="margin-top:14px">Referencia del viaje</p><div class="digits" id="d-total">—</div><p class="muted" id="d-sub"></p><ul class="lines" id="d-lines"></ul><p class="note" id="d-lost" hidden></p>
<div id="d-check" class="field" style="margin-top:22px"><label for="charged">¿Cuánto te cobraron?</label><input type="text" inputmode="decimal" id="charged" placeholder="Escribe el valor"></div>
<div id="verdict" class="verdict" role="status" hidden><b></b><span></span></div><div class="stack" style="margin-top:18px"><button class="btn wide" id="share">Compartir</button><button class="btn line wide" id="again">Medir otro viaje</button></div></div>
<noscript><p class="note">Para medir un viaje hace falta JavaScript.</p></noscript></main>''', app=True, extra='<script type="module" src="assets/medidor.js"></script>')

DOC = "https://github.com/mnavas/taximeter/blob/main/docs/"
page("empresas.html", "Sistema para cooperativas y empresas de taxis, sin comisión por carrera",
     "Mapa en vivo, pedidos, taxímetro con tus tarifas y reportes por conductor, en tu propio servidor. Código abierto y sin comisión por carrera.",
     f'''<section><div class="wrap"><h2>Lo que ve la cooperativa</h2><p>Pantallas reales del panel, con datos inventados.</p>
<figure class="shot"><img src="docs/screenshots/reports.png" width="1366" height="860" alt="Reportes: total, efectivo, sin pagar y kilómetros, con una tabla por conductor" loading="lazy"><figcaption>Cuánto cobró cada conductor y cada taxi, en los días que elijas. Se descarga para Excel.</figcaption></figure>
<div class="grid two"><figure class="shot"><img src="docs/screenshots/map.png" width="1366" height="860" alt="Mapa con tres taxis y su estado" loading="lazy"><figcaption>Qué taxis están libres, en carrera o sin señal.</figcaption></figure>
<figure class="shot"><img src="docs/screenshots/overview.png" width="1366" height="860" alt="Resumen del día con las carreras" loading="lazy"><figcaption>Las carreras de hoy, a medida que terminan.</figcaption></figure></div></div></section>
<section style="background:#F3EEE0"><div class="wrap"><h2>Cómo funciona una carrera</h2><div class="grid">
<div class="card"><h3>1. El pasajero pide</h3><p>Escanea el QR de tu cooperativa. Con la app pide el taxi; sin ella, ve tu número para llamar. Nunca ve el mapa de tus unidades.</p></div>
<div class="card"><h3>2. Un conductor acepta</h3><p>Dice en cuántos minutos llega. El pasajero recibe placa, nombre, auto y un código para confirmar que subió al taxi correcto.</p></div>
<div class="card"><h3>3. La carrera se mide</h3><p>Con las tarifas que tú pones. Sigue midiendo sin internet y se envía cuando vuelve la señal.</p></div>
<div class="card"><h3>4. Queda registrada</h3><p>Efectivo, QR o sin pagar, con distancia, espera y ruta. El dinero va directo al conductor o a la cooperativa: Taximeter no lo toca.</p></div></div></div></section>
<section><div class="wrap"><h2>Lo que conviene saber antes</h2><div class="grid">
<div class="card"><h3>No reemplaza al taxímetro homologado</h3><p>En Ecuador ese equipo es obligatorio y su valor es el que se cobra. Este sistema despacha, registra y da una referencia.</p></div>
<div class="card"><h3>Las apps se descargan aquí</h3><p><a href="https://github.com/mnavas/taximeter/releases/download/conductor-v2.2.0/taximeter-conductor.apk">App de conductores</a> y <a href="https://github.com/mnavas/taximeter/releases/download/pasajero-v1.2.0/taximeter-pasajero.apk">app de pasajeros</a>, para Android. No están en Google Play.</p></div>
<div class="card"><h3>Es un proyecto pequeño</h3><p>Lo hace una persona. Busco pocas cooperativas para empezar y acompañarlas bien.</p></div></div></div></section>
<section style="background:#F3EEE0"><div class="wrap"><h2>Cuánto cuesta</h2><p><strong>El servidor es gratis</strong> y de código abierto (MIT): lo puedes instalar por tu cuenta. Si prefieres que lo instale y lo cuide, escríbeme con el número de taxis y la ciudad. Nunca se cobra comisión por carrera.</p>
<p class="row" style="margin-top:20px"><a class="btn dark" href="{MAIL}Sistema%20para%20mi%20cooperativa">Pedir una demostración</a><a class="btn line" href="#instalar">Instalarlo por mi cuenta</a></p></div></section>
<section id="instalar"><div class="wrap"><h2>Instálalo en Windows, Mac o Linux</h2><p>Es gratis. Elige tu computadora.</p>
<style>
.os-grid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:1.1rem;margin-top:2.2rem;text-align:left}}
.os-card{{min-width:0;background:#fff;color:#1f2430;border:1px solid #E8E2D4;border-radius:14px;padding:1.35rem 1.4rem;font-size:.92rem;line-height:1.55}}
.os-card h3{{font-size:1.1rem;font-weight:700;margin:0 0 .8rem;color:#1f2430}}
.os-card ol{{margin:0;padding-left:1.25rem;list-style:decimal}}.os-card li{{margin:0 0 .65rem;padding-left:.15rem;color:#1f2430}}
.os-card a:not(.os-dl){{color:#8A5F00;text-decoration:underline}}
.os-grid a.os-dl{{display:inline-block;background:#121419;color:#fff;font-weight:700;padding:.55rem 1rem;border-radius:9px;text-decoration:none}}
.os-grid a.os-dl:hover{{filter:brightness(1.08)}}
.os-cmd{{display:block;position:relative;margin:.55rem 0 0;background:#0D1117;border-radius:9px;padding:.75rem .85rem 2.7rem}}
.os-cmd code{{display:block;background:none;border:0;padding:0;color:#E6EDF3;font:.78rem/1.6 'JetBrains Mono','Geist Mono',ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere}}
.os-cmd button{{position:absolute;right:.5rem;bottom:.5rem;min-height:32px;background:#30363D;color:#fff;border:0;border-radius:7px;padding:.3rem .8rem;font:600 .78rem system-ui,sans-serif;cursor:pointer}}
.os-cmd button:hover{{background:#484F58}}
.os-note{{margin-top:1.1rem;font-size:.9rem;line-height:1.6;color:#5C606B;max-width:78ch}}
</style>
<div class="os-grid">
<div class="os-card"><h3>Windows</h3><ol>
<li>Instala <a href='https://www.docker.com/products/docker-desktop/'>Docker Desktop</a> y ábrelo una vez.</li>
<li><a class='os-dl' href='https://github.com/mnavas/taximeter/archive/refs/heads/main.zip'>Descargar para Windows</a></li>
<li>Haz clic derecho en el archivo, elige <b>Extraer todo</b> y deja la carpeta donde se pueda quedar.</li>
<li>En la carpeta, haz doble clic en <b>install.bat</b> y responde sus preguntas. Si Windows dice que protegió tu PC, elige <b>Más información</b> y luego <b>Ejecutar de todas formas</b>.</li>
</ol></div>
<div class="os-card"><h3>Mac</h3><ol>
<li>Instala <a href='https://www.docker.com/products/docker-desktop/'>Docker Desktop</a> y ábrelo una vez.</li>
<li>Abre <b>Terminal</b> (pulsa ⌘ Espacio y escribe su nombre), pega esto y pulsa Intro:<span class='os-cmd'><code>curl -fsSL https://github.com/mnavas/taximeter/archive/main.tar.gz | tar xz &amp;&amp; cd taximeter-main &amp;&amp; ./taximeter install</code><button type='button' data-copied='Copiado'>Copiar</button></span></li>
</ol></div>
<div class="os-card"><h3>Linux</h3><ol>
<li>En una terminal (ofrece instalar Docker):<span class='os-cmd'><code>git clone https://github.com/mnavas/taximeter.git
cd taximeter
./taximeter install</code><button type='button' data-copied='Copiado'>Copiar</button></span></li>
</ol></div>
</div>
<p class="os-note">Así lo pruebas en una computadora de la oficina, con los teléfonos en la misma red WiFi. Para el trabajo diario, los taxis necesitan una dirección en internet: lo explica la <a href='https://github.com/mnavas/taximeter/blob/main/docs/install.md'>guía de instalación (en inglés)</a>.</p>
<p class="os-note"><b>Después, en Windows:</b> abre la carpeta, haz clic en su barra de direcciones, escribe <code>cmd</code> y pulsa Intro. En la ventana que se abre, escribe <code>taximeter start</code> para iniciar (te muestra la dirección que debes abrir), <code>taximeter stop</code> para detener o <code>taximeter update</code> para actualizar. Si reinicias la computadora, basta con abrir Docker Desktop: el servidor vuelve solo, salvo que lo hayas detenido.</p>
<script>document.querySelectorAll('.os-cmd button').forEach(b=>b.addEventListener('click',()=>navigator.clipboard.writeText(b.previousElementSibling.textContent).then(()=>{{const t=b.textContent;b.textContent=b.dataset.copied;setTimeout(()=>b.textContent=t,1600)}})))</script>
<p style="margin-top:26px"><a href="{DOC}guia-cooperativas.md">Guía rápida para la central</a> · <a href="{DOC}daily-use.md">Documentación completa (en inglés)</a></p></div></section>''',
     '''<div style="padding:30px 0 54px"><h1 style="font-size:clamp(34px,5.4vw,56px);max-width:17ch">Tu cooperativa, con su <em style="font-style:normal;color:var(--y)">propia central</em></h1><p style="color:#C5C9D3;font-size:18px;margin:18px 0 26px;max-width:54ch">Mapa en vivo, pedidos y cuentas por conductor. Los datos quedan en tu servidor y nadie se lleva una parte de cada carrera.</p><p class="row"><a class="btn" href="mailto:warionv@gmail.com?subject=Sistema%20para%20mi%20cooperativa">Pedir una demostración</a></p></div>''')

page("tarifas/index.html", "Tarifas de taxi por ciudad, con su fuente", f"Arranque, kilómetro, minuto de espera y carrera mínima de taxi en {', '.join(COUNTRIES[:-1])} y {COUNTRIES[-1]}, con enlace a la fuente y fecha de revisión.",
     f'''<section><div class="wrap">{by_country("../")}
<h2 style="margin-top:48px">¿Falta tu ciudad o cambió una tarifa?</h2><p>Mándame el enlace a la ordenanza, el decreto o la noticia. Sin una fuente no publico la tarifa, porque alguien la va a usar para reclamar un cobro.</p><p class="row" style="margin-top:18px"><a class="btn dark" href="{MAIL}Tarifa%20de%20mi%20ciudad">Enviar una tarifa</a><a class="btn line" href="tarifas.json">Descargar los datos (JSON)</a></p></div></section>''',
     '<div style="padding:26px 0 44px"><h1 style="font-size:clamp(32px,5vw,48px)">Tarifas de taxi por ciudad</h1><p style="color:#C5C9D3;margin-top:12px;max-width:60ch">Revisadas el ' + "/".join(reversed(DATA["updated"].split("-"))) + '.</p></div>', up="../")

for c in CITIES:
    r = c["rates"]
    def line(label, k):
        return f'<tr><th scope="row">{label}</th>' + "".join(f"<td>{money(x[k], c) if x.get(k) else '—'}</td>" for x in r) + "</tr>"
    head = "".join(f'<th scope="col">{e(x["name"])}{"" if x["from"] == x["to"] else f"<br>{x["from"]} a {x["to"]}"}</th>' for x in r)
    rows = line("Arranque" + (f' (incluye {round(r[0]["included_km"] * 1000)} m)' if r[0].get("included_km") else ""), "flagfall") + line("Kilómetro", "per_km") + line("Minuto de espera", "per_min_wait") + line("Carrera mínima", "minimum") + (line("Recargo", "surcharge") if any(x.get("surcharge") for x in r) else "")
    five = max(r[0]["flagfall"] + (5 - r[0].get("included_km", 0)) * r[0]["per_km"] + 4 * r[0]["per_min_wait"], r[0]["minimum"])
    checked = "/".join(reversed(c["checked"].split("-")))
    src = f'<a href="{e(c["source"]["url"])}">{e(c["source"]["name"])}</a>' + (f'; <a href="{e(c["source2"]["url"])}">{e(c["source2"]["name"])}</a>' if "source2" in c else "")
    old = f'<p class="note"><strong>Tarifa sin confirmar.</strong> {e(c["note"])}</p>' if c["status"] == "antigua" else (f'<p class="muted">{e(c["note"])}</p>' if "note" in c else "")
    page(f'tarifas/{c["id"]}.html', f'Tarifa de taxi en {c["city"]}: arranque, kilómetro y carrera mínima',
         f'Tarifa de taxi en {c["city"]}, {c["country"]}: carrera mínima {money(r[0]["minimum"], c)}, kilómetro {money(r[0]["per_km"], c)}. Con fuente y calculadora.',
         f'''<section><div class="wrap">{chip(c)}<div class="scroll"><table><thead><tr><th scope="col">Valor</th>{head}</tr></thead><tbody>{rows}</tbody></table></div>{old}
<p style="margin-top:12px"><strong>Fuente:</strong> {src}. Revisada el {checked}.</p>
<p style="margin-top:22px" class="row"><a class="btn dark" href="../medidor.html?ciudad={c["id"]}">Medir un viaje en {e(c["city"])}</a><a class="btn line" href="{FIX}{html.escape(c["city"])}">Avisar de un error</a></p></div></section>''',
         f'''<div class="hero"><div><h1>Taxi en <em>{e(c["city"])}</em></h1><p>{"Un" if c["status"] == "confirmada" else "Con la tarifa de " + c["since"] + ", un"} viaje de 5 km con 4 minutos de espera{"" if len(r) == 1 else " de día"} cuesta alrededor de {money(five, c)}. La carrera mínima es de {money(r[0]["minimum"], c)}.</p></div>{calc("../", c["id"])}</div>''',
         up="../", extra=SCRIPT.format("../"))

page("privacidad.html", "Privacidad de la app Taximeter Conductor", "Qué guarda la app Taximeter Conductor, dónde queda y cómo borrarlo.",
     f'''<section><div class="wrap"><p>Vigente desde el 31 de diciembre de 2026. Responsable de la app: Mario Navas, <a href="{MAIL}Privacidad">por correo</a>.</p>
<h2 style="margin-top:34px">Si trabajas por tu cuenta</h2><p>Tus carreras, gastos, kilómetros, nombre y placa se guardan solo en tu teléfono. La app no los envía a nadie. No hay cuenta, anuncios ni seguimiento. Para tener las tarifas al día, la app descarga de este sitio un archivo público con las tarifas; es una descarga común, sin datos tuyos ni de tus carreras. Si compartes tu mes, tú eliges a quién.</p>
<h2 style="margin-top:34px">Si trabajas con una cooperativa o empresa</h2><p>Cuando escaneas su código, la app envía al servidor de esa cooperativa tu ubicación mientras estás en servicio, vas a recoger a alguien o llevas a un pasajero. También envía cada carrera: ruta, distancia, tiempo, valor y forma de pago. Esa cooperativa guarda los datos y decide cuánto tiempo.</p>
<h2 style="margin-top:34px">Ubicación con la pantalla apagada</h2><p>La app usa tu ubicación para medir la carrera y tus kilómetros sin pasajero. Empieza cuando tú inicias el turno o la carrera y sigue con la pantalla apagada o con otra app abierta. Mientras lo hace ves una notificación. Se detiene cuando terminas.</p>
<h2 style="margin-top:34px">Cámara y notificaciones</h2><p>La cámara solo lee el código de tu cooperativa; no guarda fotos. Las notificaciones avisan de pedidos y muestran que el taxímetro sigue en marcha.</p>
<h2 style="margin-top:34px">Cómo borrar tus datos</h2><p>Puedes borrar cada anotación en “Mi cuaderno”. Al borrar los datos de la app en los ajustes de Android se borra todo lo que hay en el teléfono. Si Android hace copias de seguridad en tu cuenta de Google, esa copia se borra desde tu cuenta. Para los datos enviados a una cooperativa, pídeselo a ella.</p></div></section>''',
     '''<div style="padding:26px 0 44px"><h1 style="font-size:clamp(32px,5vw,48px)">Privacidad de la app del conductor</h1></div>''')

urls = ["", "medidor.html", "empresas.html", "privacidad.html", "tarifas/"] + [f'tarifas/{c["id"]}.html' for c in CITIES]
(ROOT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + "".join(f"<url><loc>{BASE}{x}{u}</loc></url>" for x in ("", "en/") for u in urls) + "</urlset>\n")
print(f"{len(CITIES)} cities")
