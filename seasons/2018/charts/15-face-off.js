import { d3, frame, xAxis, yAxis, legend, bar, tip, alliance, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2018-15',
  title: 'How did the two finalist alliances match up?',
  question: 'In which skills was each finalist alliance stronger?',
  form: 'Face-off columns',
  family: 'comparison',
  data: 'teams.csv',
  scope: 'Israel district championship 2018, the two alliances of the final',
  shape: '[{ skill, red, blue }] one row per skill, points an alliance is expected to score',
  read: 'Each column adds up the ratings of three robots for one skill. A rating (EPA) is the points a robot adds per match, worked out from official results after the event. The triangle marks the stronger side. Only one alliance can own the scale at a time, so both scale columns cannot come true in one match.',
  adapt: 'Type two alliances into RED and BLUE and list next season’s scoring actions in SKILLS. Works for any six robots.',
}

const EVENT = '2018iscmp'
const RED = [1574, 1577, 7079], BLUE = [1690, 5554, 5951]
const SKILLS = {
  'Auto': (t) => t.auto_epa,
  'Own switch': (t) => t.teleop_switch_secs_epa,
  'Scale': (t) => t.teleop_scale_secs_epa,
  'Vault': (t) => t.vault_points_epa,
  'Endgame': (t) => t.endgame_epa,
}

export function prepare({ teams }) {
  const at = teams.filter((t) => t.event === EVENT)
  const total = (side, points) => d3.sum(at.filter((t) => side.includes(t.team)), points)
  return Object.entries(SKILLS).map(([skill, points]) => ({ skill, red: total(RED, points), blue: total(BLUE, points) }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 380, margin: { top: 34, right: 10, bottom: 30, left: 40 } })
  const x = d3.scaleBand(rows.map((d) => d.skill), [0, f.w]).paddingInner(0.3).paddingOuter(0.12)
  const y = d3.scaleLinear([0, d3.max(rows, (d) => Math.max(d.red, d.blue))], [f.h, 0]).nice()
  const wide = Math.min(58, x.bandwidth() / 2 - 1)

  legend(f, [{ label: `Red: ${RED.join(', ')}`, color: C.red }, { label: `Blue: ${BLUE.join(', ')}`, color: C.blue }])
  xAxis(f, x)
  yAxis(f, y, { label: 'Points per match, three robots together' })

  const columns = rows.flatMap((d) => ['red', 'blue'].map((side) => ({ ...d, side, value: d[side], wins: d[side] === Math.max(d.red, d.blue) && d.red !== d.blue })))
  const left = (d) => x(d.skill) + x.bandwidth() / 2 + (d.side === 'red' ? -wide - 1 : 1)
  const marks = f.g.append('g').selectAll('path').data(columns).join('path')
    .attr('d', (d) => bar(left(d), y(d.value), wide, f.h - y(d.value), 'up')).attr('fill', (d) => alliance(d.side))
  f.g.append('g').selectAll('text').data(columns).join('text').attr('text-anchor', 'middle')
    .attr('class', (d) => (d.wins ? 'strong halo' : 'soft halo')).attr('x', (d) => left(d) + wide / 2).attr('y', (d) => y(d.value) - 5).text((d) => fmt.int(d.value))
  f.g.append('g').selectAll('path').data(columns.filter((d) => d.wins)).join('path')
    .attr('d', d3.symbol(d3.symbolTriangle, 34)).attr('fill', C.ink)
    .attr('transform', (d) => `translate(${left(d) + wide / 2},${y(d.value) - 22}) rotate(180)`)
  tip(marks, (d) => ({ title: d.skill, rows: [['Red alliance', fmt.one(d.red), C.red], ['Blue alliance', fmt.one(d.blue), C.blue], ['Red minus blue', fmt.signed(d.red - d.blue)]] }))
}

export function takeaway(rows) {
  const reds = rows.filter((d) => d.red > d.blue).length, blues = rows.filter((d) => d.blue > d.red).length
  const [name, won, most] = reds >= blues ? ['Red', reds, 1] : ['Blue', blues, -1]
  const gap = (d) => most * (d.red - d.blue), [first, second] = d3.sort(rows, (d) => -gap(d))
  return `${name} was stronger in ${won === rows.length ? `all ${won}` : `${won} of ${rows.length}`} skills. The biggest gaps were ${first.skill.toLowerCase()} (${fmt.signed(gap(first), 0)} points) and ${second.skill.toLowerCase()} (${fmt.signed(gap(second), 0)}).`
}
