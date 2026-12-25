import { d3, frame, legend, tip, inkOn, textWidth, C, fmt } from '../../../lib/vault.js'
import { groupBy, summarise } from '../../../lib/data.js'
import { sum } from '../../../lib/stats.js'

export const meta = {
  id: '2022-25',
  title: 'Who made the cargo, and from where?',
  question: 'Which shooting spots brought the balls, and did a few robots or many robots score there?',
  form: 'Circle packing',
  family: 'composition',
  data: 'cycles_wildstang.csv',
  scope: 'Central Illinois Regional 2022, every ball 38 robots made in 70 qualification matches',
  shape: '[{ spot, team, balls }] one row per robot at each spot it scored from',
  read: 'Each large circle is a shooting spot, and each circle inside it is a robot. The area of a robot circle is the number of balls it made there, in auto and teleop. The number beside the name of a spot is its total. '
    + 'The three robots with the most balls keep their colour in every spot. Counted by scouts. Tarmac was already filled in on the form, so a few tarmac balls may come from elsewhere.',
  adapt: 'Works for any count with two levels: spot and robot, or match phase and action. Change SPOTS to your own zones.',
}

const EVENT = '2022ilpe'
const SPOTS = { tarmac: 'Tarmac', open_field: 'Open field', fender: 'Against the hub', launch_pad: 'Launch pad', terminal: 'Terminal' }
const COLORS = [C.s1, C.s2, C.s3]

export function prepare({ cycles_wildstang }) {
  const shots = cycles_wildstang.filter((r) => r.event === EVENT && r.location in SPOTS)
  return summarise(shots, ['location', 'team'], { balls: (g) => sum(g.map((r) => r.high_made + r.low_made)) })
    .filter((r) => r.balls > 0).map((r) => ({ spot: SPOTS[r.location], team: r.team, balls: r.balls })).sort((a, b) => b.balls - a.balls)
}

const totals = (rows, key) => [...groupBy(rows, key)].map(([name, g]) => ({ name, balls: sum(g.map((d) => d.balls)), robots: g.length })).sort((a, b) => b.balls - a.balls)

export function draw(el, rows) {
  const best = totals(rows, 'team').slice(0, COLORS.length).map((d) => d.name), color = (team) => COLORS[best.indexOf(team)] ?? C.muted
  const spots = totals(rows, 'spot'), order = new Map(spots.map((s, i) => [s.name, i]))
  const root = d3.hierarchy(d3.group(d3.sort(rows, (d) => order.get(d.spot)), (d) => d.spot)).sum((d) => d.balls ?? 0)
  d3.pack().size([1000, 1000]).padding((n) => (n.depth ? 3 : el.clientWidth < 500 ? 95 : 64))(root)

  // the pack is wider than it is tall, so scale it to the space instead of leaving a round frame around it
  const outer = root.children, edge = (k, s) => d3[s > 0 ? 'max' : 'min'](outer, (n) => n[k] + s * n.r)
  const left = edge('x', -1), up = edge('y', -1), wide = edge('x', 1) - left, tall = edge('y', 1) - up
  const width = el.clientWidth || 720, k = Math.min((width - 8) / wide, 540 / tall)
  const f = frame(el, { height: tall * k + 34, margin: { top: 28, right: 4, bottom: 6, left: 4 } }), shift = (f.w - wide * k) / 2
  const x = (n) => shift + (n.x - left) * k, y = (n) => (n.y - up) * k

  legend(f, [...best.map((t, i) => ({ label: String(t), color: COLORS[i], shape: 'dot' })), { label: 'Other robots', color: C.muted, shape: 'dot' }])
  f.g.append('g').selectAll('circle').data(outer).join('circle').attr('cx', x).attr('cy', y).attr('r', (n) => n.r * k).attr('fill', C.faint).attr('stroke', C.axis)
  const leaves = root.leaves(), marks = f.g.append('g').selectAll('circle').data(leaves).join('circle')
    .attr('cx', x).attr('cy', y).attr('r', (n) => n.r * k).attr('fill', (n) => color(n.data.team))
  const label = f.g.append('g').attr('text-anchor', 'middle').style('pointer-events', 'none').selectAll('g').data(leaves.filter((n) => 2 * n.r * k > textWidth(n.data.team, 11, 650) + 6)).join('g').attr('transform', (n) => `translate(${x(n)},${y(n)})`)
  label.append('text').attr('class', 'strong').attr('y', (n) => (n.r * k > 21 ? -1 : 4)).style('fill', (n) => inkOn(color(n.data.team))).text((n) => n.data.team)
  label.filter((n) => n.r * k > 21).append('text').attr('y', 13).style('fill', (n) => inkOn(color(n.data.team))).text((n) => n.data.balls)
  const names = f.g.append('g').attr('text-anchor', 'middle').selectAll('text').data(outer).join('text').attr('class', 'halo').attr('x', x).attr('y', (n) => y(n) - n.r * k - 5)
  names.append('tspan').style('font-weight', 650).style('font-size', '12px').text((n) => n.data[0])
  names.append('tspan').attr('dx', 5).text((n) => fmt.int(n.value))
  tip(marks, ({ data: d, parent }) => ({ title: `${d.team}, ${d.spot.toLowerCase()}`, rows: [['Balls made here', d.balls, color(d.team)], ['Share of this spot', fmt.pct(d.balls / parent.value)]] }))
}

export function takeaway(rows) {
  const total = sum(rows.map((d) => d.balls)), [a, b] = totals(rows, 'spot'), [best] = totals(rows, 'team'), own = rows.filter((d) => d.team === best.name)
  return `${a.name} and ${b.name.toLowerCase()} together brought ${fmt.pct((a.balls + b.balls) / total)} of the ${fmt.int(total)} balls. ${best.name} made the most, ${best.balls}, and ${own[0].balls} of them came from one spot: ${own[0].spot.toLowerCase()}.`
}
