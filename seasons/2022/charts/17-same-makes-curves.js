import { d3, frame, xAxis, yAxis, legend, nearest, labelPoints, C, fmt } from '../../../lib/vault.js'
import { summarise } from '../../../lib/data.js'
import { sum } from '../../../lib/stats.js'

export const meta = {
  id: '2022-17',
  title: 'Shoot a lot or never miss?',
  question: 'Which robots make the same number of balls in different ways?',
  form: 'Volume-accuracy plot with equal-makes curves',
  family: 'relationship',
  data: 'scouting_wildstang.csv',
  scope: 'Midwest Regional 2022, robots with at least 4 shots per match, qualification matches',
  shape: '[{ team, shots, accuracy, made }] one row per robot, most balls made first',
  read: 'To the right a robot shoots more, higher up it misses less. All points on one curve make the same number of balls, so walking along a curve changes the style and not the score. Both hubs, auto and teleop, counted by scouts.',
  adapt: 'Works for any "tries times success" game: shots, cycles, climbs. Change the curves in MADE.',
}

const EVENT = '2022ilch'
const MIN_SHOTS = 4
const MADE = [2, 4, 8, 12, 16]
const SAME = 0.5   // robots this close in balls made count as equal
const TOP = 10     // only the best robots get a name

export function prepare({ scouting_wildstang }) {
  const total = (g, kind) => sum(g.flatMap((r) => ['auto_high', 'auto_low', 'teleop_high', 'teleop_low'].map((k) => r[`${k}_${kind}`]))) / g.length
  const rows = summarise(scouting_wildstang.filter((r) => r.event === EVENT), 'team', { made: (g) => total(g, 'made'), missed: (g) => total(g, 'missed') })
    .map(({ team, made, missed }) => ({ team, shots: made + missed, accuracy: made / (made + missed), made }))
  return d3.sort(rows.filter((r) => r.shots >= MIN_SHOTS), (d) => -d.made)
}

/** Two of the best robots that make the same number of balls with the biggest difference in shots. */
function samePair(rows) {
  const good = rows.slice(0, TOP), pairs = d3.cross(good, good).filter(([a, b]) => a.shots > b.shots && Math.abs(a.made - b.made) <= SAME)
  return d3.greatest(pairs, ([a, b]) => a.shots - b.shots)
}

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 24, right: 52 } }), pair = samePair(rows) ?? []
  const x = d3.scaleLinear([MIN_SHOTS - 0.5, d3.max(rows, (d) => d.shots) + 1], [0, f.w]), low = Math.floor(d3.min(rows, (d) => d.accuracy) * 10) / 10, y = d3.scaleLinear([low, 1], [f.h, 12])
  const px = (d) => x(d.shots), py = (d) => y(d.accuracy), r = f.w < 500 ? 4.5 : 6
  const curves = MADE.map((made) => ({ made, from: Math.max(x.domain()[0], made), to: Math.min(x.domain()[1], made / low) })).filter((c) => c.from < c.to)

  if (pair.length) legend(f, [{ label: 'Same number made, most different in shots', color: C.s2, shape: 'dot' }, { label: 'Other robots', color: C.s1, shape: 'dot' }])
  xAxis(f, x, { label: 'Shots per match' })
  yAxis(f, y, { label: 'Share of shots that go in', format: fmt.pct, grid: false })
  f.g.append('g').attr('fill', 'none').attr('stroke', C.axis).attr('stroke-width', 1.5).selectAll('path').data(curves).join('path')
    .attr('d', (c) => d3.line((s) => x(s), (s) => y(c.made / s))(d3.range(0, 61).map((i) => c.from + (i / 60) * (c.to - c.from))))
  f.g.append('g').selectAll('text').data(curves).join('text').attr('class', 'soft halo')
    .attr('x', (c) => x(c.to) + 6).attr('y', (c) => (c.to < x.domain()[1] ? f.h - 7 : y(c.made / c.to) + 4)).text((c) => `${c.made} made`)
  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', px).attr('cy', py).attr('r', r)
    .attr('fill', (d) => (pair.includes(d) ? C.s2 : C.s1)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  labelPoints(f, [...pair, ...rows.slice(0, f.w < 500 ? 4 : TOP).filter((d) => !pair.includes(d))], { x: px, y: py, r, text: (d) => d.team, cls: 'strong' })
  nearest(f, rows, { x: px, y: py, r }, (d) => ({ title: String(d.team), rows: [['Shots per match', fmt.one(d.shots)], ['Accuracy', fmt.pct(d.accuracy)], ['Balls made', fmt.one(d.made)]] }))
}

export function takeaway(rows) {
  const best = rows[0], pair = samePair(rows)
  const lead = `${best.team} makes the most, ${fmt.one(best.made)} balls a match.`
  if (!pair) return `${lead} No two of the best robots make the same number in a different way.`
  const [many, sure] = pair
  return `${many.team} and ${sure.team} both make about ${fmt.int((many.made + sure.made) / 2)} balls a match, but ${many.team} needs ${fmt.one(many.shots)} shots for it and ${sure.team} only ${fmt.one(sure.shots)}. ${lead}`
}
