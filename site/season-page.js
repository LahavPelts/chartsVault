import { field } from '../lib/field.js'
import { FAMILIES } from '../lib/families.js'
import { catalog, part, escape } from './common.js'

const page = document.getElementById('page')
const { charts, seasons } = await catalog()
const year = +new URLSearchParams(location.search).get('year')
const s = seasons.find((q) => q.year === year)
const tabs = `<div class="tools" role="navigation" aria-label="Seasons">${seasons.map((q) => `<a class="btn${q.year === year ? ' main' : ''}" href="season.html?year=${q.year}"${q.year === year ? ' aria-current="page"' : ''}>${q.year}</a>`).join('')}</div>`

if (!s) {
  page.innerHTML = `<div class="intro"><h1>Seasons and rules</h1><p>The scoring, the field and the data files behind the charts of each season.</p></div>
    <div class="parts" style="margin-bottom:60px">${[...seasons].reverse().map((q) => `<a class="part" href="season.html?year=${q.year}"><img data-id="${charts.find((c) => c.season === q.year && c.family === 'field')?.id}" src="" alt="" width="480" height="300"><strong>${q.year} ${escape(q.short)}</strong><small><span>${charts.filter((c) => c.season === q.year).length} charts</span><span>${q.files.filter((f) => /^(scouting|cycles|pit|grid|official)/.test(f.name)).length} scouting files</span></small></a>`).join('')}</div>`
  const { thumb } = await import('./common.js')
  for (const i of page.querySelectorAll('img[data-id]')) i.src = thumb(i.dataset.id)
} else {
  const r = await (await fetch(`seasons/${year}/season.json`)).json(), own = charts.filter((c) => c.season === year)
  document.title = `${year} ${r.game} · chartsVault`
  const phase = { auto: 'Autonomous', teleop: 'Teleop', endgame: 'Endgame', playoff: 'Playoffs' }
  page.innerHTML = `${tabs}
    <div class="intro"><h1>${year} ${escape(r.game)}</h1><p>${escape(r.tagline)}</p></div>
    <div class="cols">
      <section><h2>The field</h2><div id="field"></div><p class="quiet">Drawn from the shapes in <a href="seasons/${year}/season.json">season.json</a>, in metres.</p></section>
      <section><h2>What decided matches</h2><ul class="strategy">${(r.strategy ?? []).map((t) => `<li>${escape(typeof t === 'string' ? t : t.text ?? t.point ?? t.title ?? Object.values(t).join(': '))}</li>`).join('')}</ul></section>
    </div>
    <div class="cols">
      <section><h2>Points</h2><table class="plain"><thead><tr><th>Action</th><th>When</th><th class="n">Points</th></tr></thead><tbody>${r.scoring.map((p) => `<tr><td>${escape(p.action)}${p.note ? `<br><span class="quiet">${escape(p.note)}</span>` : ''}</td><td>${phase[p.phase] ?? escape(p.phase ?? '')}</td><td class="n">${p.points}${p.unit ? `<br><span class="quiet">${escape(p.unit)}</span>` : ''}</td></tr>`).join('')}</tbody></table></section>
      <section><h2>Ranking points</h2><table class="plain"><thead><tr><th>For</th><th>Rule</th><th class="n">RP</th></tr></thead><tbody>${r.rankingPoints.map((p) => `<tr><td>${escape(p.label)}</td><td>${escape(p.rule)}${p.note ? `<br><span class="quiet">${escape(p.note)}</span>` : ''}</td><td class="n">${p.rp}</td></tr>`).join('')}</tbody></table>
        <h2>Data files</h2><table class="plain"><thead><tr><th>File</th><th class="n">Rows</th><th class="n">Columns</th></tr></thead><tbody>${s.files.map((f) => `<tr><td><a href="seasons/${year}/data/${f.name}">${escape(f.name)}</a></td><td class="n">${f.rows.toLocaleString('en')}</td><td class="n">${f.columns}</td></tr>`).join('')}</tbody></table>
        <p class="quiet"><a href="https://github.com/LahavPelts/chartsVault/blob/main/seasons/${year}/DATA.md">What every column means and where it came from</a></p></section>
    </div>
    <section class="stack"><h2>${own.length} charts from ${year}</h2>${FAMILIES.map((f) => { const g = own.filter((c) => c.family === f.id); return g.length ? `<div class="group"><h3>${f.name}</h3></div><div class="parts">${g.map((c) => part(c)).join('')}</div>` : '' }).join('')}</section>`
  const el = document.getElementById('field'), draw = () => field(el, r)
  let w = 0; new ResizeObserver(() => { if (el.clientWidth !== w) { w = el.clientWidth; draw() } }).observe(el)
}
