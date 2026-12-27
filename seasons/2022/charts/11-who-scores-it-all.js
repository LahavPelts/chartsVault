import { d3, frame, xAxis, yAxis, legend, crosshair, cat, C, fmt } from '../../../lib/vault.js'
import { summarise, sortBy } from '../../../lib/data.js'
import { mean, sum, gini } from '../../../lib/stats.js'

export const meta = {
  id: '2022-11',
  title: 'Do a few robots score most of the balls?',
  question: 'Is scoring shared by everyone, or does each event depend on a small group of robots?',
  form: 'Lorenz curve',
  family: 'distribution',
  data: 'scouting_wildstang.csv',
  scope: 'Midwest Regional (47 robots) and Newton division (76 robots) 2022, all balls scored in auto and teleop',
  shape: '[{ event, gini, top, robots: [{ robots, balls }] }] one row per event; robots and balls are running shares from 0 to 1',
  read: 'Line up all robots from the lowest scorer to the highest and walk to the right, adding up their balls. If all robots scored the same, you would walk along the dashed line. '
    + 'The deeper a curve hangs below it, the more the event depends on a few robots. The Gini number measures this: 0 means all robots are equal, 1 means one robot scores everything. The shaded area is the best 20% of robots, with their share of the balls. Scouts counted the balls.',
  adapt: 'Use it for any total that robots share: climbs, cycles, points. Change EVENTS and balls.',
}

const EVENTS = { '2022ilch': 'Midwest Regional', '2022new': 'Newton division' }
const TOP = 0.2
const balls = (r) => r.auto_high_made + r.auto_low_made + r.teleop_high_made + r.teleop_low_made

export function prepare({ scouting_wildstang }) {
  return Object.entries(EVENTS).map(([code, event]) => {
    const robots = sortBy(summarise(scouting_wildstang.filter((r) => r.event === code), 'team', { value: (g) => mean(g.map(balls)) }), 'value').map((d) => d.value)
    const running = [0, ...d3.cumsum(robots)].map((v, i) => ({ robots: i / robots.length, balls: v / sum(robots) }))
    return { event, gini: gini(robots), top: 1 - shareAt(running, 1 - TOP), robots: running }
  })
}

/** Height of the curve at any share of robots, on the straight line between two robots. */
function shareAt(curve, p) {
  const i = Math.min(curve.length - 2, Math.floor(p * (curve.length - 1))), t = p * (curve.length - 1) - i
  return curve[i].balls + t * (curve[i + 1].balls - curve[i].balls)
}

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 520
  const f = frame(el, { height: small ? 380 : 470, margin: { top: 26, left: 46, right: 20 } }), color = cat(rows.map((d) => d.event))
  const x = d3.scaleLinear([0, 1], [0, f.w]), y = d3.scaleLinear([0, 1], [f.h, 0]), cut = 1 - TOP

  legend(f, rows.map((d) => ({ label: `${d.event}, Gini ${fmt.two(d.gini)}`, color: color(d.event), shape: 'line' })))
  xAxis(f, x, { label: 'Share of robots, lowest scorers first', format: fmt.pct, values: d3.range(0, 1.01, 0.2) })
  yAxis(f, y, { label: 'Share of all balls scored', format: fmt.pct, values: d3.range(0, 1.01, 0.2) })
  f.g.append('rect').attr('x', x(cut)).attr('width', f.w - x(cut)).attr('height', f.h).attr('fill', C.faint).lower()
  f.g.append('text').attr('class', 'soft').attr('x', (x(cut) + f.w) / 2).attr('y', f.h - 72).attr('text-anchor', 'middle').text(small ? `Best ${fmt.pct(TOP)}` : `Best ${fmt.pct(TOP)} score`)
  f.g.append('line').attr('class', 'ref').attr('x1', 0).attr('y1', f.h).attr('x2', f.w).attr('y2', 0)
  f.g.append('text').attr('class', 'soft halo').attr('x', x(0.4) - 8).attr('y', y(0.4) - 8).attr('text-anchor', 'end').text('All robots equal')

  const line = d3.line((p) => x(p.robots), (p) => y(p.balls))
  f.g.append('g').attr('fill', 'none').selectAll('path').data(rows).join('path').attr('d', (d) => line(d.robots)).attr('stroke', (d) => color(d.event)).attr('stroke-width', 3)
  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', x(cut)).attr('cy', (d) => y(1 - d.top)).attr('r', 5.5).attr('fill', (d) => color(d.event)).attr('stroke', C.surface).attr('stroke-width', 2)
  const note = f.g.append('g').attr('transform', `translate(${(x(cut) + f.w) / 2},${f.h - 46})`)
  note.append('g').selectAll('circle').data(rows).join('circle').attr('cx', -22).attr('cy', (d, i) => i * 22 - 4).attr('r', 5).attr('fill', (d) => color(d.event))
  note.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong').attr('x', -10).attr('y', (d, i) => i * 22 + 1).style('font-size', '15px').text((d) => fmt.pct(d.top))
  crosshair(f, { xs: d3.range(0, 1.001, 0.05), x, dots: (p) => rows.map((d) => ({ y: y(shareAt(d.robots, p)), color: color(d.event) })) },
    (p) => ({ title: `Lowest ${fmt.pct(p)} of robots`, rows: rows.map((d) => [d.event, `${fmt.pct(shareAt(d.robots, p))} of balls`, color(d.event)]) }))
}

export function takeaway(rows) {
  const [most, least] = d3.sort(rows, (d) => -d.gini), half = (d) => fmt.pct(shareAt(d.robots, 0.5))
  return `At the ${most.event} the best ${fmt.pct(TOP)} of robots score ${fmt.pct(most.top)} of all balls, in the ${least.event} only ${fmt.pct(least.top)}. The lower half of the robots brings ${half(most)} and ${half(least)}.`
}
