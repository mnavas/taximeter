// Fare maths for the public pages. Pure functions: the browser and the tests run the same file.

const EN = globalThis.document?.documentElement.lang === 'en'
/** Both languages side by side; the page's own decides. */
export const tx = (es, en) => (EN ? en : es)
const NAMES = { Día: 'Day', Noche: 'Night', 'Noche o domingo': 'Night or Sunday', 'Todo el día': 'All day', 'Mi tarifa': 'My fare', México: 'Mexico', 'Ciudad de México': 'Mexico City' }
/** A name from the fare file, as this page says it. */
export const word = (name) => (EN ? NAMES[name] ?? name : name)

const minutes = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m }

/** Day of the week (0 = Sunday) and minutes since midnight in the city, not on this phone. */
export function localClock(at, tz) {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at)
  const get = (t) => p.find((x) => x.type === t).value
  return { day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday')), min: Number(get('hour')) * 60 + Number(get('minute')) }
}

/** The city with the fare of that day: some increases are decreed months ahead (`next`). */
export function current(city, at = new Date()) {
  const n = city.next
  return n && at.toLocaleDateString('sv-SE', { timeZone: city.tz }) >= n.from ? { ...city, ...n, next: undefined } : city
}

export function rateAt(city, at) {
  const { day, min } = localClock(at, city.tz)
  if (day === 0 && city.sunday_as) return city.rates.find((r) => r.name === city.sunday_as)
  return city.rates.find((r) => {
    const a = minutes(r.from), b = minutes(r.to)
    return a === b || (a < b ? min >= a && min < b : min >= a || min < b)
  }) ?? city.rates[0]
}

/** Below this speed a taximeter charges time; above it, distance. */
export const crossoverKmh = (r) => (r.per_km > 0 ? (r.per_min_wait * 60) / r.per_km : 0)

/** km = kilometres charged as distance, waitMin = minutes charged as time. The minimum covers the ride; a surcharge goes on top. */
export function fare(r, km, waitMin, decimals = 2) {
  const round = (n) => Math.round((n + Number.EPSILON) * 10 ** decimals) / 10 ** decimals
  const inc = r.included_km ?? 0
  km = Math.max(0, km - inc)   // the start already pays for the first metres in some cities
  const lines = [
    { label: inc ? tx(`Arranque (incluye ${inc * 1000} m)`, `Starting fare (includes ${inc * 1000} m)`) : tx('Arranque', 'Starting fare'), amount: round(r.flagfall) },
    { label: `${km.toFixed(1)} km${inc ? tx(' más', ' more') : ''}`, amount: round(r.per_km * km) },
    { label: tx(`${Math.round(waitMin)} min de espera`, `${Math.round(waitMin)} min waiting`), amount: round(r.per_min_wait * waitMin) },
  ]
  const sum = r.flagfall + r.per_km * km + r.per_min_wait * waitMin
  const minimum = sum < r.minimum
  if (minimum) lines.push({ label: tx('Hasta la carrera mínima', 'Up to the minimum fare'), amount: round(r.minimum - sum) })
  if (r.surcharge) lines.push({ label: tx('Recargo', 'Surcharge'), amount: r.surcharge })
  return { total: round(Math.max(sum, r.minimum) + (r.surcharge ?? 0)), lines, minimum }
}

export function money(n, city) {
  const s = Math.abs(n).toFixed(city.decimals)
  return `${n < 0 ? '-' : ''}${city.symbol}${city.decimals ? s : s.replace(/\B(?=(\d{3})+$)/g, '.')}`
}

export function haversine(a, b) {
  const rad = Math.PI / 180
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function nearest(cities, p) {
  const near = cities.map((c) => ({ c, d: haversine(c, p) / 1000 })).filter((x) => x.d <= x.c.radius_km).sort((a, b) => a.d - b.d)
  return near[0]?.c ?? null
}

// ── The ride ────────────────────────────────────────────────────────────────
export const newRide = (now) => ({ startedAt: now, lastT: now, last: null, jumps: 0, distanceM: 0, billedM: 0, waitS: 0, lostS: 0, fixes: 0 })

/**
 * One GPS reading: { lat, lng, t, speed (km/h or null), accuracy (m) }.
 * Poor readings and jumps are left out. If several readings in a row agree on a jump, the
 * phone was right (a tunnel, the screen was off) and the ride follows it.
 */
export function addFix(s, f, slowKmh) {
  if (f.accuracy != null && f.accuracy > 60) return s
  if (!s.last) return { ...s, last: { lat: f.lat, lng: f.lng, t: f.t }, lastT: Math.max(s.lastT, f.t), waitS: s.waitS + Math.max(0, (f.t - s.lastT) / 1000), fixes: 1 }
  if (f.t <= s.last.t) return s
  let d = haversine(s.last, f)
  const gap = (f.t - s.last.t) / 1000
  const implied = (d / gap) * 3.6
  if (implied > 160 && s.jumps < 3) return { ...s, jumps: s.jumps + 1 }
  const speed = f.speed != null && f.speed >= 0 ? f.speed : implied
  if (speed < 3 && d < Math.max(f.accuracy ?? 10, 8)) d = 0
  // After a long silence the average speed of the gap decides, not the speed of this instant.
  const slow = (gap > 10 ? implied : speed) < slowKmh
  const dt = Math.max(0, (f.t - s.lastT) / 1000)
  return {
    ...s, jumps: 0, fixes: s.fixes + 1, lastT: f.t,
    last: d > 0 ? { lat: f.lat, lng: f.lng, t: f.t } : { ...s.last, t: f.t },
    distanceM: s.distanceM + d,
    billedM: s.billedM + (slow ? 0 : d),
    waitS: s.waitS + (slow ? dt : 0),
    lostS: s.lostS + (gap > 20 ? gap : 0),
  }
}

/** What the driver charged against the reference. GPS and a real meter never match exactly, so 10 % either way is the same. */
export function compare(charged, reference) {
  const diff = charged - reference
  return { diff, verdict: Math.abs(diff) <= reference * 0.1 ? 'igual' : diff > 0 ? 'más' : 'menos' }
}
