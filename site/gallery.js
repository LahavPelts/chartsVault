import { FAMILIES } from '../lib/families.js'
import { catalog, part, escape } from './common.js'
import { reveal, smoothly, wings } from './motion.js'

const $ = (id) => document.getElementById(id)
const { charts, seasons } = await catalog()
for (const c of charts) c.words = [c.id, c.title, c.question, c.form, c.data.join(' '), seasons.find((s) => s.year === c.season)?.game, FAMILIES.find((f) => f.id === c.family)?.name].join(' ').toLowerCase()

const start = new URLSearchParams(location.search)
const state = { q: start.get('q') ?? '', family: start.get('family') ?? '', season: start.get('season') ?? '' }
$('q').value = state.q
if (+$('total').textContent !== charts.length) { // the number in the title is a drawing; write it as text when it has changed
  $('total').textContent = charts.length
  document.querySelector('.hero .accent').outerHTML = `<span class="number" aria-hidden="true">${charts.length}</span>`
}

const matches = (c, skip) => (skip === 'family' || !state.family || c.family === state.family) && (skip === 'season' || !state.season || String(c.season) === state.season)
  && state.q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => c.words.includes(w))

function picks(box, key, items) {
  $(box).innerHTML = items.map((o) => { const n = charts.filter((c) => matches(c, key) && String(c[key]) === String(o.value)).length; return `<button class="pick" type="button" data-value="${o.value}" aria-pressed="${state[key] === String(o.value)}"${n ? '' : ' disabled'}><span>${escape(o.label)}</span><b>${n}</b></button>` }).join('')
}
function draw() {
  picks('families', 'family', FAMILIES.map((f) => ({ value: f.id, label: f.name })))
  picks('seasons', 'season', [...seasons].reverse().map((s) => ({ value: s.year, label: `${s.year} ${s.short}` })))
  const found = charts.filter((c) => matches(c)), filtered = state.q || state.family || state.season
  $('count').textContent = found.length === charts.length ? `All ${charts.length} charts` : `${found.length} of ${charts.length} charts`
  $('clear').hidden = !filtered
  let first = true
  $('parts').innerHTML = found.length ? FAMILIES.map((f) => {
    const own = found.filter((c) => c.family === f.id); if (!own.length) return ''
    const html = `<div class="group"><h2>${f.name}</h2><p>${f.ask}</p></div><div class="parts">${own.map((c, i) => part(c, !first || i > 5)).join('')}</div>`
    first = false
    return html
  }).join('') : `<div class="none"><h2>No chart matches that</h2><p class="quiet">Try a shorter word, such as “climb”, “rank” or “heat”.</p><button class="btn" type="button" onclick="document.getElementById('clear').click()">Clear filters</button></div>`
  const q = new URLSearchParams(Object.entries(state).filter(([, v]) => v))
  history.replaceState(null, '', q.size ? `?${q}` : location.pathname)
}
for (const [box, key] of [['families', 'family'], ['seasons', 'season']]) $(box).addEventListener('click', (e) => {
  const b = e.target.closest('.pick'); if (!b) return
  state[key] = state[key] === b.dataset.value ? '' : b.dataset.value
  smoothly(() => { draw(); $(box).querySelector(`[data-value="${b.dataset.value}"]`)?.focus({ preventScroll: true }) })
})
$('q').addEventListener('input', () => { state.q = $('q').value.trim(); draw() })
$('clear').addEventListener('click', () => { Object.assign(state, { q: '', family: '', season: '' }); $('q').value = ''; smoothly(() => { draw(); $('q').focus({ preventScroll: true }) }) })
draw()
reveal(document.querySelectorAll('.part'))
wings(document.querySelector('.hero'))
