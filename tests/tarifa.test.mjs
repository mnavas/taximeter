// Run: node tests/tarifa.test.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { addFix, compare, crossoverKmh, current, fare, haversine, money, nearest, newRide, rateAt } from '../assets/tarifa.js'

const book = JSON.parse(readFileSync(new URL('../tarifas/tarifas.json', import.meta.url))), { cities } = book
const c = Object.fromEntries(cities.map((x) => [x.id, x]))
const at = (iso) => new Date(iso)
const test = (n, f) => { f(); console.log('✓', n) }

test('every city is complete, has a source and covers 24 hours', () => {
  assert.equal(new Set(cities.map((x) => x.id)).size, cities.length)
  for (const x of cities) {
    assert.match(x.source.url, /^https:/); assert.match(x.checked, /^\d{4}-\d\d-\d\d$/)
    assert.ok(['confirmada', 'antigua'].includes(x.status)); if (x.status === 'antigua') assert.ok(x.since)
    if (x.sunday_as) assert.ok(x.rates.some((r) => r.name === x.sunday_as))
    for (const r of x.rates) for (const k of ['flagfall', 'per_km', 'per_min_wait', 'minimum']) assert.ok(r[k] > 0, `${x.id} ${k}`)
    const mins = x.rates.reduce((s, r) => { const m = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)); return s + ((m(r.to) - m(r.from) + 1440) % 1440 || 1440) }, 0)
    assert.equal(mins, 1440, x.id)
  }
})
test('the app can take this file: date at the top not older than any city, whole fares', () => {
  assert.equal(book.format, 1)   // the driver app ignores a higher one
  for (const x of cities) {
    assert.ok(x.checked <= book.updated, `${x.id}: put today's date in "updated"`); assert.ok([0, 2].includes(x.decimals))
    if (x.next) { assert.match(x.next.from, /^\d{4}-\d\d-\d\d$/); assert.deepEqual(x.next.rates.map((r) => [r.name, r.from, r.to]), x.rates.map((r) => [r.name, r.from, r.to])) }
  }
})
test('day and night follow the city clock', () => {
  assert.equal(rateAt(c.cuenca, at('2026-12-21T17:00:00Z')).name, 'Día')      // 12:00
  assert.equal(rateAt(c.cuenca, at('2026-12-22T00:00:00Z')).name, 'Noche')    // 19:00 exactly
  assert.equal(rateAt(c.cuenca, at('2026-12-21T10:59:00Z')).name, 'Noche')    // 05:59
  assert.equal(rateAt(c.cuenca, at('2026-12-21T11:00:00Z')).name, 'Día')      // 06:00
  assert.equal(rateAt(c.bogota, at('2026-12-20T17:00:00Z')).name, 'Noche o domingo')
  assert.equal(rateAt(c.medellin, at('2026-12-20T17:00:00Z')).name, 'Todo el día')
})
test('fares worked out by hand', () => {
  const [day, night] = c.cuenca.rates
  assert.equal(fare(day, 5, 4).total, 2.24)       // 0.55 + 1.45 + 0.24
  assert.equal(fare(day, 1, 0).total, 1.39)       // minimum
  assert.equal(fare(night, 5, 4).total, 2.74)
  assert.equal(fare(c.cali.rates[1], 1, 0, 0).total, 8900)  // minimum 7100 + night 1800
  assert.equal(fare(c.bogota.rates[0], 10, 5, 0).total, 22388) // 4500 + 15900 + 1987.5
  for (const x of cities) { const f = fare(x.rates[0], 6, 3, x.decimals); assert.ok(Math.abs(f.lines.reduce((s, l) => s + l.amount, 0) - f.total) <= 2 * 10 ** -x.decimals) }
})
test('the start already pays for the first metres', () => {
  const [day, night] = c.montevideo.rates
  assert.equal(fare(day, 5, 0).total, 273.32)       // 70.95 + 49 × 4.13
  assert.equal(fare(day, 0.1, 0).total, 70.95)
  assert.equal(fare(night, 0, 0).total, 85.14)      // 20 % more
  assert.equal(fare(c['punta-del-este'].rates[0], 0.7, 0).total, 90.45)
  assert.ok(Math.abs(fare(c['punta-del-este'].rates[0], 2.1, 0).total - 220.45) < 0.02) // + 10 × 13.00
})
test('a decreed increase takes over on its day, in the city', () => {
  const b = c['buenos-aires']
  assert.equal(fare(b.rates[0], 5, 4, 0).total, 9945)   // 2550 + 25 × 255 + 4 × 255
  assert.equal(current(b, at('2027-02-01T02:59:00Z')).rates[0].flagfall, 2550)  // still 31 January there
  assert.equal(current(b, at('2027-02-01T03:00:00Z')).rates[0].flagfall, 3100)
  assert.equal(current(c.cuenca), c.cuenca)
})
test('argentine and mexican units', () => {
  assert.equal(fare(c['la-plata'].rates[0], 1.3, 0, 0).total, 4000)   // 2000 + 10 × 200
  assert.equal(fare(c['ciudad-de-mexico'].rates[0], 2, 3).total, 21.58) // 8.74 + 8 × 1.07 + 4 × 1.07
  assert.equal(rateAt(c['la-plata'], at('2026-12-20T15:00:00Z')).name, 'Noche o domingo')
})
test('money', () => { assert.equal(money(2.5, c.cuenca), '$2.50'); assert.equal(money(22388, c.bogota), '$22.388'); assert.equal(money(800, c.cali), '$800') })
test('nearest city, or none', () => {
  assert.equal(nearest(cities, { lat: -2.89, lng: -78.98 }).id, 'cuenca'); assert.equal(nearest(cities, { lat: -2.19, lng: -79.89 }), null)
})

