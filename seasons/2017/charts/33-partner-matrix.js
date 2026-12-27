import { d3, frame, legend, tip, C, fmt, roomFor, cased } from '../../../lib/vault.js'
import { sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2017-33',
  title: 'Who has already played together?',
  question: 'Which top teams were partners in qualifying, and which of them ended up in the same alliance?',
  form: 'Adjacency matrix',
  family: 'flow',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Carson division 2017, the 20 best ranked of 68 teams, 114 qualification matches',
  shape: '[{ a, b, rankA, rankB, matches: [\'qm12\'], allies }] one row per pair of teams',
  read: 'Rows and columns are the same teams, best rank first; the grey diagonal is each team meeting itself. A filled square means the two were partners in a qualification match. An outlined square means they later played in the same playoff alliance. Both halves of the picture show the same pairs.',
  adapt: 'Works for any link between teams: partners, opponents, same district. Change EVENT and TOP.',
}

const EVENT = '2017cars', TOP = 20

export function prepare({ matches, teams }) {
  const best = sortBy(teams.filter((t) => t.event === EVENT && t.rank <= TOP), 'rank'), quals = matches.filter((m) => m.event === EVENT && m.level === 'qm')
  return best.flatMap((a, i) => best.slice(i + 1).map((b) => ({
    a: a.team, b: b.team, rankA: a.rank, rankB: b.rank, allies: a.alliance !== null && a.alliance === b.alliance,
    matches: quals.filter((m) => [a, b].every((t) => [m.team1, m.team2, m.team3].includes(t.team))).map((m) => m.match),
  })))
}

export function draw(el, rows) {
  const teams = d3.sort(new Set(rows.flatMap((d) => [d.a, d.b])), (t) => (rows.find((d) => d.a === t)?.rankA ?? Infinity))
  const width = el.clientWidth || 720, phone = width < 500, left = roomFor(teams, { size: phone ? 10 : 11, pad: 34 }), size = Math.min(width - left - 6, 520)
  const pad = (width - left - 6 - size) / 2
  const f = frame(el, { height: size + 50, margin: { top: 44, left: left + pad, right: 6 + pad, bottom: 6 } })
  legend(f, [{ label: 'Partners in qualifying', color: C.s1 }, { label: 'Outlined: same playoff alliance later', color: C.ink, shape: 'ring' }])
  const at = d3.scaleBand(teams, [0, size]).paddingInner(0.1), cell = at.bandwidth()

  const cells = rows.flatMap((d) => [{ ...d, row: d.a, column: d.b }, { ...d, row: d.b, column: d.a }])
  const marks = f.g.append('g').selectAll('rect').data(cells).join('rect')
    .attr('x', (d) => at(d.column)).attr('y', (d) => at(d.row)).attr('width', cell).attr('height', cell).attr('rx', 2).attr('fill', (d) => (d.matches.length ? C.s1 : C.faint))
  f.g.append('g').selectAll('rect').data(teams).join('rect').attr('x', (t) => at(t)).attr('y', (t) => at(t)).attr('width', cell).attr('height', cell).attr('rx', 2).attr('fill', C.axis)
  cased(f.g.append('g').style('pointer-events', 'none').selectAll('rect').data(cells.filter((d) => d.allies)).join('rect')
    .attr('x', (d) => at(d.column)).attr('y', (d) => at(d.row)).attr('width', cell).attr('height', cell).attr('rx', 2).attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', phone ? 2 : 2.5))

  const names = f.g.append('g'), middle = (t) => at(t) + cell / 2, font = phone ? '10px' : '11px'
  names.selectAll('text.row').data(teams).join('text').attr('x', -8).attr('y', (t) => middle(t) + 4).attr('text-anchor', 'end').style('font-size', font).text((t) => t)
  names.selectAll('text.rank').data(teams.filter((t, i) => !phone && (i === 0 || (i + 1) % 5 === 0))).join('text').attr('class', 'soft').attr('x', -left).attr('y', (t) => middle(t) + 4).text((t) => `${teams.indexOf(t) + 1}`)
  if (!phone) names.append('text').attr('class', 'soft').attr('x', -left).attr('y', -8).text('Rank')
  names.selectAll('text.column').data(teams).join('text').attr('transform', (t) => `translate(${middle(t) + 4},-6) rotate(-90)`).style('font-size', font).text((t) => t)
  tip(marks, (d) => ({ title: `${d.row} and ${d.column}`, rows: [['Partners in', d.matches.length ? d.matches.join(', ') : 'no match'], ['Same playoff alliance', d.allies ? 'yes' : 'no']] }))
}

export function takeaway(rows) {
  const met = rows.filter((d) => d.matches.length).length, allies = rows.filter((d) => d.allies), known = allies.filter((d) => d.matches.length).length
  const before = `Only ${met} of the ${rows.length} possible pairs (${fmt.pct(met / rows.length)}) had been partners in qualifying.`
  return allies.length ? `${before} Of the ${allies.length} pairs that later shared a playoff alliance, ${known} already had. That is ${fmt.pct(known / allies.length)}, but ${allies.length} pairs are too few to prove a habit.` : before
}
