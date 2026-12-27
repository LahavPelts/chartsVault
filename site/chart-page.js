import { show } from '../lib/chart.js'
import { FAMILIES } from '../lib/families.js'
import { catalog, part, escape, tableOf, highlight, copy } from './common.js'
import { calm, drawIn, reveal } from './motion.js'

const $ = (id) => document.getElementById(id)
const { charts, seasons } = await catalog()
const id = new URLSearchParams(location.search).get('id')
const at = charts.findIndex((c) => c.id === id)

if (at < 0) {
  $('page').innerHTML = `<div class="none" style="margin:40px 0"><h1>There is no chart ${escape(id ?? '')}</h1><a class="btn main" href="index.html">See all charts</a></div>`
} else {
  const c = charts[at], season = seasons.find((s) => s.year === c.season), family = FAMILIES.find((f) => f.id === c.family)
  document.title = `${c.title} · chartsVault`
  $('title').textContent = c.title
  $('crumbs').innerHTML = `<a href="index.html?family=${c.family}">${family.name}</a><span>/</span><a href="season.html?year=${c.season}">${c.season} ${escape(season.short)}</a>`
  $('alone').href = `embed.html?chart=${c.path}`
  $('file').textContent = c.path
  for (const [k, d] of [['prev', -1], ['next', 1]]) { const o = charts[(at + d + charts.length) % charts.length]; $(k).href = `chart.html?id=${o.id}`; $(k).title = o.title }

  const code = fetch(c.path).then((r) => r.text())
  code.then((t) => { $('code').innerHTML = highlight(t) })
  $('copy').addEventListener('click', async (e) => copy(e.target, await code))

  try {
    const { chart, rows, season: rules } = await show($('chart'), c.path), m = chart.meta
    drawIn($('chart'))
    $('again').hidden = calm.matches
    $('again').addEventListener('click', () => { $('chart').scrollIntoView({ block: 'nearest' }); drawIn($('chart')) })
    $('takeaway').textContent = chart.takeaway?.(rows, rules) ?? ''
    const cells = [['Part', c.id], ['Technique', m.form], ['Question', family.name], ['Season', `${c.season} ${season.short}`], ['Drawn from', m.scope]]
    $('block').innerHTML = cells.map(([k, v]) => `<div><dt>${k}</dt><dd>${escape(v)}</dd></div>`).join('')
    $('notes').innerHTML = `<section><h3>What it answers</h3><p>${escape(m.question)}</p></section>
      <section><h3>How to read it</h3><p>${escape(m.read)}</p></section>
      <section><h3>Use it next season</h3><p>${escape(m.adapt)}</p></section>
      <section><h3>Rows it needs</h3><p><code>${escape(m.shape)}</code></p><p class="quiet">From ${c.data.map((d) => `<a href="seasons/${c.season}/data/${d}">${escape(d)}</a>`).join(', ')}. <a href="https://github.com/LahavPelts/chartsVault/blob/main/seasons/${c.season}/DATA.md">What the columns mean</a></p></section>`
    $('table').addEventListener('click', (e) => {
      const open = $('rows').hidden
      if (open && !$('rows').innerHTML) $('rows').innerHTML = `<div class="scroll" tabindex="0">${tableOf(rows)}</div>${rows.length > 200 ? `<p class="quiet">The first 200 of ${rows.length.toLocaleString('en')} rows.</p>` : ''}`
      $('rows').hidden = !open
      e.target.textContent = open ? 'Hide the data' : 'Show the data'
      e.target.setAttribute('aria-pressed', open)
    })
  } catch (e) {
    $('chart').innerHTML = `<p>This chart could not be drawn: ${escape(e.message)}</p><p class="quiet">If you opened the file directly, start the local server first: <code>npm start</code></p>`
  }
  const same = charts.filter((o) => o.family === c.family && o.id !== c.id), from = same.findIndex((o) => o.id > c.id), near = [...same.slice(Math.max(0, from)), ...same].slice(0, 6)
  $('more-title').textContent = `More ways to ${family.name.toLowerCase()}`
  $('more').innerHTML = near.map((o) => part(o)).join('')
  reveal($('more').children)
}
