import { d3, frame, xAxis, yAxis, legend, labelPoints, nearest, C, fmt } from '../../../lib/vault.js'
import { groupBy, robotRows } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2025-38',
  title: 'Who won with a hard schedule?',
  question: 'Whose opponents were stronger than their partners, and who won most matches anyway?',
  form: 'Strength of schedule plot',
  family: 'prediction',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Israel district championship 2025, 45 robots with ten qualification matches each',
  shape: '[{ team, name, wins, matches, rank, partners, opponents, edge }] one row per robot, hardest schedule first; edge is opponents minus partners',
  read: 'Each dot is a robot. Further right means stronger partners, further up means stronger opponents, so the top left has the hardest schedules and the bottom right the easiest. On the dashed line both are equal. A schedule counts as hard when the opponents were at least 2 points stronger than the partners. Strength is EPA at the end of the event: how many points a robot adds per match. The computer deals the matches at random, and ten matches are too few to be fair to everybody.',
  adapt: 'Use any rating per robot instead of epa. Before an event starts, use ratings from earlier events to see what your schedule looks like.',
}

const EVENT = '2025iscmp', HARD = 2      // hard: opponents at least this many points stronger than partners

export function prepare({ matches, teams }) {
  const here = new Map(teams.filter((t) => t.event === EVENT).map((t) => [t.team, t])), quals = matches.filter((m) => m.event === EVENT && m.level === 'qm')
  const robots = groupBy(robotRows(quals), 'match'), average = (list) => mean(list.map((r) => here.get(r.team).epa))
  return [...groupBy([...robots.values()].flat(), 'team')].map(([team, g]) => {
    const { name, rank } = here.get(team), others = g.flatMap((r) => robots.get(r.match).filter((q) => q.team !== team).map((q) => ({ ...q, partner: q.alliance === r.alliance })))
    const partners = average(others.filter((q) => q.partner)), opponents = average(others.filter((q) => !q.partner))
    return { team, name, wins: g.filter((r) => r.result === 'W').length, matches: g.length, rank, partners, opponents, edge: opponents - partners }
  }).sort((a, b) => b.edge - a.edge)
}

const strong = (d) => d.edge >= HARD && d.wins > d.matches / 2

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 560, f = frame(el, { height: wide ? 480 : 380, margin: { top: 26, right: 16 } })
  const wider = ([a, b]) => [Math.floor(a - 0.5), Math.ceil(b + 0.5)], x = d3.scaleLinear(wider(d3.extent(rows, (d) => d.partners)), [0, f.w]), y = d3.scaleLinear(wider(d3.extent(rows, (d) => d.opponents)), [f.h, 0])
  const from = Math.max(x.domain()[0], y.domain()[0]), to = Math.min(x.domain()[1], y.domain()[1]), r = wide ? 6 : 4.5, px = (d) => x(d.partners), py = (d) => y(d.opponents)

  legend(f, [{ label: 'Hard schedule and more wins than losses', color: C.s1, shape: 'dot' }, { label: 'Other robots', color: C.muted, shape: 'dot' }])
  xAxis(f, x, { label: 'Average strength of partners (EPA)' })
  yAxis(f, y, { label: 'Average strength of opponents (EPA)' })
  f.g.append('line').attr('class', 'ref').attr('x1', x(from)).attr('y1', y(from)).attr('x2', x(to)).attr('y2', y(to))
  const corner = f.g.append('g').selectAll('text').data([['Harder', 8, 14, 'start'], ['Easier', f.w - 4, f.h - 10, 'end']]).join('text')
  corner.attr('class', 'soft').attr('x', (d) => d[1]).attr('y', (d) => d[2]).attr('text-anchor', (d) => d[3]).style('font-size', '15px').text((d) => d[0])
  const angle = (Math.atan2(y(to) - y(from), x(to) - x(from)) * 180) / Math.PI
  f.g.append('text').attr('class', 'soft halo').attr('transform', `translate(${x(to)},${y(to)}) rotate(${angle})`).attr('x', -8).attr('y', -7)
    .attr('text-anchor', 'end').text('partners = opponents')

  f.g.append('g').selectAll('circle').data(d3.sort(rows, strong)).join('circle').attr('cx', px).attr('cy', py).attr('r', (d) => (strong(d) ? r + 1 : r))
    .attr('fill', (d) => (strong(d) ? C.s1 : C.muted)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  const edges = rows.map((d) => ({ ...d, opponents: y.invert(py(d) - r) }))    // labels keep clear of the top of every dot too
  labelPoints(f, rows.filter(strong), { x: px, y: py, r: r + 1, avoid: [...rows, ...edges], cls: 'strong', text: (d) => (wide ? `${d.team}, won ${d.wins} of ${d.matches}` : d.team), size: 12 })
  nearest(f, rows, { x: px, y: py, r }, (d) => ({ title: `${d.team} ${d.name}`, rows: [['Partners, average EPA', fmt.one(d.partners)], ['Opponents, average EPA', fmt.one(d.opponents)], ['Wins', `${d.wins} of ${d.matches}`]] }))
}

export function takeaway(rows) {
  const heroes = d3.sort(rows.filter(strong), (d) => -d.wins, (d) => -d.edge), hard = rows.filter((d) => d.edge >= HARD).length, [best] = heroes
  if (!best) return `${hard} robots had a hard schedule, and none of them won more than half of their matches.`
  return `${best.team} won ${best.wins} of ${best.matches} matches although its opponents were ${fmt.one(best.edge)} points stronger than its partners. Of ${hard} robots whose opponents were at least ${HARD} points stronger, only ${heroes.length} won more than half of their matches.`
}
