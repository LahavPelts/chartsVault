import { d3, frame, xAxis, yAxis, legend, bar, tip, cat, fmt } from '../../../lib/vault.js'
import { dropMissing, summarise, top } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2016-03',
  title: 'High goal or low goal?',
  question: 'Do the best boulder scorers mix both goals, or choose one?',
  form: 'Grouped bars',
  family: 'comparison',
  data: 'scouting_citrus1678.csv',
  scope: 'Hopper division 2016, the 12 robots that scored the most boulders in qualification',
  shape: '[{ team, high, low, total, matches }] one row per robot, most boulders first',
  read: 'Two bars per robot: boulders scored per match in the high goal and in the low goal. The robot with the most boulders in total is on the left. In driver control a high goal is worth 5 points and a low goal 2. People counted these by watching, and they miss a few, so real numbers are a little higher.',
  adapt: 'Fits any two or three things to compare side by side, like two scoring levels. With more than three, use stacked bars.',
}

const EVENT = '2016hop'
const HOW_MANY = 12
const KINDS = { high: 'High goal', low: 'Low goal' }

export function prepare({ scouting_citrus1678 }) {
  const seen = dropMissing(scouting_citrus1678.filter((r) => r.event === EVENT), ['tele_high_made'])
  const rows = summarise(seen, 'team', {
    high: (g) => mean(g.map((r) => r.auto_high_made + r.tele_high_made)),
    low: (g) => mean(g.map((r) => r.auto_low_made + r.tele_low_made)),
    matches: (g) => g.length,
  }).map((d) => ({ ...d, total: d.high + d.low }))
  return top(rows, HOW_MANY, 'total')
}

export function draw(el, rows) {
  const f = frame(el, { height: 360, margin: { top: 22, left: 30, right: 4 } })
  const wide = f.w > 500, kinds = Object.keys(KINDS), color = cat(kinds)
  const x0 = d3.scaleBand(rows.map((d) => d.team), [0, f.w]).paddingInner(0.26).paddingOuter(0.13)
  const x1 = d3.scaleBand(kinds, [0, x0.bandwidth()]).paddingInner(0.08)
  const y = d3.scaleLinear([0, d3.max(rows, (d) => Math.max(d.high, d.low))], [f.h, 0]).nice()

  legend(f, kinds.map((k) => ({ label: KINDS[k], color: color(k) })))
  xAxis(f, x0, { label: 'Team' }).selectAll('.tick text').style('font-size', wide ? null : '10px')
  yAxis(f, y, { label: 'Boulders per match' })
  const bars = rows.flatMap((d) => kinds.map((kind) => ({ ...d, kind, value: d[kind] })))
  const main = (d) => d.value === Math.max(d.high, d.low)
  const at = (d) => x0(d.team) + x1(d.kind)
  const marks = f.g.append('g').selectAll('path').data(bars).join('path')
    .attr('d', (d) => bar(at(d), y(d.value), x1.bandwidth(), f.h - y(d.value), 'up')).attr('fill', (d) => color(d.kind))
  f.g.append('g').selectAll('text').data(wide ? bars : bars.filter(main)).join('text').attr('text-anchor', 'middle').attr('class', (d) => (main(d) ? 'strong' : 'soft'))
    .attr('x', (d) => at(d) + x1.bandwidth() / 2).attr('y', (d) => y(d.value) - 5).style('font-size', '10px').text((d) => (d.value ? fmt.one(d.value) : '0'))
  tip(marks, (d) => ({ title: `Team ${d.team}`, rows: [...kinds.map((k) => [KINDS[k], fmt.one(d[k]), color(k)]), ['Matches', d.matches]] }))
}

export function takeaway(rows) {
  const loyal = rows.filter((d) => Math.max(d.high, d.low) >= 0.9 * d.total), low = d3.greatest(rows, (d) => d.low)
  return `${loyal.length} of these ${rows.length} robots score at least 90% of their boulders in just one goal. ${rows[0].team} makes ${fmt.one(rows[0].high)} high goals a match; the best low goal robot, ${low.team}, makes ${fmt.one(low.low)}. Being very good at one goal is the usual way to the top.`
}
