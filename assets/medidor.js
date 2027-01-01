// Measures a ride on this phone. Nothing is sent anywhere: the position never leaves the page.
import { addFix, compare, crossoverKmh, current, fare, money, nearest, newRide, rateAt } from './tarifa.js'
const $ = (id) => document.getElementById(id)
const KEY = 'tm.ride.v1', OWN = 'tm.own.v1', LOG = 'tm.log.v1'
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
const write = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)) } catch { /* private window: the ride still works, it just isn't kept */ } }

const cities = (await fetch(new URL('../tarifas/tarifas.json', import.meta.url)).then((r) => r.json())).cities.map((c) => current(c))
let own = read(OWN), ride = null, city = null, rate = null, watch = null, timer = null, lock = null, saved = 0, result = null

const show = (id) => { for (const s of ['setup', 'running', 'done']) $(s).hidden = s !== id; window.scrollTo(0, 0) }
const say = (t) => { $('msg').textContent = t; $('msg').hidden = !t }
const all = () => (own ? [...cities, own] : cities)

function fill(id) {
  $('city').replaceChildren(...[...new Set(cities.map((c) => c.country))].map((n) => {
    const g = document.createElement('optgroup'); g.label = n
    g.append(...cities.filter((c) => c.country === n).map((c) => new Option(c.city, c.id))); return g
  }), ...(own ? [new Option('Mi tarifa', 'propia')] : []), new Option('Otra ciudad: escribir la tarifa', '+'))
  if (all().some((c) => c.id === id)) $('city').value = id
  pick()
}
function pick() {
  const custom = $('city').value === '+'
  $('own').hidden = !custom; $('info').hidden = custom
  if (custom) return
  city = all().find((c) => c.id === $('city').value)
  rate = rateAt(city, new Date())
  $('info').textContent = `${rate.name}: arranque ${money(rate.flagfall, city)}${rate.included_km ? ` con ${rate.included_km * 1000} m incluidos` : ''}, km ${money(rate.per_km, city)}, espera ${money(rate.per_min_wait, city)} por minuto, mínima ${money(rate.minimum, city)}.`
    + (city.status === 'antigua' ? ` Es de ${city.since} y no la pudimos confirmar.` : '')
}
function saveOwn() {
  const n = (id) => Number(String($(id).value).replace(',', '.'))
  const r = { name: 'Mi tarifa', from: '00:00', to: '00:00', flagfall: n('o-flag'), per_km: n('o-km'), per_min_wait: n('o-min'), minimum: n('o-minf') }
  if ([r.flagfall, r.per_km, r.per_min_wait, r.minimum].some((x) => !Number.isFinite(x) || x < 0) || !r.per_km) { say('Escribe los cuatro valores con números, por ejemplo 0.50. El kilómetro no puede ser cero.'); return false }
  own = { id: 'propia', city: 'Mi tarifa', country: '', lat: 0, lng: 0, radius_km: 0, symbol: '$', decimals: r.per_km >= 50 ? 0 : 2, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, status: 'propia', rates: [r] }
  write(OWN, own); fill('propia'); return true
}

const geoError = (e) => e.code === 1
  ? 'El permiso de ubicación está apagado. Actívalo en los ajustes del navegador para esta página y vuelve a tocar Empezar.'
  : 'Todavía no hay señal de GPS. Acércate a una ventana o sal a la calle; seguimos intentando.'

async function keepAwake() { try { lock = await navigator.wakeLock?.request('screen') } catch { lock = null } $('awake').hidden = !!lock }

function start(resumed) {
  say('')
  if ($('city').value === '+' && !resumed && !saveOwn()) return
  if (!navigator.geolocation) { say('Este navegador no da la ubicación. Abre la página en Chrome o Safari.'); return }
  if (!resumed) { rate = rateAt(city, new Date()); ride = newRide(Date.now()) }
  $('r-city').textContent = city.id === 'propia' ? 'Mi tarifa' : `${city.city} · ${rate.name}`
  show('running'); draw(); keepAwake()
  watch = navigator.geolocation.watchPosition((p) => {
    say('')
    ride = addFix(ride, { lat: p.coords.latitude, lng: p.coords.longitude, t: Date.now(), speed: p.coords.speed == null ? null : p.coords.speed * 3.6, accuracy: p.coords.accuracy }, crossoverKmh(rate))
    if (Date.now() - saved > 3000) keep()
    draw()
  }, (e) => { if (e.code === 1) { stopGps(); write(KEY, null); show('setup') } say(geoError(e)) }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 })
  timer = setInterval(draw, 1000)
}
const keep = () => { saved = Date.now(); if (ride) write(KEY, { ride, city, rate }) }
function stopGps() { if (watch != null) navigator.geolocation.clearWatch(watch); watch = null; clearInterval(timer); lock?.release?.().catch(() => {}); lock = null }

