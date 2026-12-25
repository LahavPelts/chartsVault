import { d3, frame, xAxis, legend, bar, tip, roomFor, C, fmt } from '../../../lib/vault.js'
import { quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2017-36',
  title: 'Which skill swings the score most?',
  question: 'If one robot of an average alliance gets better or worse at one job, how much does the score move?',
  form: 'Tornado chart',
  family: 'prediction',
  data: 'teams.csv',
  scope: 'Israel district championship 2017, the ratings of all 45 robots',
  shape: '[{ skill, q1, median, q3, base, low, high, swing }] one row per skill, biggest swing first',
  read: 'The line in the middle is the predicted score of three typical robots. Each bar changes one job of one robot: to the left it is as weak as the lower quarter of robots at that job, to the right as strong as the upper quarter. EPA, the rating used here, is an estimate of the points a robot adds per match.',
  adapt: 'List next season’s jobs in SKILLS with the rating columns that belong to each.',
}

const EVENT = '2017iscmp'
const SKILLS = {
  'Climb the rope': ['takeoff_points_epa'],
  'Rotors in auto': ['auto_rotor_points_epa'],
  'Rotors in teleop': ['teleop_rotor_points_epa'],
  'Fuel in teleop': ['teleop_fuel_high_epa', 'teleop_fuel_low_epa'],
  'Fuel in auto': ['auto_fuel_high_epa', 'auto_fuel_low_epa'],
  'Cross the base line': ['auto_mobility_points_epa'],
}

export function prepare({ teams }) {
  const robots = teams.filter((t) => t.event === EVENT)
  const rows = Object.entries(SKILLS).map(([skill, columns]) => {
    const [q1, median, q3] = [0.25, 0.5, 0.75].map((p) => quantile(robots.map((t) => d3.sum(columns, (c) => t[c])), p))
    return { skill, q1, median, q3, swing: q3 - q1 }
  })
  const base = 3 * d3.sum(rows, (d) => d.median)
  return d3.sort(rows, (d) => -d.swing).map((d) => ({ ...d, base, low: base + d.q1 - d.median, high: base + d.q3 - d.median }))
}

export function draw(el, rows) {
  const phone = el.clientWidth < 500, base = rows[0].base
  const f = frame(el, { height: rows.length * 46 + 84, margin: { top: 30, left: roomFor(rows.map((d) => d.skill), { size: 12, pad: 18 }), right: 14 } })
  const reach = d3.max(rows, (d) => Math.max(base - d.low, d.high - base)), room = phone ? 1.42 : 1.16
  const x = d3.scaleLinear([base - reach * (phone ? 1 : 0.75), base + reach * room], [0, f.w]), y = d3.scaleBand(rows.map((d) => d.skill), [0, f.h]).padding(0.48)
  legend(f, [{ label: 'One robot weaker at this job', color: C.s2 }, { label: 'One robot stronger', color: C.s1 }])
  xAxis(f, x, { label: 'Predicted alliance score', grid: true, ticks: phone ? 4 : 8, format: fmt.int })

  const sides = rows.flatMap((d) => [{ ...d, end: 'left', value: d.low, level: d.q1, color: C.s2 }, { ...d, end: 'right', value: d.high, level: d.q3, color: C.s1 }])
  const marks = f.g.append('g').selectAll('path').data(sides).join('path').attr('fill', (d) => d.color)
    .attr('d', (d) => bar(Math.min(x(d.value), x(base)), y(d.skill), Math.max(1, Math.abs(x(d.value) - x(base))), y.bandwidth(), d.end))
  f.g.append('line').attr('x1', x(base)).attr('x2', x(base)).attr('y1', -8).attr('y2', f.h).attr('stroke', C.ink).attr('stroke-width', 1.5)
  f.g.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('x', x(base)).attr('y', -14).text(`three typical robots: ${fmt.int(base)}`)
  f.g.append('g').selectAll('text').data(rows).join('text').attr('x', -10).attr('y', (d) => y(d.skill) + y.bandwidth() / 2 + 4).attr('text-anchor', 'end').style('font-size', '12px').text((d) => d.skill)
  f.g.append('g').selectAll('text').data(sides).join('text').attr('class', 'strong halo').attr('text-anchor', (d) => (d.end === 'left' ? 'end' : 'start'))
    .attr('x', (d) => x(d.value) + (d.end === 'left' ? -6 : 6)).attr('y', (d) => y(d.skill) + y.bandwidth() / 2 + 4).text((d) => fmt.signed(d.value - base))
  tip(marks, (d) => ({ title: d.skill, rows: [[d.end === 'left' ? 'Lower quarter robot' : 'Upper quarter robot', `${fmt.one(d.level)} points`, d.color], ['Typical robot', `${fmt.one(d.median)} points`], ['Predicted score', fmt.int(d.value)]] }))
}

export function takeaway(rows) {
  const [first, second] = rows, fuel = rows.filter((d) => d.skill.startsWith('Fuel'))
  return `Swapping a weak robot for a strong one at “${first.skill.toLowerCase()}” moves the score by ${fmt.one(first.swing)} points, more than “${second.skill.toLowerCase()}” at ${fmt.one(second.swing)}. All fuel together is worth only ${fmt.one(d3.sum(fuel, (d) => d.swing))}.`
}
