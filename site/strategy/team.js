// Team profile: how good is this robot, why, how steady, and what breaks?
import { d3, frame, xAxis, yAxis, legend, bar, tip, crosshair, C, fmt, textWidth, roomFor, cased } from '../../lib/vault.js'
import { sortBy } from '../../lib/data.js'
import { M, notes, matchesOf, sheetsOf, table, state, set, f1, signed, pct, words, plural, fact, select, eventOptions, strip, chart, escape } from './shell.js'

const better = (p) => (p === null || p === undefined ? '' : p >= 0.995 ? 'best of the field' : `better than ${pct(p)} of the field`)
const range = (i) => (i ? `${f1(i.low)} to ${f1(i.high)}` : '')

export function team(box, d) {
  const event = d.events.find((e) => e.id === state.event && e.teams.length) ?? d.events.find((e) => e.teams.length), field = sortBy(event.teams, 'rating', 'desc')
  const source = event.sources.find((q) => q.id === state.source) ?? sortBy(event.sources, (q) => sheetsOf(d, event.id, q.id).length, 'desc')[0], me = field.find((t) => String(t.team) === state.team) ?? field[0]
  const matches = matchesOf(d, event.id), sheets = source ? sheetsOf(d, event.id, source.id) : [], everyone = M.observations(sheets, d.lineup), p = M.profile({ team: me.team, seen: everyone, everyone, matches })
  const why = M.reasons(me, field, d.s.parts), place = field.indexOf(me) + 1, flags = source ? M.suspicious(d.s, sheets, matches, d.lineup, M.againstOfficial(d.s, everyone, matches)) : [], sure = source ? M.confidence(everyone, flags, [me]).find((c) => c.team === me.team) : null
  const strong = why.filter((r) => r.lead > 0.5).slice(0, 3), weak = why.filter((r) => r.lead < -0.3).reverse().slice(0, 2), unit = d.unit

  const short = [
    strong.length ? `Its rating comes from ${list(strong.map((r) => `${lower(r.label)} (${f1(r.value)} ${r.unit}, the field has ${f1(r.average)})`))}.` : 'No part of its game stands out from the field.',
    weak.length ? `Below the field: ${list(weak.map((r) => lower(r.label)))}.` : '',
    p.consistency ? `${p.consistency.cv < 0.3 ? 'It is steady' : p.consistency.cv < 0.55 ? 'It varies a normal amount' : 'It is hard to predict'}: a typical match is ${f1(p.total.low)} to ${f1(p.total.high)} ${unit}.` : '',
    p.reliability ? (p.reliability.failed ? `Scouts saw trouble in ${p.reliability.failed} of ${p.reliability.matches} matches.` : `No trouble in ${plural(p.reliability.matches, 'scouted match', 'scouted matches')}.`) : '',
    p.trend?.sure ? `It ${p.trend.last > p.trend.first ? 'improved' : 'dropped'} during the event, from ${f1(p.trend.first)} to ${f1(p.trend.last)} ${unit}.` : '',
  ].filter(Boolean)

  box.innerHTML = `<div class="choices">${select('event', 'Event', eventOptions(d), event.id)}${select('team', 'Team', field.map((t, i) => ({ value: t.team, label: `${i + 1}. ${t.team} ${t.name ?? ''}` })), me.team)}${event.sources.length > 1 ? select('source', 'Scouting from', event.sources.map((q) => ({ value: q.id, label: q.by })), source.id) : ''}</div>
    <section class="stack"><h2>${me.team} ${escape(me.name ?? '')}</h2><p class="lead">${short.map(escape).join(' ')}</p>
      ${strip([
        [`Rating (${d.rating})`, f1(me.rating), `${ordinal(place)} of ${field.length}`],
        ['Record', `${me.qual_w}–${me.qual_l}${me.qual_t ? `–${me.qual_t}` : ''}`, me.alliance ? `${me.captain ? 'captain of' : 'on'} alliance ${String(me.alliance).replace(/^alliance /i, '')}` : !field.some((t) => t.alliance) ? 'playoff alliances not in the files' : 'no playoff alliance'],
        p.total ? ['Average', `${f1(p.total.mean)}`, p.total.interval ? `true average likely ${range(p.total.interval)}` : unit] : p.alliance && ['Alliance average', f1(p.alliance.mean), 'nobody scouted this event'],
        p.total ? ['Median', f1(p.total.median), `worst ${f1(p.total.worst)}, best ${f1(p.total.best)}`] : p.alliance && ['Alliance median', f1(p.alliance.median), `worst ${f1(p.alliance.worst)}, best ${f1(p.alliance.best)}`],
        p.consistency && ['Consistency', `±${pct(p.consistency.cv)}`, `steadier than ${pct(p.consistency.beats)} of the field`],
        p.reliability && ['Trouble', `${p.reliability.failed} of ${p.reliability.matches}`, `likely ${pct(p.reliability.rate.low)} to ${pct(p.reliability.rate.high)} of matches`],
        sure && ['Trust in the average', { high: 'High', medium: 'Medium', low: 'Low', none: 'None' }[sure.level], sure.why],
      ])}</section>
    <section class="stack"><h2>Why it has this rating</h2><p class="quiet">Every dot is a robot at this event, further right is better. The parts at the top are where ${me.team} is furthest ahead.</p><div class="panel"><div id="why"></div></div></section>
    <section class="stack"><h2>Match by match</h2><div class="quiet">${p.seen.length ? `${words(unit)} this robot scored itself, counted by ${escape(source.by)}. ${notes(d)}` : 'Nobody scouted this robot here, so these are the scores of its whole alliance.'}</div><div class="panel"><div id="matches"></div></div></section>
    <div class="cols"><section><h2>Autonomous</h2>${p.auto ? `<p>${f1(p.auto.mean)} ${unit} on average, ${better(p.auto.beats)}. It scored in ${pct(p.autoScored.mean)} of its matches, and its best auto was worth ${f1(p.auto.best)}.</p>` : `<p>${me.ratingAuto === null ? 'Nothing is known about its auto.' : `Nobody scouted its auto here. Its auto rating is ${f1(me.ratingAuto)}, ${better(M.beats(me.ratingAuto, field.map((t) => t.ratingAuto)))}.`}</p>`}</section>
      <section><h2>Defense</h2>${defense(p, me, everyone)}</section>
      <section><h2>Reliability</h2>${p.reliability ? (p.reliability.failed ? `<ul class="strategy">${[...d3.group(p.reliability.kinds, (k) => k.what)].map(([what, g]) => `<li>${escape(words(what))}: ${g.map((k) => k.match ?? 'match unknown').join(', ')}</li>`).join('')}</ul>` : '<p>No scout wrote down a problem.</p>') : `<p class="quiet">The scouting of this event does not say when a robot broke.</p>`}</section></div>
    <section class="stack"><h2>Its season</h2><p class="quiet" id="season-text">How its rating moved from match to match.</p><div class="panel"><div id="season"></div></div></section>
    <section class="stack" id="robot"></section>`

  chart(box.querySelector('#why'), (el) => strips(el, why, field, me))
  chart(box.querySelector('#matches'), (el) => (p.seen.some((r) => r.match) ? matchBars(el, p, unit, everyone) : allianceBars(el, p)))
  season(box, d, me); robot(box, d, me)
  box.querySelector('#event').onchange = (e) => { set({ event: e.target.value, team: null, source: null }); team(box, d) }
  box.querySelector('#team').onchange = (e) => { set({ event: event.id, team: e.target.value }); team(box, d) }
  if (box.querySelector('#source')) box.querySelector('#source').onchange = (e) => { set({ source: e.target.value }); team(box, d) }
}
const lower = (t) => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t)
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`)
export const ordinal = (n) => fmt.nth(n)

function defense(p, me, everyone) {
  const q = p.defense, say = (x) => `${signed(x.mean)} points${x.interval && x.n > 2 ? ` (likely ${signed(x.interval.low)} to ${signed(x.interval.high)})` : ''} in ${plural(x.n, 'match', 'matches')}`
  const out = []
  if (q.known && q.played === q.known && !everyone.some((r) => r.defense === false)) out.push(`Scouts wrote that it defended in ${plural(q.played, 'match', 'matches')}. They did not write down when a robot did not defend.`)
  else if (q.known) out.push(q.played ? `Scouts saw it defend in ${q.played} of ${q.known} matches.` : `Scouts never saw it defend in ${plural(q.known, 'match', 'matches')}.`)
  if (q.when) out.push(`When it defended, opponents scored ${say(q.when)} compared with what was expected.${q.otherwise ? ` In its other matches: ${say(q.otherwise)}.` : ''}`)
  else if (q.all) out.push(`Opponents scored ${say(q.all)} compared with what was expected.`)
  else if (M.known(me.dpr)) out.push(`Its DPR is ${f1(me.dpr)}: its share of the points opponents scored.`)
  const x = q.when ?? q.all
  if (x) out.push(x.interval && x.n > 2 && x.interval.high < 0 ? 'That is more than luck would explain.' : 'That can still be luck, and two partners were on the field too.')
  return `<p>${out.map(escape).join(' ') || 'Nothing is known about its defense.'}</p>`
}

function strips(el, why, field, me) {
  if (!why.length) { el.innerHTML = '<p class="quiet">This event has no ratings.</p>'; return }
  const narrow = el.clientWidth < 560, step = narrow ? 46 : 32, labels = why.map((r) => r.label), left = narrow ? 8 : roomFor(labels, { size: 12, max: 230 }), right = narrow ? 96 : 150
  const f = frame(el, { height: why.length * step + 34, margin: { top: 8, right, bottom: 26, left } }), row = f.g.selectAll('.row').data(why).join('g').attr('transform', (_, i) => `translate(0,${i * step + (narrow ? 30 : step / 2)})`)
  legend(f, [{ label: String(me.team), color: C.s2, shape: 'dot' }, { label: 'Other robots', color: C.muted, shape: 'dot' }, { label: 'Average', color: C.ink, shape: 'line' }])
  row.each(function (r) {
    const g = d3.select(this), v = field.map((t) => t[r.key]).filter(M.known), x = d3.scaleLinear([Math.min(...v), Math.max(...v)], [6, f.w - 6])
    g.append('line').attr('x2', f.w).attr('stroke', C.grid)
    g.append('g').selectAll('circle').data(field.filter((t) => M.known(t[r.key]) && t !== me)).join('circle').attr('cx', (t) => x(t[r.key])).attr('r', 4).attr('fill', C.muted).attr('fill-opacity', 0.55)
    g.append('line').attr('x1', x(r.average)).attr('x2', x(r.average)).attr('y1', -9).attr('y2', 9).attr('stroke', C.ink).attr('stroke-width', 2)
    tip(g.append('circle').datum(r).attr('cx', x(r.value)).attr('r', 7).attr('fill', C.s2).attr('stroke', C.surface).attr('stroke-width', 2), () => ({ title: r.label, rows: [[`Team ${me.team}`, `${f1(r.value)} ${r.unit}`, C.s2], ['Average of the event', f1(r.average)], ['Best of the event', f1(r.best)], ['Better than', pct(r.beats)]] }))
    g.append('text').attr('x', narrow ? 0 : -10).attr('y', narrow ? -14 : 4).attr('text-anchor', narrow ? 'start' : 'end').style('font-size', '12px').text(r.label)
    g.append('text').attr('class', 'strong').attr('x', f.w + 12).attr('y', 4).style('font-size', '12px').text(f1(r.value))
    g.append('text').attr('class', 'soft').attr('x', f.w + 16 + textWidth(f1(r.value), 12, 650)).attr('y', 4).text(narrow ? r.unit : `${r.unit}, field ${f1(r.average)}`)
  })
  f.g.append('text').attr('class', 'soft').attr('x', f.w).attr('y', f.h + 18).attr('text-anchor', 'end').text('more')
}

const ALL = [['auto', 'Auto', C.s1], ['teleop', 'Teleop', C.s2], ['endgame', 'Endgame', C.s3]]
function matchBars(el, p, unit, everyone) {
  const PARTS = ALL.filter(([k]) => everyone.some((r) => r[k] > 0)) // some forms do not separate the endgame
  const seen = p.seen.filter((r) => r.match && M.known(r.total)), result = new Map(p.matches.map((m) => [m.match, m])), narrow = el.clientWidth < 520
  const f = frame(el, { height: 330, margin: { top: 30, right: 12, bottom: 58, left: 40 } }), x = d3.scaleBand(seen.map((r) => r.match), [0, f.w]).padding(0.22), y = d3.scaleLinear([0, Math.max(1, d3.max(seen, (r) => r.total))], [f.h, 0]).nice()
  yAxis(f, y, { label: words(unit) }); const a = xAxis(f, x)
  if (x.bandwidth() < 26) a.selectAll('text').attr('transform', 'rotate(-55)').attr('text-anchor', 'end').attr('dx', '-6').attr('dy', '2')
  legend(f, [...PARTS.map(([, label, color]) => ({ label, color })), { label: 'Average', color: C.ink, shape: 'dash' }, { label: 'T = trouble, D = defended', color: C.ink2, shape: 'ring' }])
  const g = f.g.append('g').selectAll('g').data(seen).join('g').attr('transform', (r) => `translate(${x(r.match)},0)`), w = x.bandwidth()
  g.each(function (r) { let at = 0; for (const [k, , color] of PARTS) { const v = r[k] ?? 0; if (v > 0) d3.select(this).append('rect').attr('y', y(at + v)).attr('width', w).attr('height', Math.max(0, y(at) - y(at + v) - (at ? 1 : 0))).attr('rx', 1.5).attr('fill', color); at += v } })
  cased(f.g.append('line').attr('class', 'ref').attr('x2', f.w).attr('y1', y(p.total.mean)).attr('y2', y(p.total.mean)))
  const g2 = f.g.append('g').selectAll('g').data(seen).join('g').attr('transform', (r) => `translate(${x(r.match)},0)`)
  g2.append('text').attr('class', 'strong halo').attr('text-anchor', 'middle').attr('x', w / 2).attr('y', (r) => y(r.total) - 5).style('font-size', w < 22 ? '9.5px' : null).text((r) => (w < 15 ? '' : fmt.int(r.total)))
  g2.append('text').attr('class', 'soft strong').attr('text-anchor', 'middle').attr('x', w / 2).attr('y', (r) => y(r.total) - 17).text((r) => [r.trouble?.length ? 'T' : '', r.defense ? 'D' : ''].join(''))
  tip(f.g.append('g').selectAll('rect').data(seen).join('rect').attr('x', (r) => x(r.match)).attr('width', w).attr('height', f.h).attr('fill', 'transparent'), (r) => { const m = result.get(r.match); return { title: `${r.match}${m ? `, ${{ W: 'won', L: 'lost', T: 'tied' }[m.result]} ${m.score} to ${m.opp_score}` : ''}`, rows: [...PARTS.map(([k, label, color]) => [label, f1(r[k]), color]), ['Together', f1(r.total)], ...(r.trouble?.length ? [['Trouble', r.trouble.join(', ')]] : []), ...(r.defense ? [['Defended', 'yes']] : []), ...(r.sheets > 1 ? [['Sheets averaged', r.sheets]] : [])] } })
}
function allianceBars(el, p) {
  const own = p.matches.filter((m) => m.score > 0); if (!own.length) { el.innerHTML = '<p class="quiet">There are no official matches for this team here.</p>'; return }
  const f = frame(el, { height: 300, margin: { top: 24, right: 12, bottom: 58, left: 40 } }), x = d3.scaleBand(own.map((m) => m.match), [0, f.w]).padding(0.22), y = d3.scaleLinear([0, d3.max(own, (m) => m.score)], [f.h, 0]).nice()
  yAxis(f, y, { label: 'Alliance score' }); const a = xAxis(f, x); if (x.bandwidth() < 26) a.selectAll('text').attr('transform', 'rotate(-55)').attr('text-anchor', 'end').attr('dx', '-6').attr('dy', '2')
  legend(f, [{ label: 'Won', color: C.s1 }, { label: 'Lost or tied', color: C.muted }])
  tip(f.g.append('g').selectAll('path').data(own).join('path').attr('d', (m) => bar(x(m.match), y(m.score), x.bandwidth(), f.h - y(m.score), 'up')).attr('fill', (m) => (m.result === 'W' ? C.s1 : C.muted)), (m) => ({ title: m.match, rows: [['Score', m.score], ['Opponents', m.opp_score]] }))
}

async function season(box, d, me) {
  const el = box.querySelector('#season'), text = box.querySelector('#season-text')
  if (d.rating !== 'EPA') { text.textContent = 'The 2024 files have no rating from match to match, so there is no season line.'; el.parentNode.remove(); return }
  const own = sortBy((await table(d.year, 'epa_history.csv')).filter((r) => r.team === me.team), 'seq')
  if (!box.contains(el)) return
  if (own.length < 3) { text.textContent = 'There are too few rated matches to show a line.'; el.parentNode.remove(); return }
  const spans = [...d3.group(own, (r) => r.event)].map(([event, g]) => ({ event, name: d.eventName(event), from: own.indexOf(g[0]), to: own.indexOf(g[g.length - 1]) }))
  text.textContent = `Its ${d.rating} went from ${f1(own[0].epa)} to ${f1(own[own.length - 1].epa)} over ${own.length} matches${d.year >= 2025 ? ' of the events in this vault' : ''}. The highest point was ${f1(d3.max(own, (r) => r.epa))}.`
  chart(el, () => {
    const f = frame(el, { height: 290, margin: { top: 34, right: 16, bottom: 36, left: 40 } }), x = d3.scaleLinear([0, own.length - 1], [0, f.w]), y = d3.scaleLinear([0, d3.max(own, (r) => r.epa) * 1.05], [f.h, 0]).nice()
    f.g.append('g').selectAll('rect').data(spans.filter((_, i) => i % 2 === 0)).join('rect').attr('x', (s) => x(Math.max(0, s.from - 0.5))).attr('width', (s) => x(Math.min(own.length - 1, s.to + 0.5)) - x(Math.max(0, s.from - 0.5))).attr('height', f.h).attr('fill', C.faint)
    yAxis(f, y, { label: 'Rating (EPA)' }); xAxis(f, x, { label: 'Match of the season', format: (v) => (Number.isInteger(v) ? v + 1 : '') })
    f.g.append('g').selectAll('text').data(spans).join('text').attr('class', 'soft').attr('x', (s) => x(Math.max(0, s.from - 0.5)) + 4).attr('y', 11).text((s) => { const w = x(s.to) - x(s.from) - 6, t = s.name; return textWidth(t, 11) < w ? t : textWidth(s.event, 11) < w ? s.event : '' })
    for (const [k, color] of [['auto_epa', C.s1], ['epa', C.s2]]) f.g.append('path').attr('fill', 'none').attr('stroke', color).attr('stroke-width', k === 'epa' ? 2.5 : 1.5).attr('d', d3.line().x((_, i) => x(i)).y((r) => y(r[k])).defined((r) => M.known(r[k]))(own))
    legend(f, [{ label: 'Whole rating', color: C.s2, shape: 'line' }, { label: 'Auto part', color: C.s1, shape: 'line' }])
    crosshair(f, { xs: d3.range(own.length), x, dots: (i) => [{ y: y(own[i].epa), color: C.s2 }] }, (i) => ({ title: `${own[i].event} ${own[i].match}`, rows: [['Rating after it', f1(own[i].epa), C.s2], ['Auto', f1(own[i].auto_epa), C.s1], ['Teleop', f1(own[i].teleop_epa)], ['Endgame', f1(own[i].endgame_epa)]] }))
  })
}

async function robot(box, d, me) {
  const el = box.querySelector('#robot'), pits = Object.fromEntries(await Promise.all((d.s.pits ?? []).map(async (p) => [p.file, await table(d.year, p.file)])))
  if (!box.contains(el)) return
  const mine = M.designs(d.s, pits, d.teams, M.observations(d.sheets, d.lineup)).filter((r) => r.team === me.team), best = mine.find((r) => r.event === me.event) ?? M.oncePerTeam(mine)[0]
  if (!best || !Object.keys(best.d).length) { el.innerHTML = '<h2>The robot</h2><p class="quiet">No pit sheet and not enough scouting for this robot.</p>'; return }
  const known = d.s.design.filter((q) => best.d[q.key] !== undefined), from = [...new Set(Object.values(best.from))]
  el.innerHTML = `<h2>The robot</h2><p class="quiet">From ${escape(from.map((s) => (s === 'seen in matches' ? 'what scouts saw' : `the pit sheet of ${s}`)).join(' and '))}${best.event === me.event ? '' : `, from ${escape(d.eventName(best.event))}`}. <a href="?${new URLSearchParams({ ...state, view: 'design', vs: me.team })}">Compare this design with others</a></p>
    <dl class="facts">${known.map((q) => `<div><dt>${escape(q.label)}</dt><dd>${escape(fact(q, best.d[q.key]))}</dd></div>`).join('')}</dl>`
}
