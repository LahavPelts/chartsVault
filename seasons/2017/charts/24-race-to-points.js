import { d3, frame, xAxis, yAxis, refLine, legend, endLabels, crosshair, cat, C } from '../../../lib/vault.js'
import { robotRows, sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2017-24',
  title: 'Who got to 20 ranking points first?',
  question: 'How fast did the top teams collect ranking points, and who reached the target?',
  form: 'Race to a target',
  family: 'time',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Israel district championship 2017, the 8 best teams after qualification, official results',
  shape: '[{ team, name, points: [{ match, total }], reached }] one row per team, best final rank first; reached = match of the target or null',
  read: 'Each line climbs when a team earns ranking points: 2 for a win, 1 for a tie, 1 for four rotors and 1 for 40 kPa of pressure. The dot shows the match where a team reached the target. Grey teams were still below it after the last match.',
  adapt: 'Set TARGET to what was needed last year for a top 8 place. Change the points in RESULT if next season’s wins are worth more.',
}

const EVENT = '2017iscmp'
const TARGET = 20
const SHOW = 8
const RESULT = { W: 2, T: 1, L: 0 }

export function prepare({ matches, teams }) {
  const robots = robotRows(matches.filter((m) => m.event === EVENT && m.level === 'qm'))
  const best = sortBy(teams.filter((t) => t.event === EVENT), 'rank').slice(0, SHOW)
  const normal = d3.mode(d3.rollup(robots, (g) => g.length, (r) => r.team).values())
  return best.map(({ team, name }) => {
    const all = sortBy(robots.filter((r) => r.team === team), 'num')
    const counted = all.length > normal ? all.filter((_, i) => i !== 2) : all   // an extra match does not count: it is always a team's third
    let total = 0
    const points = [{ match: 0, total }, ...counted.map((m) => ({ match: m.num, total: total += RESULT[m.result] + m.rp1 + m.rp2 }))]
    return { team, name, points, reached: points.find((p) => p.total >= TARGET)?.match ?? null }
  })
}

const arrivals = (rows) => d3.sort(rows.filter((d) => d.reached !== null), (d) => d.reached)
const after = (d, match) => d.points.findLast((p) => p.match <= match).total

export function draw(el, rows) {
  const f = frame(el, { height: 450, margin: { top: 24, right: 58 } }), last = d3.max(rows, (d) => d3.max(d.points, (p) => p.match))
  const x = d3.scaleLinear([0, last], [0, f.w]), y = d3.scaleLinear([0, d3.max(rows, (d) => d.points.at(-1).total)], [f.h, 12]).nice()
  const there = arrivals(rows), color = cat(there.map((d) => d.team)), step = d3.line((p) => x(p.match), (p) => y(p.total)).curve(d3.curveStepAfter)

  legend(f, there.map((d) => ({ label: `${d.team} in match ${d.reached}`, color: color(d.team), shape: 'dot' })), { title: `Reached ${TARGET}` })
  xAxis(f, x, { label: 'Qualification match of the event' })
  yAxis(f, y, { label: 'Ranking points so far' })
  refLine(f, { y: TARGET, scale: y, label: `target: ${TARGET}`, anchor: 'start' })
  f.g.append('g').attr('fill', 'none').selectAll('path').data(d3.sort(rows, (d) => d.reached !== null, (d) => -d.reached)).join('path')
    .attr('d', (d) => step([...d.points, { match: last, total: d.points.at(-1).total }])).attr('stroke', (d) => color(d.team)).attr('stroke-width', (d) => (d.reached === null ? 1.5 : 2))

  f.g.append('g').selectAll('circle').data(there).join('circle').attr('cx', (d) => x(d.reached)).attr('cy', (d) => y(after(d, d.reached)))
    .attr('r', 6).attr('fill', (d) => color(d.team)).attr('stroke', C.surface).attr('stroke-width', 2)
  endLabels(f, rows, { y: (d) => y(d.points.at(-1).total), text: (d) => d.team, color: (d) => color(d.team) })
  crosshair(f, { xs: d3.range(0, last + 1), x, dots: (m) => rows.map((d) => ({ y: y(after(d, m)), color: color(d.team) })) },
    (m) => ({ title: m ? `After match ${m}` : 'Before the first match', rows: d3.sort(rows, (d) => -after(d, m)).map((d) => [`${d.team} ${d.name}`, after(d, m), color(d.team)]) }))
}

export function takeaway(rows) {
  const [first, second, third] = arrivals(rows), winner = d3.greatest(rows, (d) => d.points.at(-1).total)
  if (!first) return `No team reached ${TARGET} ranking points. ${winner.team} came closest with ${winner.points.at(-1).total}.`
  const start = `${first.team} got to ${TARGET} first, in match ${first.reached}${second ? `, and ${second.team} followed in match ${second.reached}` : ''}.`
  return `${start}${third ? ` The next team needed until match ${third.reached}.` : ''} ${winner.team} finished on top with ${winner.points.at(-1).total}.`
}
