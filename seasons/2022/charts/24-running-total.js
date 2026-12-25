import { d3, frame, xAxis, yAxis, crosshair, endLabels, cat, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { mean, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2022-24',
  title: 'When do top robots pull away?',
  question: 'Are the best robots better in every cycle, or do they simply do more cycles?',
  form: 'Cumulative match curve',
  family: 'time',
  data: ['cycles_wildstang.csv', 'scouting_wildstang.csv'],
  scope: 'Newton division 2022, the 5 best teleop scorers and the average of all 76 robots, 127 qualification matches',
  shape: '[{ team, cycles, curve: [0, 3.4, 6.6, ...] }] one row per robot plus one for the average; curve is points after each cycle',
  read: 'Follow a line from left to right to see the average cargo points a robot has after its 1st, 2nd, 3rd teleop cycle. A steep line means good cycles. '
    + 'The dot marks how many cycles the robot does in a normal match. After it the line goes flat, because in most matches there is no next cycle. Counted by scouts.',
  adapt: 'Works for any action that repeats in a match. Change VALUE to what one cycle is worth next season.',
}

const EVENT = '2022new', SHOW = 5
const VALUE = (r) => 2 * r.high_made + r.low_made

export function prepare({ cycles_wildstang, scouting_wildstang }) {
  const cycles = groupBy(cycles_wildstang.filter((r) => r.event === EVENT && r.phase === 'teleop'), (r) => `${r.team} ${r.match}`)
  const played = scouting_wildstang.filter((r) => r.event === EVENT).map((r) => ({ team: r.team, cycles: cycles.get(`${r.team} ${r.match}`) ?? [] }))
  const most = d3.max(played, (p) => p.cycles.length)
  const curve = (g) => d3.range(most + 1).map((n) => mean(g.map((p) => sum(p.cycles.filter((c) => c.cycle <= n).map(VALUE)))))
  const row = (team, g) => ({ team, cycles: mean(g.map((p) => p.cycles.length)), curve: curve(g) })
  const robots = [...groupBy(played, 'team')].map(([team, g]) => row(team, g)).sort((a, b) => b.curve.at(-1) - a.curve.at(-1))
  return [...robots.slice(0, SHOW), row('Average', played)]
}

/** Points at a cycle count that may lie between two whole cycles. */
const pointsAt = (d, n) => { const i = Math.floor(n), next = d.curve[i + 1] ?? d.curve[i]; return d.curve[i] + (n - i) * (next - d.curve[i]) }

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 24, right: 72 } }), most = rows[0].curve.length - 1
  const x = d3.scaleLinear([0, most], [0, f.w]), y = d3.scaleLinear([0, 1.06 * d3.max(rows, (d) => d.curve.at(-1))], [f.h, 0])
  const names = cat(rows.slice(0, -1).map((d) => d.team)), color = (d) => (d === rows.at(-1) ? C.ink2 : names(d.team))

  xAxis(f, x, { label: 'Teleop cycles done', values: d3.range(0, most + 1, f.w < 500 ? 3 : 2), format: fmt.int })
  yAxis(f, y, { label: 'Cargo points so far, average per match' })
  f.g.append('g').attr('fill', 'none').attr('stroke-linejoin', 'round').selectAll('path').data([...rows].reverse()).join('path')
    .attr('d', (d) => d3.line((v, i) => x(i), (v) => y(v))(d.curve)).attr('stroke', color).attr('stroke-width', (d) => (d === rows.at(-1) || d === rows[0] ? 3 : 2))
  f.g.append('g').selectAll('circle').data([...rows].reverse()).join('circle')
    .attr('cx', (d) => x(d.cycles)).attr('cy', (d) => y(pointsAt(d, d.cycles))).attr('r', 5.5).attr('fill', color).attr('stroke', C.surface).attr('stroke-width', 2)
  endLabels(f, rows, { y: (d) => y(d.curve.at(-1)), color, text: (d) => d.team }).select('text').attr('class', 'strong')
  crosshair(f, { xs: d3.range(most + 1), x, dots: (n) => rows.map((d) => ({ y: y(d.curve[n]), color: color(d) })) },
    (n) => ({ title: `After ${n} ${n === 1 ? 'cycle' : 'cycles'}`, rows: rows.map((d) => [String(d.team), fmt.one(d.curve[n]), color(d)]) }))
}

export function takeaway(rows) {
  const best = rows[0], all = rows.at(-1), n = Math.round(all.cycles), ahead = (i) => +(best.curve.at(i) - all.curve.at(i)).toFixed(1), early = ahead(n), late = ahead(-1)
  return `${best.team} ends ${fmt.one(late)} points ahead of the average robot. Of these, ${fmt.one(early)} come from the first ${n} cycles. The other ${fmt.one(late - early)} come later, because it does ${fmt.one(best.cycles)} cycles in a match and the average robot ${fmt.one(all.cycles)}.`
}
