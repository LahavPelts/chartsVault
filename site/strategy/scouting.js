// Scouting check: can we trust our scouting, and where should we look again?
import { d3, frame, xAxis, yAxis, legend, tip, nearest, C, fmt } from '../../lib/vault.js'
import { sortBy, toCsv } from '../../lib/data.js'
import { M, matchesOf, sheetsOf, state, set, f1, signed, pct, words, plural, select, eventOptions, strip, rows, level, chart, escape } from './shell.js'

const SHOWN = 12
export function scouting(box, d) {
  const event = d.events.find((e) => e.id === state.event && e.sources.length) ?? d.events.find((e) => e.sources.length), source = event.sources.find((q) => q.id === state.source) ?? sortBy(event.sources, (q) => sheetsOf(d, event.id, q.id).length, 'desc')[0]
  const enough = Math.min(12, Math.max(3, +(state.enough ?? 6) || 6)), matches = matchesOf(d, event.id), sheets = sheetsOf(d, event.id, source.id), seen = M.observations(sheets, d.lineup)
  const cover = M.coverage(sheets, matches), official = M.againstOfficial(d.s, seen, matches), odd = M.suspicious(d.s, sheets, matches, d.lineup, official), main = d.s.fields.find((q) => q.main), sure = M.confidence(seen, odd, event.teams, { enough })
  const check = official.summary.find((c) => c.key === state.check) ?? official.summary.find((c) => c.key === main.key) ?? official.summary[0], crew = M.scouts(sheets, official, official.summary.some((c) => c.key === main.key) ? main.key : check?.key)
  const close = main.step ?? 1, own = M.comparePairs(sheets, main.key, close), impossible = odd.filter((o) => o.level === 2), few = sure.filter((c) => c.n < enough), count = (l) => sure.filter((c) => c.level === l).length, names = new Map(event.teams.map((t) => [t.team, t.name]))
  const others = event.sources.filter((q) => q !== source), rival = others.find((q) => q.id === state.rival) ?? others[0], double = rival ? between(d, event, source, rival, main) : null

  const verdict = [
    cover.expected ? `${pct(cover.found / cover.expected)} of the robot-matches have a sheet.` : 'These sheets have no match numbers, or there are no official results, so missing sheets cannot be counted.',
    check ? `On ${lower(check.label)} the scouts wrote ${pct(check.share)} of the official number.` : 'There is no official number to compare with.',
    odd.length ? `${plural(odd.length, 'entry deserves', 'entries deserve')} a second look${impossible.length ? `, and ${impossible.length} of them cannot be right` : ''}.` : 'No entry looks odd.',
    few.length ? `${plural(few.length, 'robot has', 'robots have')} fewer than ${enough} scouted matches.` : `Every robot has at least ${enough} scouted matches.`,
  ]
  box.innerHTML = `<div class="choices">${select('event', 'Event', eventOptions(d, true), event.id)}${event.sources.length > 1 ? select('source', 'Scouting from', event.sources.map((q) => ({ value: q.id, label: q.by })), source.id) : ''}</div>
    <section class="stack"><h2>${escape(source.by)} at ${escape(event.name)}</h2><p class="lead">${verdict.map(escape).join(' ')}</p>
      ${strip([
        ['Sheets', sheets.length.toLocaleString('en'), crew.length ? plural(crew.length, 'scout') : 'scouts not named'],
        cover.expected && ['Missing', cover.missing.length.toLocaleString('en'), `of ${cover.expected.toLocaleString('en')} robot-matches`],
        check && ['Average miss', f1(check.miss), `${lower(check.label)} per alliance, usually ${f1(check.usual)}`],
        ['Odd entries', odd.length.toLocaleString('en'), `${impossible.length} impossible`],
        ['High trust', `${count('high')} robots`, `${count('medium')} medium, ${count('low')} low, ${count('none')} none`],
      ])}</section>
    <section class="stack"><h2>Which entries look wrong?</h2><p class="quiet">Impossible ones first. An odd entry can still be right, so check the video before you change it.</p><div id="odd"></div></section>
    <section class="stack"><h2>Does it match the official results?</h2>${check ? `<p class="quiet">Only alliances with all three robots scouted. Dots on the line agree; dots below it were counted too low.</p>
      <div class="split"><div class="panel"><div id="official"></div></div><div>${rows(['Compared', { label: 'Counted', n: true }, { label: 'Average miss', n: true }, { label: 'Exactly right', n: true }], official.summary.map((c) => [`<button class="link" type="button" data-check="${c.key}" aria-pressed="${c === check}">${escape(c.label)}</button>`, pct(c.share), f1(c.miss), pct(c.exact)]))}<p class="quiet">“Counted” is the scouted number divided by the official one: 100% is perfect on average.</p></div></div>` : `<p>${matches.length ? 'No alliance has all three robots scouted with a number that also exists in the official results.' : 'This vault has no official results for this event.'}</p>`}</section>
    <section class="stack"><h2>What is missing?</h2>${cover.expected ? `<p class="quiet">${cover.missing.length ? 'One square is one robot in one match. Empty squares have no sheet.' : 'Every robot in every scouted match has a sheet.'}${cover.cells.some((c) => c.sheets > 1) ? ' Squares with a stronger colour have more than one.' : ''}</p><div class="panel"><div id="cover"></div></div>` : '<p>Without match numbers nobody can tell which sheets are missing.</p>'}</section>
    <section class="stack"><h2>How sure are we about each robot?</h2><div class="choices"><label class="choice"><span>Matches you want per robot: <output id="enough-out">${enough}</output></span><input type="range" id="enough" min="3" max="12" value="${enough}"></label></div><p class="quiet">The line is where the true average probably lies (95%). ${few.length ? `Too few matches: ${few.slice(0, 14).map((c) => `${c.team} (${c.n})`).join(', ')}${few.length > 14 ? ` and ${few.length - 14} more` : ''}.` : ''}</p><div class="panel tall" tabindex="0"><div id="sure"></div></div></section>
    <section class="stack"><h2>Do the scouts agree?</h2>
      ${double ? `<p><strong>Two teams, the same robots.</strong> ${others.length > 1 ? 'Compare with another team below. ' : ''}${double.pairs.length ? `On ${lower(main.label)}, ${escape(source.by)} and ${escape(rival.by)} differ by ${f1(double.average)} per robot and match, and are at most ${f1(close)} apart in ${pct(double.near)} of ${double.pairs.length.toLocaleString('en')} cases.` : 'They never scouted the same robot in the same match with a number.'}</p>${others.length > 1 ? `<div class="choices">${select('rival', 'Compare with', others.map((q) => ({ value: q.id, label: q.by })), rival.id)}</div>` : ''}${double.pairs.length ? '<div class="split"><div class="panel"><div id="rivals"></div></div><div id="disputes"></div></div>' : ''}` : ''}
      ${own.pairs.length ? `<p><strong>Two sheets from the same team.</strong> ${plural(own.pairs.length, 'pair')} of sheets describe the same robot in the same match. ${pct(own.same)} have the same ${lower(main.label)}, ${pct(own.near)} are at most ${f1(close)} apart.</p>` : double ? '' : '<p>Every robot had one sheet per match and no other team scouted this event, so opinions cannot be compared directly. The official results above are the best test.</p>'}
      ${crew.length > 1 ? `<h3>Scout by scout</h3><p class="quiet">“Lean” is how much a scout seems to count too many (+) or too few (−) ${lower((official.summary.some((c) => c.key === main.key) ? main : check)?.label ?? '')} per robot. It is worked out from the alliances they shared with others, so trust it only after about ten.</p>${rows(['Scout', { label: 'Sheets', n: true }, { label: 'Alliances checked', n: true }, { label: 'Average miss', n: true }, { label: 'Lean', n: true }, { label: 'Odd entries', n: true }, { label: 'Marked unsure', n: true }], crew.map((c) => [escape(c.scout), c.sheets, c.alliances, f1(c.miss), c.lean === null ? '–' : signed(c.lean), odd.filter((o) => o.team && o.scout === c.scout).length, c.unsure]))}` : `<p class="quiet">${escape(source.by)} did not say which scout filled in which sheet${crew.length ? ' for more than one scout' : ''}, so scouts cannot be compared one by one.</p>`}</section>`

  oddList(box.querySelector('#odd'), odd, names, `${event.id}-${source.id}`)
  if (check) chart(box.querySelector('#official'), (el) => versus(el, official.rows.filter((r) => r.check === check.key).map((r) => ({ x: r.official, y: r.scouted, title: `${r.match}, ${r.alliance}`, rows: [['Official', f1(r.official)], ['Scouted', f1(r.scouted)], ...r.robots.map((q) => [`Team ${q.team}`, f1(q.n[check.key])])], off: odd.some((o) => !o.team && o.match === r.match && o.alliance === r.alliance && o.why.startsWith(check.label)) })), 'Official', 'Scouted', check.label))
  if (cover.expected) chart(box.querySelector('#cover'), (el) => grid(el, cover, names))
  chart(box.querySelector('#sure'), (el) => intervals(el, sure, d.unit, enough))
  if (double?.pairs.length) {
    chart(box.querySelector('#rivals'), (el) => versus(el, double.pairs.map((p) => ({ x: p.x, y: p.y, title: `${p.match}, team ${p.team}`, rows: [[source.by, f1(p.x)], [rival.by, f1(p.y)]] })), source.by, rival.by, main.label))
    box.querySelector('#disputes').innerHTML = `<h3>Biggest disagreements</h3>${rows(['Match', 'Team', { label: short(source.by), n: true }, { label: short(rival.by), n: true }], double.pairs.slice(0, 10).map((p) => [p.match, `${p.team} ${escape(names.get(p.team) ?? '')}`, f1(p.x), f1(p.y)]))}`
  }
  const again = (changes) => { const y = scrollY; set(changes); scouting(box, d); scrollTo(0, y) }
  box.querySelector('#event').onchange = (e) => { set({ event: e.target.value, source: null, rival: null, check: null }); scouting(box, d) }
  if (box.querySelector('#source')) box.querySelector('#source').onchange = (e) => { set({ source: e.target.value, rival: null }); scouting(box, d) }
  if (box.querySelector('#rival')) box.querySelector('#rival').onchange = (e) => again({ rival: e.target.value })
  box.querySelector('#enough').oninput = (e) => { box.querySelector('#enough-out').textContent = e.target.value }
  box.querySelector('#enough').onchange = (e) => { again({ enough: e.target.value }); box.querySelector('#enough').focus({ preventScroll: true }) }
  for (const b of box.querySelectorAll('[data-check]')) b.onclick = () => { again({ check: b.dataset.check }); box.querySelector(`[data-check="${b.dataset.check}"]`)?.focus({ preventScroll: true }) }
}
const lower = (t) => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t)
const short = (by) => /FRC \d+/.exec(by)?.[0] ?? by

