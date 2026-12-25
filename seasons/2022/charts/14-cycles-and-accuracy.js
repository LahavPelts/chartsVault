import { d3, frame, xAxis, yAxis, legend, bar, labelPoints, nearest, C, fmt } from '../../../lib/vault.js'
import { summarise, sortBy } from '../../../lib/data.js'
import { mean, median, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2022-14',
  title: 'Shoot more or shoot better?',
  question: 'Do the best scorers win by making more trips, or by missing less?',
  form: 'Scatter with margin histograms',
  family: 'relationship',
  data: 'scouting_wildstang.csv',
  scope: 'Newton division 2022, 67 robots with at least 20 shots at the upper hub in teleop',
  shape: '[{ team, cycles, accuracy, points, shots, best }] one row per robot, best scorer first; team is empty below the middle',
  read: 'Each dot is a robot. To the right: more cycles, a cycle is one trip to collect and shoot balls. Up: more of its upper hub shots go in. '
    + 'The bars on top and on the right count the robots in each strip, so you can see what is normal. Orange robots scored the most teleop ball points. Scouts counted everything.',
  adapt: 'Works for any two numbers per robot. Set BEST to the number of robots to highlight and MIN_SHOTS so that one lucky shot does not count as 100%.',
}

const EVENT = '2022new', MIN_SHOTS = 20, BEST = 10
const shots = (g) => sum(g.map((r) => r.teleop_high_made + r.teleop_high_missed))

export function prepare({ scouting_wildstang }) {
  const robots = summarise(scouting_wildstang.filter((r) => r.event === EVENT), 'team', {
    cycles: (g) => mean(g.map((r) => r.teleop_cycles)), accuracy: (g) => sum(g.map((r) => r.teleop_high_made)) / shots(g),
    points: (g) => mean(g.map((r) => r.teleop_cargo_points)), shots,
  }).filter((d) => d.shots >= MIN_SHOTS)
  const middle = median(robots.map((d) => d.points))
  return sortBy(robots, 'points', 'desc').map((d, i) => ({ ...d, team: d.points >= middle ? d.team : null, best: i < BEST }))
}

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 520, side = small ? 44 : 84, gap = 8, r = small ? 4 : 5.5
  const f = frame(el, { height: small ? 440 : 520, margin: { top: side + gap + 22, left: 44, right: side + gap + 6 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.cycles) + 1], [0, f.w]).nice(), y = d3.scaleLinear([Math.floor(d3.min(rows, (d) => d.accuracy) * 10) / 10, 1], [f.h, 0])
  const px = (d) => x(d.cycles), py = (d) => y(d.accuracy), color = (d) => (d.best ? C.s2 : C.s1)

  legend(f, [{ label: `The ${BEST} best scorers`, color: C.s2, shape: 'dot' }, { label: 'Other robots', color: C.s1, shape: 'dot' }])
  xAxis(f, x, { label: 'Teleop cycles per match', grid: true })
  yAxis(f, y, { label: 'Accuracy', format: fmt.pct })

  const across = d3.bin().value((d) => d.cycles).domain(x.domain()).thresholds(d3.range(1, x.domain()[1]))(rows)
  const upward = d3.bin().value((d) => d.accuracy).domain(y.domain()).thresholds(d3.range(y.domain()[0] + 0.05, 0.999, 0.05))(rows)
  const size = d3.scaleLinear([0, d3.max([...across, ...upward], (b) => b.length)], [0, side - 14])   // same scale for both, so bars can be compared
  const strips = f.g.append('g').attr('fill', C.muted), count = f.g.append('g')
  strips.append('g').selectAll('path').data(across.filter((b) => b.length)).join('path').attr('d', (b) => bar(x(b.x0) + 1, -gap - size(b.length), x(b.x1) - x(b.x0) - 2, size(b.length), 'up', 2))
  strips.append('g').selectAll('path').data(upward.filter((b) => b.length)).join('path').attr('d', (b) => bar(f.w + gap, y(b.x1) + 1, size(b.length), y(b.x0) - y(b.x1) - 2, 'right', 2))
  count.append('g').selectAll('text').data(across.filter((b) => b.length)).join('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('x', (b) => x((b.x0 + b.x1) / 2)).attr('y', (b) => -gap - size(b.length) - 4).text((b) => b.length)
  count.append('g').selectAll('text').data(upward.filter((b) => b.length)).join('text').attr('class', 'soft').attr('x', (b) => f.w + gap + size(b.length) + 4).attr('y', (b) => y((b.x0 + b.x1) / 2) + 4).text((b) => b.length)

  f.g.append('g').selectAll('circle').data([...rows].reverse()).join('circle').attr('cx', px).attr('cy', py).attr('r', r).attr('fill', color).attr('stroke', C.surface).attr('stroke-width', 1.5)
  labelPoints(f, rows.filter((d) => d.best), { x: px, y: py, r, text: (d) => d.team, avoid: rows, cls: 'strong' })
  nearest(f, rows, { x: px, y: py, r }, (d) => ({ title: d.team ? `Team ${d.team}` : 'One robot', rows: [['Cycles per match', fmt.one(d.cycles)], ['Accuracy', fmt.pct(d.accuracy)], ['Shots seen', d.shots], ['Teleop ball points', fmt.one(d.points)]] }))
}

export function takeaway(rows) {
  const avg = (best, key) => mean(rows.filter((d) => d.best === best).map((d) => d[key])), n = rows.filter((d) => d.best).length
  const trips = avg(true, 'cycles') / avg(false, 'cycles'), aim = avg(true, 'accuracy') / avg(false, 'accuracy')
  return `The best scorers do both, but they stand out more by ${trips > aim ? 'their number of trips' : 'their aim'}. The top ${n} make ${fmt.one(avg(true, 'cycles'))} cycles a match against ${fmt.one(avg(false, 'cycles'))} for the others, and hit ${fmt.pct(avg(true, 'accuracy'))} against ${fmt.pct(avg(false, 'accuracy'))}.`
}
