import { d3, frame, xAxis, yAxis, labelPoints, nearest, C, fmt } from '../../../lib/vault.js'
import { top } from '../../../lib/data.js'

export const meta = {
  id: '2017-18',
  title: 'Same total, different style?',
  question: 'Do two robots with the same rating earn it in the same way?',
  form: 'Scatter with equal-total lines',
  family: 'relationship',
  data: 'teams.csv',
  scope: 'Israel district championship 2017, all 45 robots',
  shape: '[{ team, name, before, climb, total, pair }] one row per robot, best total first',
  read: 'Right means more points before the climb, up means more points from climbing (EPA: points a robot adds per match). All robots along one slanted line have the same total. Moving along the line only changes the style.',
  adapt: 'Use any two parts that add up to a total: scoring and climbing, near shots and far shots. Set TOTALS to the lines you want.',
}

const EVENT = '2017iscmp'
const TOTALS = [60, 80, 100, 120, 140]
const SAME = 1            // totals this close count as the same

export function prepare({ teams }) {
  const here = teams.filter((t) => t.event === EVENT)
  const rows = top(here.map((t) => ({ team: t.team, name: t.name, before: t.auto_epa + t.teleop_epa, climb: t.endgame_epa, total: t.epa })), here.length, 'total')
  // the two robots of the better half with the same total and the most different styles
  const good = rows.slice(0, Math.ceil(rows.length / 2)), pairs = d3.cross(good, good).filter(([a, b]) => a !== b && Math.abs(a.total - b.total) <= SAME)
  const pair = d3.greatest(pairs, ([a, b]) => b.climb - a.climb) ?? []
  return rows.map((d) => ({ ...d, pair: pair.includes(d) }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 470, margin: { top: 26, right: 62 } }), r = f.w < 500 ? 4.5 : 6
  const x = d3.scaleLinear(d3.extent(rows, (d) => d.before), [0, f.w]).nice(), y = d3.scaleLinear([0, d3.max(rows, (d) => d.climb)], [f.h, 0]).nice()
  const [x0, x1] = x.domain(), [y0, y1] = y.domain()

  // each line of equal total, cut where it leaves the plot
  const lines = TOTALS.map((t) => ({ t, a: [Math.max(x0, t - y1), Math.min(y1, t - x0)], b: [Math.min(x1, t - y0), Math.max(y0, t - x1)] })).filter((d) => d.a[0] < d.b[0])
  const line = f.g.append('g').selectAll('g').data(lines).join('g')
  line.append('line').attr('x1', (d) => x(d.a[0])).attr('y1', (d) => y(d.a[1])).attr('x2', (d) => x(d.b[0])).attr('y2', (d) => y(d.b[1])).attr('stroke', C.axis).attr('stroke-width', 1.5)
  line.append('text').attr('class', 'soft halo').attr('x', (d) => (d.b[0] === x1 ? f.w + 6 : x(d.b[0]) + 6)).attr('y', (d) => (d.b[0] === x1 ? y(d.b[1]) + 4 : f.h - 8)).text((d) => `total ${d.t}`)

  xAxis(f, x, { label: 'Points from auto and teleop' })
  yAxis(f, y, { label: 'Points from climbing', grid: false })
  const px = (d) => x(d.before), py = (d) => y(d.climb), pair = rows.filter((d) => d.pair)
  f.g.append('path').attr('d', d3.line(px, py)(pair)).attr('fill', 'none').attr('stroke', C.s2).attr('stroke-width', 2)
  f.g.append('g').selectAll('circle').data(d3.sort(rows, (d) => d.pair)).join('circle').attr('cx', px).attr('cy', py).attr('r', (d) => (d.pair ? r + 2 : r))
    .attr('fill', (d) => (d.pair ? C.s2 : C.s1)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  labelPoints(f, [...pair, ...rows.filter((d) => !d.pair)], { x: px, y: py, r: r + 1, text: (d) => d.team, max: f.w < 500 ? 6 : 9, cls: 'strong' })
  nearest(f, rows, { x: px, y: py, r }, (d) => ({ title: `${d.team} ${d.name}`, rows: [['Auto and teleop', fmt.one(d.before)], ['Climbing', fmt.one(d.climb)], ['Total', fmt.one(d.total)]] }))
}

export function takeaway(rows) {
  const [a, b] = d3.sort(rows.filter((d) => d.pair), (d) => d.climb)
  if (!b) return `No two robots of the better half have the same total within ${SAME} point.`
  return `${a.team} and ${b.team} both add about ${fmt.int(b.total)} points a match, but ${b.team} earns ${fmt.int(b.climb)} of them by climbing and ${a.team} only ${fmt.int(a.climb)}. Look at the style before you pick a partner.`
}