const north = (m) => ({ lat: -2.9 + m / 111195, lng: -79 })
function drive(steps, slow) {
  let t = 1e12, pos = 0, s = addFix(newRide(t), { ...north(0), t, speed: 0, accuracy: 5 }, slow)
  for (const x of steps) for (let i = 0; i < x.s; i++) { pos += x.m / x.s; t += 1000; s = addFix(s, { ...north(pos), t, speed: x.speed === undefined ? (x.m / x.s) * 3.6 : x.speed, accuracy: 5 }, slow) }
  return { s, t, pos }
}
test('5 km at 36 km/h plus 4 minutes stopped', () => {
  const { s } = drive([{ m: 5000, s: 500 }, { m: 0, s: 240 }], crossoverKmh(c.cuenca.rates[0]))
  assert.ok(Math.abs(s.billedM - 5000) < 5); assert.ok(Math.abs(s.waitS - 240) <= 1)
  assert.equal(fare(c.cuenca.rates[0], s.billedM / 1000, s.waitS / 60).total, 2.24)
})
test('works without a speed from the phone', () => {
  const { s } = drive([{ m: 3000, s: 300, speed: null }], 12)
  assert.ok(Math.abs(s.billedM - 3000) < 5)
})
test('one wild reading adds nothing', () => {
  let { s, t, pos } = drive([{ m: 1000, s: 100 }], 12)
  s = addFix(s, { ...north(pos + 9000), t: t + 1000, speed: 36, accuracy: 10 }, 12)
  s = addFix(s, { ...north(pos + 20), t: t + 2000, speed: 36, accuracy: 10 }, 12)
  assert.ok(Math.abs(s.distanceM - 1020) < 5, String(s.distanceM))
})
test('screen off for 5 minutes: the gap counts as distance and is reported', () => {
  let { s, t, pos } = drive([{ m: 1000, s: 100 }], 12)
  s = addFix(s, { ...north(pos + 3000), t: t + 300000, speed: 0, accuracy: 10 }, 12)
  assert.ok(Math.abs(s.billedM - 4000) < 10); assert.equal(Math.round(s.lostS), 300)
})
test('standing still with GPS noise adds no distance', () => {
  let s = newRide(0); s = addFix(s, { ...north(0), t: 0, speed: 0, accuracy: 12 }, 12)
  for (let i = 1; i <= 300; i++) s = addFix(s, { ...north((i % 7) - 3), t: i * 1000, speed: 0.4, accuracy: 12 }, 12)
  assert.equal(s.distanceM, 0); assert.equal(Math.round(s.waitS), 300)
})
test('comparison', () => { assert.equal(compare(2.4, 2.24).verdict, 'igual'); assert.equal(compare(4, 2.24).verdict, 'más'); assert.equal(compare(1.5, 2.24).verdict, 'menos') })
assert.ok(haversine(north(0), north(1000)) > 999)