/** Standing still a phone may send nothing new: that time is waiting. */
const now = () => { const idle = (Date.now() - ride.lastT) / 1000; return { km: ride.billedM / 1000, wait: (ride.waitS + (idle > 3 && ride.fixes ? idle : 0)) / 60 } }
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
function draw() {
  if (!ride) return
  const n = now()
  $('r-total').textContent = money(fare(rate, n.km, n.wait, city.decimals).total, city)
  $('r-km').textContent = (ride.distanceM / 1000).toFixed(2); $('r-wait').textContent = mmss(n.wait * 60); $('r-time').textContent = mmss((Date.now() - ride.startedAt) / 1000)
  $('gps').textContent = ride.fixes < 1 ? 'Buscando la señal de GPS…' : Date.now() - ride.lastT > 20000 ? 'Detenido, o sin señal de GPS' : 'Midiendo'
}
function finish() {
  const n = now(), f = fare(rate, n.km, n.wait, city.decimals), measured = ride.fixes > 1
  stopGps(); write(KEY, null)
  result = { at: Date.now(), where: city.id === 'propia' ? 'Mi tarifa' : city.city, km: ride.distanceM / 1000, min: (Date.now() - ride.startedAt) / 60000, total: f.total, city }
  $('d-total').textContent = measured ? money(f.total, city) : '—'
  $('d-sub').textContent = measured ? `${result.km.toFixed(2)} km en ${Math.max(1, Math.round(result.min))} min · ${rate.name}` : 'No llegó señal de GPS, así que no se pudo medir el viaje.'
  $('d-lines').replaceChildren(...(measured ? f.lines : []).map((l) => { const li = document.createElement('li'); for (const t of [l.label, money(l.amount, city)]) { const s = document.createElement('span'); s.textContent = t; li.append(s) } return li }))
  $('d-lost').hidden = ride.lostS < 60; $('d-lost').textContent = `La medición estuvo sin señal ${Math.round(ride.lostS / 60)} min. En ese tramo contamos la línea recta, así que el valor real puede ser mayor.`
  $('d-check').hidden = !measured; $('share').hidden = !measured; $('charged').value = ''; $('verdict').hidden = true
  if (measured) write(LOG, [{ ...result, city: undefined, text: money(f.total, city) }, ...(read(LOG) ?? [])].slice(0, 20))
  ride = null; say(''); show('done'); log()
}
function check() {
  const v = Number($('charged').value.replace(/\.(?=\d{3}(\D|$))/g, city.decimals ? '.' : '').replace(',', '.')), box = $('verdict')
  if (!v || v < 0) { box.hidden = true; return }
  const c = compare(v, result.total); result.charged = v
  box.hidden = false; box.className = 'verdict' + (c.verdict === 'más' ? ' mas' : '')
  box.querySelector('b').textContent = c.verdict === 'igual' ? 'Coincide con la referencia' : c.verdict === 'más' ? `${money(c.diff, city)} más que la referencia` : `${money(-c.diff, city)} menos que la referencia`
  box.querySelector('span').textContent = c.verdict === 'más'
    ? 'Pregunta primero: puede haber un recargo, otra ruta o un precio acordado. Lo que vale es el taxímetro autorizado del taxi.'
    : c.verdict === 'igual' ? 'Entre el GPS y un taxímetro siempre hay una pequeña diferencia.' : 'El taxi te cobró menos de lo que calculamos.'
}
async function share() {
  const t = `Viaje en taxi, ${result.where}: ${result.km.toFixed(1)} km en ${Math.max(1, Math.round(result.min))} min. Referencia: ${money(result.total, city)}.` + (result.charged ? ` Me cobraron ${money(result.charged, city)}.` : '') + ` Medido con ${location.origin}${location.pathname}`
  try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); $('share').textContent = 'Copiado' } } catch { /* closed the share sheet */ }
}
function log() {
  const l = read(LOG) ?? []
  $('log').hidden = !l.length
  $('log-list').replaceChildren(...l.map((x) => { const li = document.createElement('li'); for (const t of [`${new Date(x.at).toLocaleDateString('es', { day: 'numeric', month: 'short' })} · ${x.where} · ${x.km.toFixed(1)} km`, x.text]) { const s = document.createElement('span'); s.textContent = t; li.append(s) } return li }))
}

$('city').onchange = () => { say(''); pick() }
$('start').onclick = () => start(false)
$('stop').onclick = finish
$('again').onclick = () => { fill(city.id); $('share').textContent = 'Compartir'; show('setup') }
$('charged').oninput = check
$('share').onclick = share
$('clear').onclick = () => { const old = read(LOG); write(LOG, null); log(); say('Viajes borrados. '); const b = document.createElement('button'); b.className = 'link'; b.textContent = 'Deshacer'; b.onclick = () => { write(LOG, old); log(); say('') }; $('msg').append(b) }
$('find').onclick = () => {
  say('Buscando tu ciudad…')
  navigator.geolocation?.getCurrentPosition((p) => {
    const c = nearest(cities, { lat: p.coords.latitude, lng: p.coords.longitude })
    if (c) { fill(c.id); say(`Estás en ${c.city}.`) } else { $('city').value = '+'; pick(); say('Todavía no tenemos la tarifa de tu ciudad. Puedes escribirla aquí.') }
  }, (e) => say(geoError(e)), { timeout: 15000 })
}
document.addEventListener('visibilitychange', () => { if (!ride) return; if (document.hidden) keep(); else keepAwake() })
addEventListener('pagehide', keep)

const old = read(KEY)
fill(new URLSearchParams(location.search).get('ciudad') ?? (own ? 'propia' : 'cuenca')); log()
if (old?.ride && Date.now() - old.ride.lastT < 3 * 3600e3) { ({ ride, city, rate } = old); start(true) } else { write(KEY, null); show('setup') }
if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {})
