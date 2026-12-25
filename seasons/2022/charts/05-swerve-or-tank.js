import { d3, frame, xAxis, swarm, labelPoints, tip, cat, C, fmt } from '../../../lib/vault.js'
import { summarise, groupBy, sortBy } from '../../../lib/data.js'
import { mean, median } from '../../../lib/stats.js'

export const meta = {
  id: '2022-05',
  title: 'Did swerve robots score more?',
  question: 'Is there a link between the wheels a team chose and the points its robot scored?',
  form: 'Dot rows with group averages',
  family: 'comparison',
  data: ['scouting_wildstang.csv', 'pit_wildstang.csv'],
  scope: 'Newton division 2022, 75 of the 76 robots, 10 or 11 matches each',
  shape: '[{ team, drivetrain, value, matches }] one row per robot; team is empty for robots below the middle of the event',
  read: 'Each dot is one robot: the points it scored with balls in teleop, on average per match. The tall line is the average of the group. Swerve wheels can turn in any direction, tank robots steer like a tank, '
    + 'and mecanum wheels have small rollers that let a robot slide sideways. This is a link, not a cause: strong teams with a big budget choose swerve more often. Scouts counted the balls.',
  adapt: 'Group by any answer from pit scouting: motor type, turret, intake. Groups with fewer than MIN_GROUP robots are left out.',
}

const EVENT = '2022new', MIN_GROUP = 3

export function prepare({ scouting_wildstang, pit_wildstang }) {
  const wheels = new Map(pit_wildstang.filter((r) => r.event === EVENT).map((r) => [r.team, r.drivetrain]))
  const robots = summarise(scouting_wildstang.filter((r) => r.event === EVENT), 'team', {
    drivetrain: (g) => wheels.get(g[0].team), value: (g) => mean(g.map((r) => r.teleop_cargo_points)), matches: (g) => g.length,
  })
  const middle = median(robots.map((d) => d.value)), size = d3.rollup(robots, (g) => g.length, (d) => d.drivetrain)
  const named = robots.filter((d) => d.drivetrain && size.get(d.drivetrain) >= MIN_GROUP).map((d) => ({ ...d, team: d.value >= middle ? d.team : null }))
  return sortBy(named, 'value', 'desc')
}

const averages = (rows) => [...groupBy(rows, 'drivetrain')].map(([name, g]) => ({ name, n: g.length, average: mean(g.map((d) => d.value)), g })).sort((a, b) => b.average - a.average)
const title = (name) => name[0].toUpperCase() + name.slice(1)

export function draw(el, rows) {
  const groups = averages(rows), small = (el.clientWidth || 720) < 500, r = small ? 4 : 5.5, color = cat(groups.map((d) => d.name))
  const x0 = d3.scaleLinear([0, d3.max(rows, (d) => d.value)], [0, (el.clientWidth || 720) - 40]).nice()
  const packed = groups.map((d) => { const dots = swarm(d.g, { pos: (q) => x0(q.value), r }); return { ...d, dots, half: Math.max(30, d3.max(dots, (q) => Math.abs(q.offset)) + r + 14) } })
  let at = 0
  for (const d of packed) { d.y = at + 34 + d.half; at = d.y + d.half }   // rows are as tall as their crowd of dots
  const f = frame(el, { height: at + 48, margin: { top: 0, left: 14, right: 26, bottom: 44 } }), x = x0.copy().range([0, f.w])

  xAxis(f, x, { label: 'Teleop ball points per match', grid: true })
  const row = f.g.append('g').selectAll('g').data(packed).join('g').attr('transform', (d) => `translate(0,${d.y})`)
  row.append('line').attr('x2', f.w).attr('stroke', C.axis)
  row.append('line').attr('x1', (d) => x(d.average)).attr('x2', (d) => x(d.average)).attr('y1', (d) => -d.half).attr('y2', (d) => d.half - 4).attr('stroke', C.ink).attr('stroke-width', 3)
  row.append('text').attr('class', 'strong halo').attr('x', (d) => x(d.average) + 7).attr('y', (d) => -d.half + 7).style('font-size', '15px').text((d) => fmt.one(d.average))
  const name = row.append('text').attr('class', 'halo').attr('y', (d) => -d.half - 14)
  name.append('tspan').attr('class', 'strong').style('font-size', '14px').style('font-weight', 650).text((d) => title(d.name))
  name.append('tspan').attr('dx', 8).text((d) => `${d.n} robots`)

  const dots = packed.flatMap((d) => d.dots.map((q) => ({ ...q, y: d.y + q.offset }))), px = (d) => x(d.value), py = (d) => d.y
  const marks = f.g.append('g').selectAll('circle').data(dots).join('circle').attr('cx', px).attr('cy', py).attr('r', r)
    .attr('fill', (d) => color(d.drivetrain)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  labelPoints(f, sortBy(dots.filter((d) => d.team), 'value', 'desc'), { x: px, y: py, r, text: (d) => d.team, max: 4, avoid: dots })
  tip(marks, (d) => ({ title: d.team ? `Team ${d.team}` : 'One robot', rows: [['Drivetrain', title(d.drivetrain)], ['Points per match', fmt.one(d.value)], ['Matches', d.matches]] }))
}

export function takeaway(rows) {
  const [first, second] = averages(rows).filter((d) => d.n >= 10)
  const under = first.g.filter((d) => d.value < second.average).length
  return `${title(first.name)} robots scored ${fmt.one(first.average)} points a match, ${second.name} robots ${fmt.one(second.average)}. But wheels alone are not enough: ${under} of the ${first.n} ${first.name} robots scored less than the average ${second.name} robot.`
}
