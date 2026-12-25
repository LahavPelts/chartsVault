import { d3, frame, tip, C } from '../../../lib/vault.js'
import { top } from '../../../lib/data.js'

export const meta = {
  id: '2018-30',
  title: 'Which regions teamed up on Einstein?',
  question: 'When alliances reached the last round of the world championship, where did the partners come from?',
  form: 'Chord diagram',
  family: 'flow',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Einstein playoffs 2018 in Houston and Detroit, 43 teams',
  shape: '[{ a, b, pairs }] one row per two regions, pairs = partnerships between them',
  read: 'Einstein is the final stage of the world championship. Each ribbon joins two regions; its width is the number of team pairs that played on the same alliance there. A ribbon that returns to its own arc joins two teams of one region.',
  adapt: 'Set HIGHLIGHT to your own state or country and EVENTS to the events you care about.',
}

const EVENTS = ['2018cmptx', '2018cmpmi'], HIGHLIGHT = 'Michigan', SHOW = 7, REST = 'Other US states'
const STATES = { MI: 'Michigan', CA: 'California', WA: 'Washington', TX: 'Texas', NY: 'New York', CO: 'Colorado', NC: 'N. Carolina' }

export function prepare({ matches, teams }) {
  const home = new Map(teams.map((t) => [t.team, t.country === 'USA' ? STATES[t.state] ?? t.state : t.country]))
  const partners = new Set()
  for (const m of matches.filter((r) => EVENTS.includes(r.event))) {
    for (const pair of d3.cross([m.team1, m.team2, m.team3], [m.team1, m.team2, m.team3])) if (pair[0] < pair[1]) partners.add(pair.join())
  }
  const pairs = [...partners].map((p) => p.split(',').map((t) => home.get(+t)))
  const size = d3.rollup(pairs.flat(), (v) => v.length, (d) => d)
  const shown = new Set(top([...size], SHOW, (d) => d[1]).map((d) => d[0]))
  const named = pairs.map((p) => p.map((r) => (shown.has(r) ? r : REST)).sort((a, b) => (a === REST) - (b === REST) || d3.ascending(a, b)))
  return d3.flatRollup(named, (v) => v.length, (d) => d[0], (d) => d[1]).map(([a, b, n]) => ({ a, b, pairs: n }))
}

export function draw(el, rows) {
  const f = frame(el, { height: Math.min(500, (el.clientWidth || 720) * 0.78), margin: { top: 8, right: 8, bottom: 8, left: 8 } })
  const share = d3.rollup(rows.flatMap((d) => [[d.a, d.pairs], [d.b, d.pairs]]), (v) => d3.sum(v, (d) => d[1]), (d) => d[0])
  const names = d3.sort(share.keys(), (d) => d === REST, (d) => -share.get(d))
  const matrix = names.map((a) => names.map((b) => d3.sum(rows, (d) => (d.a === a && d.b === b ? d.pairs : 0) + (d.a === b && d.b === a ? d.pairs : 0))))
  const R = Math.min(f.w / 2 - (f.w < 500 ? 74 : 100), f.h / 2 - 22), chords = d3.chord().padAngle(0.05).sortSubgroups(d3.descending)(matrix)
  const g = f.g.append('g').attr('transform', `translate(${f.w / 2},${f.h / 2})`)
  const color = (...i) => (i.some((q) => names[q] === HIGHLIGHT) ? C.s1 : C.muted)
  const count = (n) => `${n} ${n === 1 ? 'pair' : 'pairs'}`

  const ribbons = g.append('g').selectAll('path').data(d3.sort(chords, (c) => color(c.source.index, c.target.index) === C.s1)).join('path')
    .attr('d', d3.ribbon().radius(R - 2)).attr('fill', (c) => color(c.source.index, c.target.index)).attr('fill-opacity', (c) => (color(c.source.index, c.target.index) === C.s1 ? 0.72 : 0.4))
    .attr('stroke', C.surface).attr('stroke-width', 1)
  tip(ribbons, (c) => {
    const [a, b] = [names[c.source.index], names[c.target.index]]
    return { title: a === b ? `Both from ${a}` : `${a} and ${b}`, rows: [['Partnerships', count(c.source.index === c.target.index ? c.source.value / 2 : c.source.value)]] }
  })
  const arcs = g.append('g').selectAll('path').data(chords.groups).join('path')
    .attr('d', d3.arc().innerRadius(R).outerRadius(R + 12).cornerRadius(2)).attr('fill', (d) => (names[d.index] === HIGHLIGHT ? C.s1 : C.axis))
  const mine = (d) => d3.sum(rows, (r) => (r.a === names[d.index] || r.b === names[d.index] ? r.pairs : 0))
  tip(arcs, (d) => ({ title: names[d.index], rows: [['Part of', count(mine(d))]] }))

  const middle = (d) => (d.startAngle + d.endAngle) / 2, spot = (d) => [Math.sin(middle(d)) * (R + 19), -Math.cos(middle(d)) * (R + 19)]
  g.append('g').selectAll('text').data(chords.groups).join('text').attr('class', (d) => (names[d.index] === HIGHLIGHT ? 'strong' : null))
    .attr('x', (d) => spot(d)[0]).attr('y', (d) => spot(d)[1] + 4).attr('text-anchor', (d) => (Math.abs(spot(d)[0]) < 22 ? 'middle' : spot(d)[0] > 0 ? 'start' : 'end')).text((d) => (names[d.index] === HIGHLIGHT && f.w >= 500 ? `${HIGHLIGHT}, ${count(mine(d))}` : names[d.index]))
}

export function takeaway(rows) {
  const total = d3.sum(rows, (d) => d.pairs), mine = rows.filter((d) => d.a === HIGHLIGHT || d.b === HIGHLIGHT)
  const own = d3.sum(mine, (d) => (d.a === d.b ? d.pairs : 0)), other = d3.greatest(mine.filter((d) => d.a !== d.b && d.b !== REST), (d) => d.pairs)
  return `${HIGHLIGHT} teams were part of ${d3.sum(mine, (d) => d.pairs)} of the ${total} partnerships, and ${own} of those joined two ${HIGHLIGHT} teams. Their most common partner from elsewhere was ${other.a === HIGHLIGHT ? other.b : other.a}, with ${other.pairs}.`
}
