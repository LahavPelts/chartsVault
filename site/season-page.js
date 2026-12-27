import { field } from '../lib/field.js'
import { FAMILIES } from '../lib/families.js'
import { catalog, part, escape } from './common.js'
import { reveal } from './motion.js'
import { TITLES } from './titles.js'

const page = document.getElementById('page')
const { charts, seasons } = await catalog()
const year = +new URLSearchParams(location.search).get('year')
const s = seasons.find((q) => q.year === year)
const tabs = `<div class="tools" role="navigation" aria-label="Seasons">${seasons.map((q) => `<a class="btn${q.year === year ? ' main' : ''}" href="season.html?year=${q.year}"${q.year === year ? ' aria-current="page"' : ''}>${q.year}</a>`).join('')}</div>`

if (!s) {
  page.innerHTML = `<div class="intro"><h1 class="title"><span class="sr">Seasons and rules</span><svg class="word" viewBox="0 -740 5469 760" aria-hidden="true"><path style="--i:0" transform="translate(0)" d="M463,-180L55,-180 55,0 624,0 704,-80 704,-373 624,-451 291,-451 271,-471 271,-528 291,-548 699,-548 699,-728 130,-728 50,-648 50,-353 130,-277 463,-277 483,-257 483,-200z"/><path style="--i:1" transform="translate(754)" d="M271,-277L638,-277 638,-451 271,-451 271,-548 688,-548 688,-728 50,-728 50,0 688,0 688,-180 271,-180z"/><path style="--i:2" transform="translate(1492)" d="M343,-257L426,-497 508,-257zM251,0L286,-96 565,-96 600,0 831,0 560,-728 291,-728 20,0z"/><path style="--i:3" transform="translate(2343)" d="M463,-180L55,-180 55,0 624,0 704,-80 704,-373 624,-451 291,-451 271,-471 271,-528 291,-548 699,-548 699,-728 130,-728 50,-648 50,-353 130,-277 463,-277 483,-257 483,-200z"/><path style="--i:4" transform="translate(3097)" d="M542,-528L542,-200 522,-180 293,-180 273,-200 273,-528 293,-548 522,-548zM130,-728L50,-648 50,-80 130,0 685,0 765,-80 765,-648 685,-728z"/><path style="--i:5" transform="translate(3912)" d="M271,-390L569,0 753,0 753,-728 532,-728 532,-378 271,-728 50,-728 50,0 271,0z"/><path style="--i:6" transform="translate(4715)" d="M463,-180L55,-180 55,0 624,0 704,-80 704,-373 624,-451 291,-451 271,-471 271,-528 291,-548 699,-548 699,-728 130,-728 50,-648 50,-353 130,-277 463,-277 483,-257 483,-200z"/></svg><svg class="word" viewBox="0 -740 2466 760" aria-hidden="true"><path style="--i:7" transform="translate(0)" d="M343,-257L426,-497 508,-257zM251,0L286,-96 565,-96 600,0 831,0 560,-728 291,-728 20,0z"/><path style="--i:8" transform="translate(851)" d="M271,-390L569,0 753,0 753,-728 532,-728 532,-378 271,-728 50,-728 50,0 271,0z"/><path style="--i:9" transform="translate(1654)" d="M271,-548L519,-548 539,-528 539,-200 518,-180 271,-180zM50,0L682,0 762,-80 762,-648 682,-728 50,-728z"/></svg><svg class="word" viewBox="0 -740 3757 760" aria-hidden="true"><path style="--i:10" transform="translate(0)" d="M521,0L763,0 602,-232 662,-232 762,-325 762,-648 682,-728 50,-728 50,0 271,0 271,-232 363,-232zM271,-395L271,-548 519,-548 539,-528 539,-415 519,-395z"/><path style="--i:11" transform="translate(813)" d="M50,-728L50,-80 130,0 677,0 757,-80 757,-728 534,-728 534,-200 514,-180 293,-180 273,-200 273,-728z"/><path style="--i:12" transform="translate(1620)" d="M271,-728L50,-728 50,0 605,0 605,-180 271,-180z"/><path style="--i:13" transform="translate(2265)" d="M271,-277L638,-277 638,-451 271,-451 271,-548 688,-548 688,-728 50,-728 50,0 688,0 688,-180 271,-180z"/><path style="--i:14" transform="translate(3003)" d="M463,-180L55,-180 55,0 624,0 704,-80 704,-373 624,-451 291,-451 271,-471 271,-528 291,-548 699,-548 699,-728 130,-728 50,-648 50,-353 130,-277 463,-277 483,-257 483,-200z"/></svg></h1><p>The scoring, the field and the data files behind the charts of each season.</p></div>
    <div class="parts" style="margin-bottom:60px">${[...seasons].reverse().map((q) => `<a class="part" href="season.html?year=${q.year}"><img data-id="${charts.find((c) => c.season === q.year && c.family === 'field')?.id}" src="" alt="" width="480" height="300"><strong>${q.year} ${escape(q.short)}</strong><small><span>${charts.filter((c) => c.season === q.year).length} charts</span><span>${q.files.filter((f) => /^(scouting|cycles|pit|grid|official)/.test(f.name)).length} scouting files</span></small></a>`).join('')}</div>`
  const { thumb } = await import('./common.js')
  for (const i of page.querySelectorAll('img[data-id]')) i.src = thumb(i.dataset.id)
} else {
  const r = await (await fetch(`seasons/${year}/season.json`)).json(), own = charts.filter((c) => c.season === year)
  document.title = `${year} ${r.game} · chartsVault`
  const phase = { auto: 'Autonomous', teleop: 'Teleop', endgame: 'Endgame', playoff: 'Playoffs' }
  page.innerHTML = `${tabs}
    <div class="intro"><h1 class="title"><span class="sr">${year} ${escape(r.game)}</span>${TITLES[year] ?? escape(`${year} ${r.game}`)}</h1><p>${escape(r.tagline)}</p><p><a href="strategy.html?year=${year}">Teams, robot designs and scouting quality in ${year}</a></p></div>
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
reveal(page.querySelectorAll('.part'))
