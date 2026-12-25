import { d3, frame, yAxis, labelPoints, tip, C, fmt } from '../../../lib/vault.js'
import { summarise, join, groupBy, sortBy, uniqueBy } from '../../../lib/data.js'
import { kde, mean, median } from '../../../lib/stats.js'

export const meta = {
  id: '2023-08',
  title: 'Does swerve score more?',
  question: 'Do robots with swerve drive place more pieces than robots with other drivetrains?',
  form: 'Sina plot',
  family: 'distribution',
  data: ['scouting_wildstang.csv', 'pit_wildstang.csv'],
  scope: 'Midwest Regional and Seven Rivers Regional 2023, 46 and 54 robots',
  shape: '[{ team, event, drivetrain, value, matches, offset }] one row per robot and event; offset is -1 to 1, the place across the group',
  read: 'Each dot is one robot at one regional: its average number of cones and cubes per match. Each group spreads wide where many robots have about the same average. The black line is the median, the middle robot. Swerve wheels can turn in any direction; tank robots steer like a tank. This shows a link, not a cause: teams that build swerve often have more experience. Scouts counted the pieces.',
  adapt: 'Group by any fact from pit scouting: intake type, robot weight, rookie or not. Groups smaller than MIN_GROUP are put together as Other.',
}

const EVENTS = ['2023ilch', '2023wila']
const FOCUS = 'swerve', MIN_GROUP = 5
const pieces = (r) => r.auto_pieces + r.tele_pieces
/** 0.5, 0.25, 0.75, 0.125 ... spreads neighbours far apart without random clumps. */
const halves = (i) => { let v = 0, part = 0.5; for (let n = i + 1; n; n >>= 1, part /= 2) v += (n & 1) * part; return v }

export function prepare({ scouting_wildstang, pit_wildstang }) {
  const robots = summarise(scouting_wildstang.filter((r) => EVENTS.includes(r.event)), ['event', 'team'], { matches: (g) => g.length, value: (g) => mean(g.map(pieces)) })
  const known = join(robots, pit_wildstang.map(({ event, team, drivetrain }) => ({ event, team, drivetrain })), ['event', 'team'], 'inner').filter((d) => d.drivetrain)
  const size = d3.rollup(known, (g) => g.length, (d) => d.drivetrain)
  const groups = groupBy(sortBy(known, 'value').map((d) => ({ ...d, drivetrain: size.get(d.drivetrain) < MIN_GROUP ? 'other' : d.drivetrain })), 'drivetrain')
  return [...groups.values()].sort((a, b) => median(b.map((d) => d.value)) - median(a.map((d) => d.value))).flatMap((g) => {
    const density = kde(g.map((d) => d.value)), most = d3.max(g, (d) => density(d.value))
    return g.map((d, i) => ({ ...d, offset: ((2 * halves(i) - 1) * density(d.value)) / most }))
  })
}

export function draw(el, rows) {
  const groups = [...groupBy(rows, 'drivetrain')], narrow = el.clientWidth < 500
  const f = frame(el, { height: 440, margin: { top: 26, left: 36, right: 8, bottom: 48 } }), r = narrow ? 4 : 5
  const x = d3.scalePoint(groups.map(([name]) => name), [0, f.w]).padding(0.5), y = d3.scaleLinear([0, d3.max(rows, (d) => d.value)], [f.h, 0]).nice()
  const half = Math.min(80, x.step() / 2 - r - 6), px = (d) => x(d.drivetrain) + d.offset * half, py = (d) => y(d.value)

  yAxis(f, y, { label: 'Pieces per match' })
  const under = f.g.append('g').selectAll('g').data(groups).join('g').attr('transform', ([name]) => `translate(${x(name)},${f.h + 20})`)
  under.append('text').attr('class', 'strong').attr('text-anchor', 'middle').style('font-size', '13px').text(([name]) => name[0].toUpperCase() + name.slice(1))
  under.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('y', 16).text(([, g]) => `${g.length} robots`)

  f.g.append('g').selectAll('path').data(groups).join('path').attr('transform', ([name]) => `translate(${x(name)},0)`).attr('fill', C.faint).attr('d', ([, g]) => {
    const [low, high] = d3.extent(g, (d) => d.value), density = kde(g.map((d) => d.value)), at = d3.range(41).map((i) => low + (i / 40) * (high - low)), most = d3.max(at, density)
    const wide = (v) => (density(v) / most) * half + r + 3
    return d3.area().y(y).x0((v) => -wide(v)).x1(wide)(at)
  })
  const marks = f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', px).attr('cy', py).attr('r', r)
    .attr('fill', (d) => (d.drivetrain === FOCUS ? C.s1 : C.muted)).attr('stroke', C.surface).attr('stroke-width', 1)
  const mid = f.g.append('g').selectAll('g').data(groups).join('g').attr('transform', ([name, g]) => `translate(${x(name)},${y(median(g.map((d) => d.value)))})`)
  mid.append('line').attr('x1', -half - 4).attr('x2', half + 4).attr('stroke', C.ink).attr('stroke-width', 2.5)
  mid.append('text').attr('class', 'strong halo').attr('x', half + 4).attr('y', -5).attr('text-anchor', 'end').style('font-size', '14px').text(([, g]) => fmt.one(median(g.map((d) => d.value))))
  labelPoints(f, uniqueBy(sortBy(rows, 'value', 'desc').slice(0, 5), 'team'), { x: px, y: py, r, text: (d) => d.team, avoid: rows })
  tip(marks, (d) => ({ title: `Team ${d.team}`, rows: [['Drivetrain', d.drivetrain], ['Pieces per match', fmt.one(d.value)], ['Matches', d.matches]] }))
}

export function takeaway(rows) {
  const middle = (test) => median(rows.filter(test).map((d) => d.value)), swerve = (d) => d.drivetrain === FOCUS
  const best = sortBy(rows, 'value', 'desc').slice(0, 10).filter(swerve).length, tank = middle((d) => d.drivetrain === 'tank')
  const above = rows.filter((d) => swerve(d) && d.value < tank).length / rows.filter(swerve).length
  return `The middle swerve robot placed ${fmt.one(middle(swerve))} pieces a match, the middle tank robot ${fmt.one(tank)}, and ${best === 10 ? 'all' : `${best} of the`} 10 best averages belong to swerve. It is no guarantee: ${fmt.pct(above)} of swerve robots scored less than the middle tank robot.`
}
