import { d3, frame, xAxis, yAxis, legend, bar, tip, cat, roomFor, fmt } from '../../../lib/vault.js'
import { top } from '../../../lib/data.js'

export const meta = {
  id: '2019-01',
  title: 'Where do the best robots get their points?',
  question: 'What does each top robot actually contribute: panels, cargo, climbing or the opening bonus?',
  form: 'Stacked bars by component',
  family: 'comparison',
  data: 'teams.csv',
  scope: 'Israel district championship 2019, the 15 strongest robots',
  shape: '[{ team, name, total, parts: { Cargo: 9.1, ... } }] one row per robot, best first',
  read: 'Bar length is the robot’s total per match. The blocks inside show what that total is made of, always in the same order.',
  adapt: 'List next season’s scoring actions in PARTS as [name, points per robot]. Keep it to six or fewer.',
}

const EVENT = '2019iscmp'
const sum = (t, keys) => keys.reduce((s, k) => s + Math.max(0, t[k + '_epa'] ?? 0), 0)
const PARTS = {
  'Cargo': (t) => 3 * sum(t, ['ship_cargo', 'rocket_cargo_low', 'rocket_cargo_mid', 'rocket_cargo_high']),
  'Hatch panels': (t) => 2 * sum(t, ['ship_hatch', 'rocket_hatch_low', 'rocket_hatch_mid', 'rocket_hatch_high']),
  'HAB climb': (t) => sum(t, ['hab_climb_points']),
  'Sandstorm bonus': (t) => sum(t, ['sandstorm_points']),
}

export function prepare({ teams }) {
  const rows = teams.filter((t) => t.event === EVENT).map((t) => {
    const parts = Object.fromEntries(Object.entries(PARTS).map(([name, points]) => [name, points(t)]))
    return { team: t.team, name: t.name, total: d3.sum(Object.values(parts)), parts }
  })
  return top(rows, 15, 'total')
}

export function draw(el, rows) {
  const names = Object.keys(rows[0].parts), color = cat(names)
  const f = frame(el, { height: 30 + rows.length * 25 + 44, margin: { top: 4, left: roomFor(rows.map((d) => d.team)), right: 40 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.total)], [0, f.w]).nice()
  const y = d3.scaleBand(rows.map((d) => d.team), [0, f.h]).padding(0.28)

  legend(f, names.map((n) => ({ label: n, color: color(n) })))
  xAxis(f, x, { label: 'Points per match', grid: true })
  yAxis(f, y)

  const blocks = rows.flatMap((d) => {
    let at = 0
    return names.map((name) => { const value = d.parts[name], b = { ...d, part: name, value, from: at }; at += value; return b })
  }).filter((b) => x(b.value) > 2)
  const last = new Map(blocks.map((b) => [b.team, b]))   // only the outer end of each bar is rounded
  const marks = f.g.append('g').selectAll('path').data(blocks).join('path')
    .attr('d', (b) => bar(x(b.from), y(b.team), x(b.value) - 2, y.bandwidth(), 'right', last.get(b.team) === b ? 3 : 0))
    .attr('fill', (b) => color(b.part))
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong')
    .attr('x', (d) => x(d.total) + 5).attr('y', (d) => y(d.team) + y.bandwidth() / 2 + 4).text((d) => fmt.one(d.total))
  tip(marks, (b) => ({ title: `${b.team} ${b.name}`, rows: names.map((n) => [n, fmt.one(b.parts[n]), color(n)]).concat([['Total', fmt.one(b.total)]]) }))
}

export function takeaway(rows) {
  const lead = rows[0], [part, value] = d3.greatest(Object.entries(lead.parts), (p) => p[1])
  const cargo = d3.mean(rows, (d) => d.parts.Cargo / d.total)
  return `${lead.team} leads with ${fmt.one(lead.total)} points a match, ${fmt.one(value)} of them from ${part.toLowerCase()}. Across these ${rows.length} robots, cargo is ${fmt.pct(cargo)} of the total.`
}
