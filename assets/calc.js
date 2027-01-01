import { current, fare, money, rateAt, tx, word } from './tarifa.js'
const $ = (id) => document.getElementById(id)
const root = document.querySelector('[data-calc]')
const cities = (await fetch(new URL('../tarifas/tarifas.json', import.meta.url)).then((r) => r.json())).cities.map((c) => current(c))
const sel = $('c-city'), rate = $('c-rate')
sel.replaceChildren(...[...new Set(cities.map((c) => c.country))].map((n) => {
  const g = document.createElement('optgroup'); g.label = word(n)
  g.append(...cities.filter((c) => c.country === n).map((c) => new Option(word(c.city), c.id))); return g
}))
sel.value = root.dataset.calc || 'cuenca'
function rates() {
  const c = cities.find((x) => x.id === sel.value)
  rate.replaceChildren(...c.rates.map((r) => new Option(r.from === r.to ? word(r.name) : `${word(r.name)} (${r.from} ${tx('a', 'to')} ${r.to})`, r.name)))
  rate.value = rateAt(c, new Date()).name
  draw()
}
function draw() {
  const c = cities.find((x) => x.id === sel.value), r = c.rates.find((x) => x.name === rate.value)
  const km = Number($('c-km').value), min = Number($('c-min').value)
  $('v-km').textContent = `${km} km`; $('v-min').textContent = `${min} min`
  const f = fare(r, km, min, c.decimals)
  $('c-total').textContent = money(f.total, c)
  $('c-lines').replaceChildren(...f.lines.map((l) => {
    const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('span')
    a.textContent = l.label; b.textContent = money(l.amount, c); li.append(a, b); return li
  }))
  $('c-status').textContent = c.status === 'confirmada' ? tx('Tarifa con fuente de 2025 o 2026.', 'Fare with a source from 2025 or 2026.') : tx(`Tarifa de ${c.since}, sin confirmar: puede haber cambiado.`, `Fare from ${c.since}, not confirmed: it may have changed.`)
  $('c-measure').href = $('c-measure').dataset.base + '?ciudad=' + c.id
}
sel.onchange = rates
for (const id of ['c-rate', 'c-km', 'c-min']) $(id).oninput = draw
rates()
