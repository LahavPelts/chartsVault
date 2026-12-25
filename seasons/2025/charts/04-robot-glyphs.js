import { d3, frame, tip, C, fmt } from '../../../lib/vault.js'
import { top } from '../../../lib/data.js'
import { median } from '../../../lib/stats.js'

export const meta = {
  id: '2025-04',
  title: 'What did the top Championship robots look like?',
  question: 'How big were the strongest robots, and where did they take in their game pieces?',
  form: 'Robot glyphs',
  family: 'comparison',
  data: 'pit_1676.csv',
  scope: 'FIRST Championship 2025, the 12 highest-rated robots whose teams gave size and intakes',
  shape: '[{ team, name, width, length, weight, coral, net, processor, epa }] one row per robot, best first',
  read: 'Every robot is drawn from above at the same scale, bumpers included, with its front at the top. The orange bar at the front is an intake that takes coral from the floor. The purple funnel at the back takes coral from the station, where a human player drops it in. The teal ball, also to scale, means the robot scores algae in the net. Where each part sits is only a drawing. A deep climb is a climb on the low cage. Teams filled in this form themselves; the 29 inch robots may have been measured without bumpers.',
  adapt: 'Draw one simple shape for each yes or no question of your pit scouting. Three or four shapes are the most a reader can remember.',
}

const ROBOTS = 12
const ALGAE_INCHES = 16.25
const NEEDED = ['width_with_bumpers_in', 'length_with_bumpers_in', 'coral_intake', 'algae_scoring', 'endgame']

export function prepare({ pit_1676 }) {
  const complete = pit_1676.filter((t) => !t.suspect && NEEDED.every((c) => t[c] !== null))
  return top(complete, ROBOTS, 'epa').map((t) => ({
    team: t.team, name: t.team_name, width: t.width_with_bumpers_in, length: t.length_with_bumpers_in, weight: t.weight_lb, epa: t.epa,
    floor: t.coral_intake.includes('floor'), station: t.coral_intake.includes('station'),
    net: t.algae_scoring.includes('net'), processor: t.algae_scoring.includes('processor'), deep: t.endgame === 'deep_cage',
  }))
}

const yes = (v) => (v ? 'yes' : 'no')
const funnel = (w, h) => `M${-w / 2},0H${w / 2}L${w * 0.68},${h}H${-w * 0.68}Z`

export function draw(el, rows) {
  const columns = el.clientWidth > 500 ? 6 : 3, W = el.clientWidth || 720, cell = (W - 8) / columns
  const inch = Math.min(2.7, (cell - 14) / d3.max(rows, (d) => d.width)), size = inch * d3.max(rows, (d) => d.length), step = size + 74
  const f = frame(el, { height: Math.ceil(rows.length / columns) * step + 4, margin: { top: 4, left: 4, right: 4, bottom: 0 } })
  const key = f.head.append('div').attr('class', 'vc-legend')
  for (const [label, color, shape] of [['Coral from the floor', C.s2, 'line'], ['Coral from the station', C.s3, 'rect'], ['Algae in the net', C.s1, 'dot'], ['Bumpers', C.muted, 'rect']]) {
    const s = key.append('span')
    s.append('i').attr('class', shape).style('--k', color)
    s.append('em').style('font-style', 'normal').text(label)
  }

  const robot = f.g.append('g').selectAll('g').data(rows).join('g')
    .attr('transform', (d, i) => `translate(${((i % columns) + 0.5) * cell},${Math.floor(i / columns) * step + 12 + size / 2})`)
  robot.append('rect').attr('x', -cell / 2 + 2).attr('y', -size / 2 - 12).attr('width', cell - 4).attr('height', step - 4).attr('fill', 'transparent')
  const w = (d) => d.width * inch, h = (d) => d.length * inch, bumper = 3.2 * inch
  robot.filter((d) => d.floor).append('rect').attr('x', (d) => -w(d) * 0.38).attr('y', (d) => -h(d) / 2 - 8).attr('width', (d) => w(d) * 0.76).attr('height', 6)
    .attr('rx', 3).attr('fill', C.s2)
  robot.filter((d) => d.station).append('path').attr('transform', (d) => `translate(0,${h(d) / 2 + 2})`).attr('d', (d) => funnel(w(d) * 0.5, 9)).attr('fill', C.s3)
  robot.append('rect').attr('x', (d) => -w(d) / 2 + bumper / 2).attr('y', (d) => -h(d) / 2 + bumper / 2).attr('width', (d) => w(d) - bumper).attr('height', (d) => h(d) - bumper)
    .attr('rx', 3).attr('fill', C.faint).attr('stroke', C.muted).attr('stroke-width', bumper)
  robot.filter((d) => d.net).append('circle').attr('r', ALGAE_INCHES * inch / 2).attr('fill', C.s1)
  robot.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', size / 2 + 28).style('font-size', '13px').text((d) => d.team)
  robot.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('y', size / 2 + 43).text((d) => `${d.width} × ${d.length} in`)
  tip(robot, (d) => ({
    title: `${d.team} ${d.name}`,
    rows: [['Rating before Championship (EPA)', fmt.one(d.epa)], ['Weight', d.weight === null ? 'not given' : `${d.weight} lb`], ['Coral from the floor', yes(d.floor)], ['Coral from the station', yes(d.station)], ['Algae in the net', yes(d.net)], ['Algae in the processor', yes(d.processor)], ['Deep climb', yes(d.deep)]],
  }))
}

export function takeaway(rows) {
  const n = rows.length, count = (key) => rows.filter((d) => d[key]).length, both = rows.filter((d) => d.floor && d.station).length
  const square = rows.filter((d) => d.width === d.length).length, middle = median(rows.map((d) => d.width))
  return `${square} of ${n} are perfectly square, and the middle robot is ${fmt.one(middle)} inches wide with its bumpers. There is no single way to collect coral: ${count('floor') - both} use only the floor, ${count('station') - both} only the station and ${both} both. But ${count('net')} of ${n} say they score in the net and ${count('deep') === n ? 'all' : count('deep')} say they do the deep climb.`
}
