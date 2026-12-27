import { fare, money, rateAt } from './tarifa.js'
const $ = (id) => document.getElementById(id)
const root = document.querySelector('[data-calc]')
const { cities } = await fetch(new URL('../tarifas/tarifas.json', import.meta.url)).then((r) => r.json())
const sel = $('c-city'), rate = $('c-rate')
sel.replaceChildren(...cities.map((c) => new Option(`${c.city}, ${c.country}`, c.id)))
sel.value = root.dataset.calc || 'cuenca'
function rates() {
  const c = cities.find((x) => x.id === sel.value)
  rate.replaceChildren(...c.rates.map((r) => new Option(r.from === r.to ? r.name : `${r.name} (${r.from} a ${r.to})`, r.name)))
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
  $('c-status').textContent = c.status === 'confirmada' ? 'Tarifa con fuente de 2025 o 2026.' : `Tarifa de ${c.since}, sin confirmar: puede haber cambiado.`
  $('c-measure').href = $('c-measure').dataset.base + '?ciudad=' + c.id
}
sel.onchange = rates
for (const id of ['c-rate', 'c-km', 'c-min']) $(id).oninput = draw
rates()
