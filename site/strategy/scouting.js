// Scouting check: can we trust our scouting, and where should we look again?
import { d3, frame, xAxis, yAxis, legend, tip, nearest, C, fmt } from '../../lib/vault.js'
import { sortBy, toCsv } from '../../lib/data.js'
import { M, matchesOf, sheetsOf, state, set, f1, signed, pct, words, plural, select, eventOptions, rows, chart, choices, escape } from './shell.js'

const SHOWN = 6
export function scouting(box, d) {
  const event = d.events.find((e) => e.id === state.event && e.sources.length) ?? d.events.find((e) => e.sources.length), source = event.sources.find((q) => q.id === state.source) ?? sortBy(event.sources, (q) => sheetsOf(d, event.id, q.id).length, 'desc')[0]
  const enough = Math.min(12, Math.max(3, +(state.enough ?? 6) || 6)), matches = matchesOf(d, event.id), sheets = sheetsOf(d, event.id, source.id), seen = M.observations(sheets, d.lineup)
  const cover = M.coverage(sheets, matches), official = M.againstOfficial(d.s, seen, matches), odd = M.suspicious(d.s, sheets, matches, d.lineup, official), main = d.s.fields.find((q) => q.main), sure = M.confidence(seen, odd, event.teams, { enough })
  const check = official.summary.find((c) => c.key === state.check) ?? official.summary.find((c) => c.key === main.key) ?? official.summary[0], crew = M.scouts(sheets, official, official.summary.some((c) => c.key === main.key) ? main.key : check?.key)
  const typical = d3.mean(seen, (r) => r.n[main.key]) ?? 1, close = Math.max(1, Math.round(0.3 * typical)), own = M.comparePairs(sheets, main.key, close), impossible = odd.filter((o) => o.level === 2), few = sure.filter((c) => c.n < enough), count = (l) => sure.filter((c) => c.level === l).length, names = new Map(event.teams.map((t) => [t.team, t.name]))
  const others = event.sources.filter((q) => q !== source), rival = others.find((q) => q.id === state.rival) ?? others[0], double = rival ? between(d, event, source, rival, main, close) : null

  // five checks, each with a verdict that a new scout understands
  const rate = (value, good, fair) => (value === null || value === undefined ? 'unknown' : value <= good ? 'good' : value <= fair ? 'fair' : 'bad')
  const lost = cover.expected ? cover.missing.length / cover.expected : null, off = check ? Math.round(100 * check.miss / Math.max(check.usual, 0.1)) / 100 : null, lean = check ? Math.round(100 * Math.abs(1 - check.share)) / 100 : null, both = double?.pairs.length >= 20 ? double.pairs.length : own.pairs.length >= 20 ? own.pairs.length : 0, strange = sheets.length ? odd.length / sheets.length : null, agree = double?.pairs.length >= 20 ? double.near : own.pairs.length >= 20 ? own.near : null, order = ['good', 'fair', 'bad'], worst = (a, b) => order[Math.max(order.indexOf(a), order.indexOf(b))]
  const checks = [
    { key: 'complete', title: 'Is anything missing?', state: rate(lost, 0.02, 0.1), text: cover.expected ? (cover.missing.length ? `${cover.missing.length.toLocaleString('en')} of ${cover.expected.toLocaleString('en')} robots in matches have no sheet.` : 'No, every robot in every match has a sheet.') : 'We cannot tell: there are no match numbers or no official results.' },
    { key: 'correct', title: 'Are the numbers right?', state: check ? worst(rate(off, 0.15, 0.3), rate(lean, 0.05, 0.12)) : 'unknown', text: check ? `Scouts are usually off by ${f1(check.miss)} when an alliance has ${f1(check.usual)} ${lower(check.label)}.` : 'We cannot tell: no official number can be compared.' },
    { key: 'odd', title: 'Does any entry look wrong?', state: impossible.length > sheets.length * 0.01 ? 'bad' : rate(strange, 0.01, 0.05), text: odd.length ? `${plural(odd.length, 'entry looks', 'entries look')} strange${impossible.length ? `, ${impossible.length} cannot be true` : ''}.` : 'No, nothing looks strange.' },
    { key: 'enough', title: 'Did we watch every robot enough?', state: event.teams.length ? rate(few.length / Math.max(1, sure.length), 0.02, 0.15) : 'unknown', text: few.length ? `${plural(few.length, 'robot was', 'robots were')} watched in fewer than ${enough} matches.` : `Yes, every robot in at least ${enough} matches.` },
    { key: 'agree', title: 'Do the scouts agree?', state: agree === null ? 'unknown' : rate(1 - agree, 0.2, 0.4), text: agree === null ? 'We cannot tell: too few robots were watched twice in one match.' : `Two sheets about the same robot are at most ${close} apart in ${pct(agree)} of ${both.toLocaleString('en')} cases.` },
  ]
  const bad = checks.filter((c) => c.state === 'bad').length, fair = checks.filter((c) => c.state === 'fair').length, good = checks.filter((c) => c.state === 'good').length, unknown = 5 - good - fair - bad
  // what to do first: what cannot be true, then the worst check
  const jobs = { complete: 'find out why sheets are missing', correct: `practise counting ${check ? lower(check.label) : ''}`, odd: impossible.length ? `look at the ${plural(impossible.length, 'entry that cannot be true', 'entries that cannot be true')}` : 'look at the strange entries', enough: 'watch the robots with few matches', agree: 'let two scouts compare how they count' }
  const first = impossible.length ? 'odd' : (checks.find((c) => c.state === 'bad') ?? checks.find((c) => c.state === 'fair'))?.key
  const opened = new Set(String(state.open ?? '').split(',').filter(Boolean))

  const picks = choices(d, `${select('event', 'Event', eventOptions(d, true), event.id)}${event.sources.length > 1 ? select('source', 'Scouted by', event.sources.map((q) => ({ value: q.id, label: q.by })), source.id) : ''}`)
  const elsewhere = state.event && state.event !== event.id ? d.events.find((e) => e.id === state.event) : null
  box.innerHTML = `${elsewhere ? `<p class="note">Nobody scouted ${escape(elsewhere.name)}. This is ${escape(event.name)}.</p>` : ''}<section class="card verdict ${bad ? 'bad' : fair ? 'fair' : 'good'}"><h2>${bad > 1 || (bad && good < 3) ? 'Be careful with this scouting' : bad ? 'Mostly fine, with one real problem' : fair > 2 ? 'Usable scouting, but check a few things' : fair ? 'Good scouting, with something to check' : 'You can trust this scouting'}</h2>${first ? `<p><strong>Start here:</strong> ${escape(jobs[first])}.</p>` : ''}<p class="quiet">${escape(source.by)} at ${escape(event.name)}. ${[[good, 'good'], [fair, 'to check'], [bad, bad === 1 ? 'problem' : 'problems'], [unknown, 'not known']].filter(([n]) => n).map(([n, w]) => `${n} ${w}`).join(', ')}.</p></section>
    <div class="checks">${checks.map((c) => `<details data-check-key="${c.key}"${opened.has(c.key) ? ' open' : ''}><summary><span class="badge ${c.state}">${{ good: 'Good', fair: 'Check', bad: 'Problem', unknown: 'Not known' }[c.state]}</span><span class="ask"><strong>${c.title}</strong><span>${escape(c.text)}</span></span></summary><div class="inside"></div></details>`).join('')}</div>`

  const again = (changes) => { const y = scrollY; set(changes); scouting(box, d); scrollTo(0, y) }
  const fill = {
    complete(el) {
      el.innerHTML = cover.expected ? `<p class="quiet">One square is one robot in one match.${cover.missing.length ? ' Empty squares have no sheet.' : ''}${cover.cells.some((c) => c.sheets > 1) ? ' A stronger colour means more than one sheet.' : ''}</p><div id="cover"></div>` : '<p>To check this, a scouting form needs the match number.</p>'
      if (cover.expected) chart(el.querySelector('#cover'), (c) => grid(c, cover, names))
    },
    correct(el) {
      if (!check) { el.innerHTML = `<p>${matches.length ? 'No alliance has all three robots scouted with a number that is also in the official results.' : 'This vault has no official results for this event.'}</p>`; return }
      el.innerHTML = `<p class="quiet">One dot is one alliance in one match. On the line, scouts and officials agree. Below it, scouts missed something.</p>${official.summary.length > 1 ? `<div class="choices">${select('check', 'Compare', official.summary.map((c) => ({ value: c.key, label: c.label })), check.key)}</div>` : ''}<div class="narrow" id="official"></div><p>An alliance usually has ${f1(check.usual)}, and the scouts were off by ${f1(check.miss)} on average.</p>`
      chart(el.querySelector('#official'), (c) => versus(c, official.rows.filter((r) => r.check === check.key).map((r) => ({ x: r.official, y: r.scouted, title: `${r.match}, ${r.alliance}`, rows: [['Official', f1(r.official)], ['Scouted', f1(r.scouted)], ...r.robots.map((q) => [`Team ${q.team}`, f1(q.n[check.key])])], off: odd.some((o) => !o.team && o.match === r.match && o.alliance === r.alliance && o.why.startsWith(check.label)) })), 'Official', 'Scouted', check.label))
      if (el.querySelector('#check')) el.querySelector('#check').onchange = (e) => { again({ check: e.target.value }); box.querySelector('#check').focus({ preventScroll: true }) }
    },
    odd(el) { el.innerHTML = '<p class="quiet">A strange entry can still be right. Watch the video before you change it.</p><div id="odd"></div>'; oddList(el.querySelector('#odd'), odd, names, `${event.id}-${source.id}`) },
    enough(el) {
      el.innerHTML = `<div class="choices"><label class="choice"><span>Matches you want for each robot: <output id="enough-out">${enough}</output></span><input type="range" id="enough" min="3" max="12" value="${enough}"></label></div>${few.length ? `<p><strong>Watch these more:</strong> ${few.slice(0, 14).map((c) => `${c.team} (${c.n})`).join(', ')}${few.length > 14 ? ` and ${few.length - 14} more` : ''}.</p>` : ''}
        <p class="quiet">The robots we know least about come first. A long line means the real average could be far away.</p><div id="sure"></div>${sure.length > 12 ? '<p><button class="btn" type="button" id="everyone">Show every robot</button></p>' : ''}`
      let all = false; const node = el.querySelector('#sure'), least = () => intervals(node, sure, d.unit, enough, all)
      chart(node, least)
      if (el.querySelector('#everyone')) el.querySelector('#everyone').onclick = (e) => { all = !all; e.target.textContent = all ? 'Show only the least certain' : 'Show every robot'; least() }
      el.querySelector('#enough').oninput = (e) => { el.querySelector('#enough-out').textContent = e.target.value }
      el.querySelector('#enough').onchange = (e) => { again({ enough: e.target.value }); box.querySelector('#enough').focus({ preventScroll: true }) }
    },
    agree(el) {
      const key = official.summary.some((c) => c.key === main.key) ? main : check
      el.innerHTML = `${double ? `${others.length > 1 ? `<div class="choices">${select('rival', 'Compare with', others.map((q) => ({ value: q.id, label: q.by })), rival.id)}</div>` : ''}<p>${double.pairs.length ? `${escape(source.by)} and ${escape(rival.by)} watched the same robots. On ${lower(main.label)} they differ by ${f1(double.average)} on average.` : 'The two teams never have a number for the same robot in the same match.'}</p>${double.pairs.length ? '<div class="narrow" id="rivals"></div><div id="disputes"></div>' : ''}` : ''}
        ${own.pairs.length ? `<p>${plural(own.pairs.length, 'time')} two sheets of ${escape(source.by)} describe the same robot in the same match. ${pct(own.same)} say exactly the same ${lower(main.label)}, ${pct(own.near)} are at most ${f1(close)} apart.</p>` : double ? '' : '<p>Every robot had one sheet per match, so opinions cannot be compared. Compare with the official results instead.</p>'}
        ${crew.length > 1 && key ? `<h3>Scout by scout</h3><p class="quiet">“Too many or few” shows if a scout writes too many (+) or too few (−) ${lower(key.label)} per robot. It is an estimate: trust it after about ten alliances.</p>${rows(['Scout', { label: 'Sheets', n: true }, { label: 'Too many or few', n: true }, { label: 'Alliances checked', n: true }, { label: 'Strange entries', n: true }], crew.map((c) => [escape(c.scout), c.sheets, c.lean === null ? '–' : signed(c.lean), c.alliances, odd.filter((o) => o.team && o.scout === c.scout).length]))}` : '<p class="quiet">The file does not name the scouts, so they cannot be compared one by one.</p>'}`
      if (double?.pairs.length) {
        chart(el.querySelector('#rivals'), (c) => versus(c, double.pairs.map((p) => ({ x: p.x, y: p.y, title: `${p.match}, team ${p.team}`, rows: [[source.by, f1(p.x)], [rival.by, f1(p.y)]] })), source.by, rival.by, main.label))
        el.querySelector('#disputes').innerHTML = `<h3>Biggest differences</h3>${rows(['Match', 'Team', { label: short(source.by), n: true }, { label: short(rival.by), n: true }], double.pairs.slice(0, 5).map((p) => [p.match, `${p.team} ${escape(names.get(p.team) ?? '')}`, f1(p.x), f1(p.y)]))}`
      }
      if (el.querySelector('#rival')) el.querySelector('#rival').onchange = (e) => { again({ rival: e.target.value }); box.querySelector('#rival').focus({ preventScroll: true }) }
    },
  }
  for (const q of box.querySelectorAll('[data-check-key]')) {
    const inside = q.querySelector('.inside'), open = () => { if (q.open && !inside.childElementCount) fill[q.dataset.checkKey](inside) }
    q.ontoggle = () => { open(); if (q.open) opened.add(q.dataset.checkKey); else opened.delete(q.dataset.checkKey); set({ open: [...opened].join(',') }) }
    open()
  }
  picks.querySelector('#event').onchange = (e) => { set({ event: e.target.value, source: null, rival: null, check: null }); scouting(box, d) }
  if (picks.querySelector('#source')) picks.querySelector('#source').onchange = (e) => { set({ source: e.target.value, rival: null }); scouting(box, d) }
}
const lower = (t) => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t)
const short = (by) => /FRC \d+/.exec(by)?.[0] ?? by

