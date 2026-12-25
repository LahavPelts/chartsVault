import { d3, frame, legend, tip, cat, inkOn, C, fmt } from '../../../lib/vault.js'
import { groupBy, top, uniqueBy } from '../../../lib/data.js'
import { sum } from '../../../lib/stats.js'

export const meta = {
  id: '2022-02',
  title: 'Where does each top shooter score from?',
  question: 'Which spots on the field do the best shooters use, and who shoots from somewhere unusual?',
  form: 'Rose chart',
  family: 'comparison',
  data: ['cycles_wildstang.csv', 'teams.csv'],
  scope: 'Newton division 2022, the 8 robots that made the most teleop balls',
  shape: '[{ team, name, total, spots: [{ spot, balls, share }] }] balls made per match, one row per robot, best first',
  read: 'Every robot has the same four slices in the same places. The area of a slice is the number of balls made from that spot in one match, so a slice twice as big means twice as many balls. '
    + 'The fender is the base of the hub, the tarmac is the marked floor around it, and launch pads are far away next to the climbing bars. Scouts wrote down the spot; their form started on tarmac, so tarmac may be a little too high.',
  adapt: 'List the scoring spots of the new field in SPOTS. Four to six slices work best.',
}

const EVENT = '2022new', SHOW = 8
const SPOTS = { fender: 'Fender', tarmac: 'Tarmac', open_field: 'Open field', launch_pad: 'Launch pad' }
const RINGS = [5, 10]

export function prepare({ cycles_wildstang, teams }) {
  const names = new Map(uniqueBy(teams, 'team').map((t) => [t.team, t.name])), made = (g) => sum(g.map((r) => r.high_made + r.low_made))
  const robots = [...groupBy(cycles_wildstang.filter((r) => r.event === EVENT), 'team')].map(([team, all]) => {
    const matches = new Set(all.map((r) => r.match)).size, teleop = all.filter((r) => r.phase === 'teleop'), total = made(teleop)
    const spots = Object.entries(SPOTS).map(([key, spot]) => { const n = made(teleop.filter((r) => r.location === key)); return { spot, balls: n / matches, share: n / total } })
    return { team, name: names.get(team), total: total / matches, spots }
  })
  return top(robots, SHOW, 'total')
}

export function draw(el, rows) {
  const names = rows[0].spots.map((s) => s.spot), color = cat(names), perRow = (el.clientWidth || 720) < 520 ? 2 : 4, lines = Math.ceil(rows.length / perRow)
  const width = (el.clientWidth || 720) / perRow, R = Math.min(perRow === 2 ? 66 : 84, width / 2 - 6), line = 2 * R + 44
  const f = frame(el, { height: lines * line, margin: { top: 0, right: 0, bottom: 0, left: 0 } })
  const r = d3.scaleSqrt([0, d3.max(rows, (d) => d3.max(d.spots, (s) => s.balls))], [0, R]), turn = (2 * Math.PI) / names.length

  legend(f, [...names.map((n) => ({ label: n, color: color(n) })), { label: `${RINGS.join(' and ')} balls a match`, color: C.axis, shape: 'ring' }])
  const rose = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(${(i % perRow + 0.5) * width},${Math.floor(i / perRow) * line + R + 2})`)
  rose.selectAll('circle').data(RINGS).join('circle').attr('r', r).attr('fill', 'none').attr('stroke', C.axis).attr('stroke-width', 1)
  const slices = rose.append('g').selectAll('path').data((d) => d.spots.map((s, i) => ({ ...s, i, robot: d }))).join('path')
    .attr('d', (s) => d3.arc()({ innerRadius: 0, outerRadius: r(s.balls), startAngle: s.i * turn, endAngle: (s.i + 1) * turn }))
    .attr('fill', (s) => color(s.spot)).attr('stroke', C.surface).attr('stroke-width', 2)
  const mid = (s) => [Math.sin((s.i + 0.5) * turn) * r(s.balls) * 0.6, -Math.cos((s.i + 0.5) * turn) * r(s.balls) * 0.6]
  rose.append('g').style('pointer-events', 'none').selectAll('text').data((d) => d.spots.map((s, i) => ({ ...s, i })).filter((s) => r(s.balls) > 34)).join('text')
    .attr('x', (s) => mid(s)[0]).attr('y', (s) => mid(s)[1] + 4).attr('text-anchor', 'middle').style('font-weight', 600).style('fill', (s) => inkOn(color(s.spot))).text((s) => fmt.one(s.balls))
  rose.filter((d, i) => i === 0).append('g').selectAll('text').data(RINGS).join('text').attr('class', 'soft halo').attr('text-anchor', 'middle')
    .attr('x', (v) => -r(v) * 0.707).attr('y', (v) => -r(v) * 0.707 + 4).text((v) => v)
  rose.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', R + 17).style('font-size', '13px').text((d) => d.team)
  rose.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('y', R + 32).text((d) => `${fmt.one(d.total)} a match`)
  tip(slices, (s) => ({ title: `${s.robot.team} ${s.robot.name}`, rows: [[s.spot, `${fmt.one(s.balls)} balls a match`, color(s.spot)], ['Share of its balls', fmt.pct(s.share)]] }))
}

export function takeaway(rows) {
  const main = (d) => d3.greatest(d.spots, (s) => s.balls).spot, [spot, fans] = d3.greatest(d3.rollups(rows, (g) => g.length, main), (d) => d[1])
  const others = rows.filter((d) => main(d) !== spot), other = d3.greatest(others, (d) => d3.max(d.spots, (s) => s.share)), start = `${fans} of these ${rows.length} robots score most from the ${spot.toLowerCase()}.`
  if (!other) return start
  const best = d3.greatest(other.spots, (s) => s.balls)
  return `${start} ${other.team} is the ${others.length === 1 ? 'only' : 'clearest'} exception: ${fmt.pct(best.share)} of its balls come from the ${best.spot.toLowerCase()}, so a defender knows where to wait.`
}
