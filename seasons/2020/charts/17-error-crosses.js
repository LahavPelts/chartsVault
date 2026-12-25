import { d3, frame, xAxis, yAxis, labelPoints, tip, C, fmt } from '../../../lib/vault.js'
import { summarise, top } from '../../../lib/data.js'
import { mean, sem } from '../../../lib/stats.js'

export const meta = {
  id: '2020-17',
  title: 'Who scores well in auto and in teleop?',
  question: 'Which robots are strong in both parts of the match, and how sure are we?',
  form: 'Scatter with error crosses',
  family: 'relationship',
  data: 'scouting_6328_ctnct.csv',
  scope: 'Northern Connecticut 2020 (week 1), the 12 robots with the most auto and teleop cell points, 12 matches each',
  shape: '[{ team, auto, autoError, teleop, teleopError, n }] one row per robot, best first',
  read: 'The dot is the robot’s average: further right is more points in auto (with the 5 for leaving the line), higher up is more points from power cells (the balls) in teleop. The arms of the cross show the standard error, which is how much the average could move with other matches. Where the arms overlap, the difference between two robots may be only luck. Counted by scouts.',
  adapt: 'Any two measures per match work, for example cycles and climb points. Set them in X and Y.',
}

const TOP = 12
const X = 'auto_points', Y = 'tele_cell_points'

export function prepare({ scouting_6328_ctnct }) {
  const robots = summarise(scouting_6328_ctnct, 'team', {
    auto: (g) => mean(g.map((r) => r[X])), autoError: (g) => sem(g.map((r) => r[X])),
    teleop: (g) => mean(g.map((r) => r[Y])), teleopError: (g) => sem(g.map((r) => r[Y])), n: (g) => g.length,
  })
  return top(robots, TOP, (d) => d.auto + d.teleop)
}

export function draw(el, rows) {
  const f = frame(el, { height: 460, margin: { top: 28, right: 24 } })
  const x = d3.scaleLinear([Math.min(...rows.map((d) => d.auto - d.autoError)), Math.max(...rows.map((d) => d.auto + d.autoError))], [0, f.w]).nice()
  const y = d3.scaleLinear([0, Math.max(...rows.map((d) => d.teleop + d.teleopError))], [f.h, 0]).nice()
  const px = (d) => x(d.auto), py = (d) => y(d.teleop), color = (d) => (d === rows[0] ? C.s2 : C.s1)

  xAxis(f, x, { label: 'Auto points per match', grid: true })
  yAxis(f, y, { label: 'Teleop points from power cells per match' })
  const marks = f.g.append('g').selectAll('g').data(rows).join('g')
  marks.append('path').attr('fill', 'none').attr('stroke', color).attr('stroke-width', 1.5).attr('stroke-opacity', 0.55)
    .attr('d', (d) => `M${x(d.auto - d.autoError)},${py(d)}H${x(d.auto + d.autoError)}M${px(d)},${y(d.teleop - d.teleopError)}V${y(d.teleop + d.teleopError)}`)
  marks.append('circle').attr('cx', px).attr('cy', py).attr('r', 5.5).attr('fill', color).attr('stroke', C.surface).attr('stroke-width', 1.5)
  const arms = rows.flatMap((d) => d3.range(-1, 1.1, 0.2).flatMap((k) => [{ ...d, auto: d.auto + k * d.autoError }, { ...d, teleop: d.teleop + k * d.teleopError }]))
  labelPoints(f, rows, { x: px, y: py, r: 6, avoid: arms, text: (d) => d.team, cls: 'strong', size: f.w < 500 ? 11 : 12 })
  tip(marks, (d) => ({
    title: `Team ${d.team}`,
    rows: [['Auto', `${fmt.one(d.auto)} ± ${fmt.one(d.autoError)}`], ['Teleop cells', `${fmt.one(d.teleop)} ± ${fmt.one(d.teleopError)}`], ['Matches', d.n]],
  }))
}

export function takeaway(rows) {
  const lead = rows[0], next = d3.greatest(rows.slice(1), (d) => d.teleop), auto = d3.greatest(rows, (d) => d.auto)
  const same = rows.filter((d) => d !== auto && d.auto + d.autoError >= auto.auto - auto.autoError).length
  const rivals = same ? `the error arms of ${same} other ${same === 1 ? 'robot' : 'robots'} overlap with it` : 'no other robot comes close'
  return `${lead.team} scores ${fmt.one(lead.auto)} points in auto and ${fmt.one(lead.teleop)} from cells in teleop, ${fmt.one(lead.teleop - next.teleop)} more than the ` +
    `next best teleop scorer (${next.team}). ` +
    `${auto.team} has the best auto average (${fmt.one(auto.auto)}), but ${rivals}.`
}
