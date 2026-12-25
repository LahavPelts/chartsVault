import { d3, frame, legend, choose, memory, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'

export const meta = {
  id: '2020-34',
  title: 'Who did we play with, and who against?',
  question: 'Which teams did one captain meet in qualification, on which side, and how did those matches end?',
  form: 'Ego network',
  family: 'flow',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Israel district event 2, 2020: 59 qualification matches, the eight alliance captains to choose from',
  shape: '[{ team, name, other, otherName, side, epa, results }] one row per captain and team it met; results like ["W", "L"]',
  read: 'The chosen team stands in the middle. Its partners are on the left and its opponents on the right, the strongest at the top. A bigger dot is a stronger robot by EPA, the points a robot adds per match, at the end of the event. Every line is one match: solid if the team in the middle won it, dashed if not. Two lines mean two matches.',
  adapt: 'Change EVENT and START to your own team. Any table with two teams and a result per meeting works.',
}

const EVENT = '2020isde2', START = 3339

export function prepare({ matches, teams }) {
  const info = new Map(teams.filter((t) => t.event === EVENT).map((t) => [t.team, t])),
    both = groupBy(matches.filter((r) => r.event === EVENT && r.level === 'qm'), 'match')
  const captains = d3.sort([...info.values()].filter((t) => t.captain === 1), (t) => t.team !== START, (t) => t.rank)
  if (!captains.some((t) => t.team === START)) captains.unshift(info.get(START))
  return captains.flatMap(({ team, name }) => {
    const met = [...both.values()].flatMap((pair) => {
      const own = pair.find((r) => [r.team1, r.team2, r.team3].includes(team))
      return own ? pair.flatMap((r) => [r.team1, r.team2, r.team3].filter((t) => t !== team)
        .map((other) => ({ other, side: r === own ? 'with' : 'against', result: own.result }))) : []
    })
    return [...groupBy(met, (m) => `${m.side} ${m.other}`).values()]
      .map((g) => ({ team, name, other: g[0].other, otherName: info.get(g[0].other).name, side: g[0].side, epa: info.get(g[0].other).epa,
        results: g.map((m) => m.result) }))
  })
}

export function draw(el, rows, ctx) {
  const state = memory(el, { team: rows[0].team }), mine = rows.filter((d) => d.team === state.team), small = (el.clientWidth || 720) < 500
  const f = frame(el, { height: 520, margin: { top: 44, bottom: 26, left: small ? 46 : 60, right: small ? 46 : 60 } })
  choose(f, { label: 'Team', options: [...new Set(rows.map((d) => d.team))], value: state.team }, (v) => { state.team = v; draw(el, rows, ctx) })
  legend(f, [{ label: 'Match won', color: C.s1, shape: 'line' }, { label: 'Match lost', color: C.s2, shape: 'dash' }])

  const cx = f.w / 2, cy = f.h / 2, size = d3.scaleSqrt([0, d3.max(rows, (d) => d.epa)], [0, small ? 11 : 16])
  const nodes = ['with', 'against'].flatMap((side) => {
    const list = d3.sort(mine.filter((d) => d.side === side), (d) => -d.epa), way = side === 'with' ? -1 : 1
    // equal steps in height would crowd the top and bottom of an oval, so walk along its edge instead
    const edge = d3.range(0, 1.0001, 0.005).map((t) => { const a = 0.3 + t * (Math.PI - 0.5); return [cx + way * Math.sin(a) * cx, cy - Math.cos(a) * cy] })
    const long = d3.cumsum(edge, (p, i) => (i ? Math.hypot(p[0] - edge[i - 1][0], p[1] - edge[i - 1][1]) : 0))
    return list.map((d, i) => { const [px, py] = edge[d3.bisectCenter([...long], (long.at(-1) * i) / (list.length - 1))]; return { ...d, way, px, py } })
  })
  const lines = nodes.flatMap((d) => d.results.map((result, i) => ({ ...d, result, bend: (i - (d.results.length - 1) / 2) * 26 })))
  const path = (d) => {
    const mx = (cx + d.px) / 2, my = (cy + d.py) / 2, l = Math.hypot(d.px - cx, d.py - cy)
    return `M${cx},${cy}Q${mx - (d.bend * (d.py - cy)) / l},${my + (d.bend * (d.px - cx)) / l} ${d.px},${d.py}`
  }
  f.g.append('g').attr('fill', 'none').attr('stroke-width', 1.5).selectAll('path').data(lines).join('path').attr('d', path)
    .attr('stroke', (d) => (d.result === 'W' ? C.s1 : C.s2)).attr('stroke-dasharray', (d) => (d.result === 'W' ? null : '6 4'))

  const mark = f.g.append('g').selectAll('g').data(nodes).join('g').attr('transform', (d) => `translate(${d.px},${d.py})`)
  mark.append('circle').attr('r', (d) => Math.max(4, size(d.epa))).attr('fill', C.muted).attr('stroke', C.surface).attr('stroke-width', 2)
  // names point away from the middle, so they stay clear of the lines and of each other
  const out = (d) => { const l = Math.hypot(d.px - cx, d.py - cy), r = Math.max(4, size(d.epa)) + 5; return [(r * (d.px - cx)) / l, (r * (d.py - cy)) / l] }
  mark.append('text').attr('class', 'halo').attr('text-anchor', (d) => (d.way < 0 ? 'end' : 'start'))
    .attr('x', (d) => out(d)[0] - (d.way * 14 * Math.abs(d.py - cy)) / cy + d.way * 2).attr('y', (d) => out(d)[1] * 1.15 + 4).text((d) => d.other)
  const words = { W: 'won', L: 'lost', T: 'tied' }
  tip(mark, (d) => ({ title: `${d.other} ${d.otherName}`, rows: [[d.side === 'with' ? 'Partner in' : 'Opponent in', `${d.results.length} match${d.results.length > 1 ? 'es' : ''}`], ['Result', d.results.map((r) => words[r]).join(', ')], ['Points added per match (EPA)', fmt.one(d.epa)]] }))

  f.g.append('circle').attr('cx', cx).attr('cy', cy).attr('r', small ? 25 : 30).attr('fill', C.ink).attr('stroke', C.surface).attr('stroke-width', 3)
  f.g.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('x', cx).attr('y', cy + 5).style('font-size', small ? '14px' : '17px')
    .style('fill', C.surface).text(state.team)
  for (const [side, name, way] of [['with', 'Partners', -1], ['against', 'Opponents', 1]]) {
    const n = nodes.filter((d) => d.side === side)
    f.g.append('text').attr('class', 'strong').attr('x', way < 0 ? -f.margin.left + 2 : f.w + f.margin.right - 2).attr('y', -30)
      .attr('text-anchor', way < 0 ? 'start' : 'end').style('font-size', '14px').text(name)
    f.g.append('text').attr('class', 'soft').attr('x', way < 0 ? -f.margin.left + 2 : f.w + f.margin.right - 2).attr('y', -14)
      .attr('text-anchor', way < 0 ? 'start' : 'end').text(`average EPA ${fmt.one(average(n))}`)
  }
}
const average = (list) => d3.sum(list, (d) => d.epa * d.results.length) / d3.sum(list, (d) => d.results.length)   // two matches count twice

export function takeaway(rows) {
  const mine = rows.filter((d) => d.team === rows[0].team), [w, a] = ['with', 'against'].map((side) => mine.filter((d) => d.side === side)), gap = average(w) - average(a)
  const both = w.filter((d) => a.some((o) => o.other === d.other)).length
  return `${mine[0].name} (${mine[0].team}) had ${w.length} different partners and ${a.length} opponents, and ${both} teams were both. Its partners added ${fmt.one(average(w))} points a match and its opponents ${fmt.one(average(a))}, so the schedule was ${Math.abs(gap) < 1 ? 'fair' : gap > 0 ? 'a little kind' : 'a little hard'} to it.`
}