/** The same robots in the same matches, seen by two teams. */
function between(d, event, a, b, main) {
  const A = M.observations(sheetsOf(d, event.id, a.id), d.lineup), B = new Map(M.observations(sheetsOf(d, event.id, b.id), d.lineup).filter((r) => r.match).map((r) => [`${r.match} ${r.team}`, r]))
  const pairs = A.filter((r) => r.match).flatMap((r) => { const o = B.get(`${r.match} ${r.team}`), x = r.n[main.key], y = o?.n[main.key]; return M.known(x) && M.known(y) ? [{ match: r.match, team: r.team, x, y, diff: Math.abs(x - y) }] : [] }).sort((p, q) => q.diff - p.diff)
  return { pairs, average: d3.mean(pairs, (p) => p.diff), near: pairs.length ? pairs.filter((p) => p.diff <= (main.step ?? 1)).length / pairs.length : null }
}

function oddList(el, odd, names, file) {
  if (!odd.length) { el.innerHTML = '<p>Nothing looks odd.</p>'; return }
  const draw = (all) => {
    el.innerHTML = `${rows(['', 'Match', 'Robot', 'Why', 'Scout'], (all ? odd : odd.slice(0, SHOWN)).map((o) => [o.level === 2 ? '<span class="level none">Impossible</span>' : '<span class="level low">Unlikely</span>', o.match ?? '', o.team ? `${o.team} <span class="quiet">${escape(names.get(o.team) ?? '')}</span>` : o.teams ? `${o.teams.join(', ')} <span class="quiet">${o.alliance}</span>` : '', escape(o.why), escape(o.scout ?? '')]), 'wide')}
      <div class="tools">${odd.length > SHOWN ? `<button class="btn" type="button" id="all">${all ? 'Show fewer' : `Show all ${odd.length}`}</button>` : ''}<button class="btn" type="button" id="save">Save the list as CSV</button></div>`
    if (odd.length > SHOWN) el.querySelector('#all').onclick = () => { draw(!all); el.querySelector('#all').focus({ preventScroll: true }) }
    el.querySelector('#save').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([toCsv(odd.map((o) => ({ level: o.level === 2 ? 'impossible' : 'unlikely', event: o.event, match: o.match, team: o.team ?? o.teams?.join(' ') ?? '', reason: o.why, scout: o.scout ?? '', line: o.line ?? '' })))], { type: 'text/csv' })); a.download = `odd-entries-${file}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000) }
  }
  draw(false)
}

function versus(el, points, across, up, what) {
  const top = d3.max(points, (p) => Math.max(p.x, p.y)) || 1, f = frame(el, { height: Math.min(420, Math.max(280, el.clientWidth * 0.8)), margin: { top: 26, left: 44, bottom: 44 } }), x = d3.scaleLinear([0, top], [0, f.w]).nice(), y = d3.scaleLinear([0, top], [f.h, 0]).nice()
  xAxis(f, x, { label: across, ticks: 5 }); yAxis(f, y, { label: up, ticks: 5 })
  const end = Math.min(x.domain()[1], y.domain()[1]); f.g.append('line').attr('class', 'ref').attr('x1', 0).attr('y1', f.h).attr('x2', x(end)).attr('y2', y(end))
  legend(f, [{ label: what, color: C.s1, shape: 'dot' }, ...(points.some((p) => p.off) ? [{ label: 'Far off', color: C.s2, shape: 'dot' }] : []), { label: 'The same', color: C.ink2, shape: 'dash' }])
  f.g.append('g').selectAll('circle').data(sortBy(points, (p) => (p.off ? 1 : 0))).join('circle').attr('cx', (p) => x(p.x)).attr('cy', (p) => y(p.y)).attr('r', (p) => (p.off ? 5.5 : 4)).attr('fill', (p) => (p.off ? C.s2 : C.s1)).attr('fill-opacity', (p) => (p.off ? 1 : 0.4)).attr('stroke', (p) => (p.off ? C.surface : 'none'))
  nearest(f, points, { x: (p) => x(p.x), y: (p) => y(p.y) }, (p) => ({ title: p.title, rows: p.rows }))
}
function grid(el, cover, names) {
  const last = d3.max(cover.cells, (c) => c.num), first = d3.min(cover.cells, (c) => c.num), narrow = el.clientWidth < 620, per = Math.max(10, Math.floor((el.clientWidth - 70) / (narrow ? 12 : 15))), lines = Math.ceil((last - first + 1) / per), cell = Math.min(16, (el.clientWidth - 70) / per), block = 6 * cell + 34
  const f = frame(el, { height: lines * block + 12, margin: { top: 16, right: 8, bottom: 0, left: 58 } }), at = (c) => { const i = c.num - first; return [(i % per) * cell, Math.floor(i / per) * block + ((c.alliance === 'red' ? 0 : 3) + c.station - 1) * cell + (c.alliance === 'red' ? 0 : 4)] }
  legend(f, [{ label: 'One sheet', color: 'var(--q4)' }, ...(cover.cells.some((c) => c.sheets > 1) ? [{ label: 'Several sheets', color: 'var(--q7)' }] : []), ...(cover.missing.length ? [{ label: 'Missing', color: C.s2, shape: 'ring' }] : [])])
  for (let l = 0; l < lines; l++) {
    ;[['Red', 0], ['Blue', 3 * cell + 4]].forEach(([t, y]) => f.g.append('text').attr('class', 'soft').attr('x', -8).attr('y', l * block + y + 1.5 * cell + 4).attr('text-anchor', 'end').text(t))
    for (let i = 0; i < per; i++) { const n = first + l * per + i; if (n <= last && (n % 10 === 0 || i === 0) && !(i > 0 && i < 3)) f.g.append('text').attr('class', 'soft').attr('x', i * cell + cell / 2).attr('y', l * block - 4).attr('text-anchor', 'middle').text(n) }
  }
  const s = f.g.append('g').selectAll('rect').data(cover.cells).join('rect').attr('x', (c) => at(c)[0] + 1.5).attr('y', (c) => at(c)[1] + 1.5).attr('width', cell - 2.5).attr('height', cell - 2.5).attr('rx', 1.5).attr('fill', (c) => (c.sheets > 1 ? 'var(--q7)' : c.sheets ? 'var(--q4)' : C.surface)).attr('stroke', (c) => (c.sheets ? 'none' : C.s2)).attr('stroke-width', 1.5)
  tip(s, (c) => ({ title: `${c.match}, ${c.alliance} ${c.station}`, rows: [['Team', `${c.team} ${names.get(c.team) ?? ''}`], ['Sheets', c.sheets || 'missing']] }), { focus: false })
}
const TRUST = { high: C.good, medium: C.warn, low: C.bad }
function intervals(el, sure, unit, enough) {
  const list = sortBy(sure.filter((c) => M.known(c.mean)), 'mean', 'desc'), step = 20, never = sure.length - list.length, f = frame(el, { height: list.length * step + 62, margin: { top: 14, right: 116, bottom: 44, left: 52 } }), top = d3.quantile(list.map((c) => c.mean + (c.off ?? 0)).sort(d3.ascending), 0.98) ?? 1, x = d3.scaleLinear([0, top * 1.05], [0, f.w]).clamp(true)
  xAxis(f, x, { label: `Average per match (${unit})`, grid: true })
  legend(f, [{ label: 'High trust', color: C.good, shape: 'dot' }, { label: 'Medium', color: C.warn, shape: 'dot' }, { label: 'Low', color: C.bad, shape: 'dot' }, { label: `Fewer than ${Math.min(enough, 3)} matches`, color: C.ink2, shape: 'ring' }])
  const g = f.g.append('g').selectAll('g').data(list).join('g').attr('transform', (_, i) => `translate(0,${i * step + step / 2})`)
  g.filter((c) => c.off !== null).append('line').attr('x1', (c) => x(Math.max(0, c.mean - c.off))).attr('x2', (c) => x(c.mean + c.off)).attr('stroke', C.muted).attr('stroke-width', 4).attr('stroke-linecap', 'round')
  g.append('circle').attr('cx', (c) => x(c.mean)).attr('r', 5).attr('fill', (c) => TRUST[c.level] ?? C.surface).attr('stroke', (c) => (TRUST[c.level] ? C.surface : C.ink2)).attr('stroke-width', 1.5)
  g.append('text').attr('x', -8).attr('y', 4).attr('text-anchor', 'end').text((c) => c.team)
  g.append('text').attr('class', 'soft').attr('x', f.w + 10).attr('y', 4).text((c) => `${words(c.level === 'none' ? 'too few' : c.level)}, ${plural(c.n, 'match', 'matches')}`)
  tip(g.append('rect').attr('y', -step / 2).attr('width', f.w).attr('height', step).attr('fill', 'transparent'), (c) => ({ title: `Team ${c.team}`, rows: [['Average', f1(c.mean)], ['Likely between', c.off === null ? 'unknown' : `${f1(Math.max(0, c.mean - c.off))} and ${f1(c.mean + c.off)}`], ['Matches', c.n], ['Why', c.why]] }), { focus: false })
  if (never) f.g.append('text').attr('class', 'soft').attr('y', f.h + 34).text(`${plural(never, 'robot')} never scouted`)
}