/** The same robots in the same matches, seen by two teams. */
function between(d, event, a, b, main, close) {
  const A = M.observations(sheetsOf(d, event.id, a.id), d.lineup), B = new Map(M.observations(sheetsOf(d, event.id, b.id), d.lineup).filter((r) => r.match).map((r) => [`${r.match} ${r.team}`, r]))
  const pairs = A.filter((r) => r.match).flatMap((r) => { const o = B.get(`${r.match} ${r.team}`), x = r.n[main.key], y = o?.n[main.key]; return M.known(x) && M.known(y) ? [{ match: r.match, team: r.team, x, y, diff: Math.abs(x - y) }] : [] }).sort((p, q) => q.diff - p.diff)
  return { pairs, average: d3.mean(pairs, (p) => p.diff), near: pairs.length ? pairs.filter((p) => p.diff <= close).length / pairs.length : null }
}

function oddList(el, odd, names, file) {
  if (!odd.length) { el.innerHTML = '<p>Nothing looks odd.</p>'; return }
  const draw = (all) => {
    el.innerHTML = `${rows(['', 'Match', 'Robot', 'Why', 'Scout'], (all ? odd : odd.slice(0, SHOWN)).map((o) => [o.level === 2 ? '<span class="badge bad">Impossible</span>' : '<span class="badge fair">Unlikely</span>', o.match ?? '', o.team ? `${o.team} <span class="quiet">${escape(names.get(o.team) ?? '')}</span>` : o.teams ? `${o.teams.join(', ')} <span class="quiet">${o.alliance}</span>` : '', escape(o.why), escape(o.scout ?? '')]), 'wide')}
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
function intervals(el, sure, unit, enough, all) {
  const rank = { none: 0, low: 0, medium: 1, high: 2 }, wide = (c) => (c.off === null ? Infinity : c.off / Math.max(1, c.mean)), sorted = sure.filter((c) => M.known(c.mean)).sort((a, b) => rank[a.level] - rank[b.level] || wide(b) - wide(a)), list = all ? sorted : sorted.slice(0, 12), step = 24, never = sure.length - sorted.length, f = frame(el, { height: list.length * step + 62, margin: { top: 14, right: 116, bottom: 44, left: 52 } }), top = d3.quantile(list.map((c) => c.mean + (c.off ?? 0)).sort(d3.ascending), 0.98) ?? 1, x = d3.scaleLinear([0, top * 1.05], [0, f.w]).clamp(true)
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
