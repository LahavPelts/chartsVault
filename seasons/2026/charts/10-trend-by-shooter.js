import { d3, frame, xAxis, yAxis, legend, labelPoints, nearest, cat, C, fmt } from '../../../lib/vault.js'
import { summarise } from '../../../lib/data.js'
import { linearFit, mean } from '../../../lib/stats.js'

export const meta = {
  id: '2026-10',
  title: 'Does a big hopper help every shooter?',
  question: 'Does more room for fuel mean more points, and is that the same for every kind of shooter?',
  form: 'Trend lines by group',
  family: 'relationship',
  data: ['pit_3128.csv', 'scouting_3128.csv'],
  scope: 'Curie division 2026, 69 robots with a known shooter, about 10 qualification matches each',
  shape: '[{ team, group, capacity, fuel }] one row per robot',
  read: 'Each dot is a robot. The hopper is the box that holds the fuel; its size is what the team told the scouts. Each line is the best straight line through the dots of one colour: a steep line means a bigger hopper goes with more fuel. A turret turns on its own while the robot drives. Several barrels means two to four fixed shooters side by side. The line is only drawn as far as the dots go. The dots lie far from the lines, so the gap between the two steep lines could still be luck. A line does not prove a cause: strong teams may build big hoppers and also drive better.',
  adapt: 'Put any two numbers on the axes and any grouping with two or three kinds in GROUPS. Fewer than 10 robots in a group is too few to trust.',
}

const GROUPS = { turret: 'Turret', double_turret: 'Turret', double: 'Several barrels', triple: 'Several barrels', quad: 'Several barrels', single: 'One barrel' }
const NAMES = [...new Set(Object.values(GROUPS))], FEW = 10

export function prepare({ pit_3128, scouting_3128 }) {
  const perMatch = summarise(scouting_3128, ['team', 'match'], { fuel: (g) => mean(g.map((r) => r.tele_fuel_scored_est)) })   // two scouts count once
  const fuel = new Map(summarise(perMatch, 'team', { fuel: (g) => mean(g.map((r) => r.fuel)) }).map((r) => [r.team, r.fuel]))
  return pit_3128.filter((p) => GROUPS[p.shooter] && p.hopper_capacity && Number.isFinite(fuel.get(p.team)))
    .map((p) => ({ team: p.team, group: GROUPS[p.shooter], capacity: p.hopper_capacity, fuel: fuel.get(p.team) }))
}

const fits = (rows) => NAMES.map((name) => {
  const g = rows.filter((d) => d.group === name)
  return { name, n: g.length, range: d3.extent(g, (d) => d.capacity), ...linearFit(g.map((d) => d.capacity), g.map((d) => d.fuel)) }
}).filter((g) => g.n > 2)

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 28, right: 20 } }), color = cat(NAMES), lines = fits(rows), r = f.w < 500 ? 4.5 : 5.5
  const x = d3.scaleLinear(d3.extent(rows, (d) => d.capacity), [r + 4, f.w - r - 4]).nice(), y = d3.scaleLinear([0, d3.max(rows, (d) => d.fuel)], [f.h, 0]).nice()
  const px = (d) => x(d.capacity), py = (d) => y(d.fuel)

  legend(f, lines.map((g) => ({ label: `${g.name} (${g.n} robots)`, color: color(g.name), shape: 'dot' })))
  xAxis(f, x, { label: 'Hopper size (fuel it can hold)' })
  yAxis(f, y, { label: 'Teleop fuel scored per match' })
  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', px).attr('cy', py).attr('r', r).attr('fill', (d) => color(d.group)).attr('fill-opacity', 0.55).attr('stroke', C.surface).attr('stroke-width', 1)
  f.g.append('g').attr('stroke-linecap', 'round').selectAll('line').data(lines).join('line').attr('stroke', (g) => color(g.name)).attr('stroke-width', 3)
    .attr('x1', (g) => x(g.range[0])).attr('x2', (g) => x(g.range[1])).attr('y1', (g) => y(g.predict(g.range[0]))).attr('y2', (g) => y(g.predict(g.range[1])))
  labelPoints(f, d3.sort(rows, (d) => -d.fuel), { x: px, y: py, r, text: (d) => d.team, max: 4 })
  nearest(f, rows, { x: px, y: py, r }, (d) => ({ title: String(d.team), rows: [['Shooter', d.group, color(d.group)], ['Hopper size', d.capacity], ['Teleop fuel per match', fmt.int(d.fuel)]] }))
}

export function takeaway(rows) {
  const lines = d3.sort(fits(rows), (g) => -g.slope), text = (g) => `${g.name.toLowerCase()} ${fmt.signed(10 * g.slope, 0)}`
  return `Room for 10 more fuel in the hopper goes with extra fuel scored each match: ${lines.filter((g) => g.n >= FEW).map(text).join(', ')}.` +
    lines.filter((g) => g.n < FEW).map((g) => ` We also see ${text(g)}, but ${g.n} robots are too few to be sure.`).join('')
}
