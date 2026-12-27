import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy, matchOrder } from '../../../lib/data.js'

export const meta = {
  id: '2019-38',
  title: 'Which questions do scouts skip?',
  question: 'Are answers missing here and there, or is there a pattern behind the empty cells?',
  form: 'Missing-value matrix',
  family: 'quality',
  data: 'scouting_4915_pnw.csv',
  scope: 'Glacier Peak district event 2019, 316 scouting reports',
  shape: '[{ match, scout, blanks, "Climb level": 0, ... }] one row per report; 1 means the answer is missing',
  read: 'Every thin row is one scouting report and every column one question. Blue means the answer is missing. Reports from the same scout stand together, the scouts with the most gaps on top. The percentages say how often each question was skipped. A skipped number may have been saved as 0, and that cannot be seen here.',
  adapt: 'List your own form in QUESTIONS, in the order scouts see it. Whole blue blocks mean a page was missed; single marks mean a question was unclear.',
}

const EVENT = '2019wasno', NAMED = 3
const QUESTIONS = {
  'Start position': 'start_position', 'Preload': 'preload', 'Climb level': 'climb_level', 'Time on defense': 'defense_pct', 'Fouls': 'fouls',
  'Defended well': 'defended_well', 'Weak to defense': 'weak_to_defense', 'Disabled': 'disabled', 'Broke': 'failure', 'Tipped over': 'tipped', 'Reckless': 'reckless',
  'Yellow card': 'yellow_card', 'Red card': 'red_card',
}
const names = Object.keys(QUESTIONS)

export function prepare({ scouting_4915_pnw }) {
  const reports = scouting_4915_pnw.filter((r) => r.event === EVENT).map((r) => {
    const missing = Object.fromEntries(names.map((q) => [q, r[QUESTIONS[q]] === null ? 1 : 0]))
    return { match: r.match, scout: r.scout, blanks: d3.sum(names, (q) => missing[q]), ...missing }
  })
  const scouts = d3.sort(groupBy(reports, 'scout').values(), (g) => -g.filter((r) => r.blanks).length)
  return scouts.flatMap((g) => sortBy(g, (r) => matchOrder(r.match)))
}

export function draw(el, rows) {
  const wide = el.clientWidth >= 560
  const f = frame(el, { height: 600, margin: { top: 122, left: 4, right: wide ? 150 : 72, bottom: 8 } })
  const x = d3.scaleBand(names, [0, f.w]).paddingInner(0.08), y = d3.scaleLinear([0, rows.length], [0, f.h])
  legend(f, [{ label: 'Missing', color: C.s1 }, { label: 'Answered', color: C.faint }])
  f.g.append('g').selectAll('rect').data(names).join('rect').attr('x', x).attr('width', x.bandwidth()).attr('height', f.h).attr('fill', C.faint)

  // neighbours that are both empty become one block, which keeps the picture sharp and light
  const runs = names.flatMap((q) => {
    const out = []
    rows.forEach((r, i) => { if (!r[q]) return; const last = out.at(-1); if (last && last.to === i) last.to++; else out.push({ q, from: i, to: i + 1 }) })
    return out
  })
  f.g.append('g').selectAll('rect').data(runs).join('rect').attr('x', (d) => x(d.q)).attr('width', x.bandwidth()).attr('y', (d) => y(d.from))
    .attr('height', (d) => y(d.to) - y(d.from)).attr('fill', C.s1)

  const head = f.g.append('g').selectAll('g').data(names).join('g').attr('transform', (q) => `translate(${x(q) + x.bandwidth() / 2},0)`)
  head.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', -7).style('font-size', wide ? '11px' : '10px')
    .text((q) => (wide ? fmt.pct : fmt.int)((wide ? 1 : 100) * d3.mean(rows, (r) => r[q])))
  head.append('text').attr('transform', `translate(4,-24) rotate(${wide ? -48 : -90})`).attr('dy', wide ? 0 : -1).text((q) => q)

  if (!wide) f.g.append('text').attr('class', 'soft').attr('x', f.w + 7).attr('y', -7).text('% missing')

  let from = 0
  const scouts = [...groupBy(rows, 'scout').values()].map((reports) => {
    const s = { from, to: from + reports.length, gaps: reports.filter((r) => r.blanks).length, reports }
    from = s.to
    return s
  })
  const side = f.g.append('g').selectAll('g').data(scouts.slice(0, NAMED)).join('g').attr('transform', (s) => `translate(${f.w + 7},0)`)
  side.append('path').attr('fill', 'none').attr('stroke', C.ink2).attr('d', (s) => `M0,${y(s.from) + 1.5}h5V${y(s.to) - 1.5}h-5`)
  side.append('text').attr('class', 'strong').attr('x', 12).attr('y', (s) => (y(s.from) + y(s.to)) / 2 - (y(s.to) - y(s.from) > 26 ? 2 : -4))
    .text((s) => (wide ? `One scout: ${s.gaps} of ${s.reports.length}` : `${s.gaps} of ${s.reports.length}`))
  side.filter((s) => y(s.to) - y(s.from) > 26).append('text').attr('class', 'soft').attr('x', 12).attr('y', (s) => (y(s.from) + y(s.to)) / 2 + 13)
    .text(wide ? 'reports with gaps' : 'have gaps')

  const blocks = [...scouts.slice(0, NAMED).map((s) => ({ ...s, title: 'One scout' })),
    { from: scouts[NAMED].from, to: rows.length, reports: rows.slice(scouts[NAMED].from), title: `The other ${scouts.length - NAMED} scouts` }]
  const cells = f.g.append('g').selectAll('rect').data(blocks.flatMap((b) => names.map((q) => ({ ...b, q })))).join('rect')
    .attr('x', (d) => x(d.q)).attr('width', x.bandwidth()).attr('y', (d) => y(d.from)).attr('height', (d) => y(d.to) - y(d.from)).attr('fill', 'transparent')
  tip(cells, (d) => ({ title: d.q, rows: [[d.title, `${d.reports.length} reports`], ['Missing answers', d3.sum(d.reports, (r) => r[d.q]), C.s1]] }))
}

export function takeaway(rows) {
  const gaps = rows.filter((r) => r.blanks), scouts = [...groupBy(gaps, 'scout').values()], two = d3.sum(d3.sort(scouts, (g) => -g.length).slice(0, 2), (g) => g.length)
  const last = names.at(-1), whole = gaps.filter((r) => r.blanks > 1).length
  return `${fmt.pct(gaps.length / rows.length)} of the reports have a gap, but two scouts wrote ${fmt.pct(two / gaps.length)} of those. ${fmt.pct(whole / gaps.length)} of the reports with a gap miss more than one answer, so scouts skip a part of the form, not a question. "${last}" is empty in ${fmt.pct(d3.mean(rows, (r) => r[last]))} of all reports.`
}
