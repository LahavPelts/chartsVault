import { d3, frame, legend, labelPoints, tip, C, cat, fmt } from '../../../lib/vault.js'
import { summarise, sortBy } from '../../../lib/data.js'
import { sum } from '../../../lib/stats.js'

export const meta = {
  id: '2018-02',
  title: 'Switch, scale or vault: what is each robot’s style?',
  question: 'Does a robot put its cubes in one place, or does it mix all three jobs?',
  form: 'Ternary plot',
  family: 'relationship',
  data: 'scouting_spartronics4915.csv',
  scope: 'Glacier Peak 2018 (week 4), 34 robots with at least 10 teleop cubes, scouted by people',
  shape: '[{ team, matches, perMatch, Switch, Scale, Exchange }] shares of a robot’s cubes, adding up to 1',
  read: 'Each corner is one job: a robot in the corner does only that. A robot in the middle does all three. Switch counts both switches, and cubes in the exchange fill the vault. Bigger dots place more cubes.',
  adapt: 'Works for any three things that add up to a whole. Change JOBS; the first name is the left corner, then top, then right.',
}

const EVENT = '2018wasno'
const JOBS = {
  Switch: ['cubes_own_switch', 'cubes_opp_switch'],
  Scale: ['cubes_scale'],
  Exchange: ['cubes_exchange'],
}
const MIN_CUBES = 10       // with fewer cubes the shares jump around too much
const SPECIALIST = 0.6     // share of cubes in one place that makes a robot a specialist

export function prepare({ scouting_spartronics4915: scouting }) {
  const clean = scouting.filter((r) => r.event === EVENT && r.on_schedule === 1 && r.entry === 1)
  const count = (g, job) => sum(JOBS[job].flatMap((c) => g.map((r) => r[c])))
  const robots = summarise(clean, 'team', Object.fromEntries([['matches', (g) => g.length], ...Object.keys(JOBS).map((job) => [job, (g) => count(g, job)])]))
  const rows = robots.map(({ team, matches, ...cubes }) => {
    const total = d3.sum(Object.values(cubes))
    return { team, matches, total, perMatch: total / matches, ...Object.fromEntries(Object.entries(cubes).map(([job, n]) => [job, n / total])) }
  })
  return sortBy(rows.filter((d) => d.total >= MIN_CUBES), 'perMatch', 'desc')
}

const styleOf = (d) => Object.keys(JOBS).find((job) => d[job] >= SPECIALIST) ?? 'Mixed'

export function draw(el, rows) {
  const phone = (el.clientWidth || 720) < 500
  const side = Math.min((el.clientWidth || 720) - 74, 560), high = side * Math.sqrt(3) / 2
  const f = frame(el, { height: high + 58, margin: { top: 24, bottom: 34, left: 0, right: 0 } })
  const [left, top, right] = Object.keys(JOBS), x0 = (f.w - side) / 2
  const at = (d) => [x0 + side * (d[right] + d[top] / 2), high * (1 - d[top])]
  const point = (a, b, c) => at({ [left]: a, [top]: b, [right]: c })
  const color = cat([left, top, right]), r = d3.scaleSqrt([0, d3.max(rows, (d) => d.perMatch)], [0, phone ? 10 : 15])

  legend(f, [...Object.keys(JOBS), 'Mixed'].filter((job) => rows.some((d) => styleOf(d) === job)).map((job) => ({ label: job === 'Mixed' ? 'Mixed' : `${job}: ${fmt.pct(SPECIALIST)} or more`, color: color(job), shape: 'dot' })))
  f.g.append('path').attr('d', `M${[point(1, 0, 0), point(0, 1, 0), point(0, 0, 1)].join('L')}Z`).attr('fill', C.faint).attr('stroke', C.axis)
  const grid = [0.25, 0.5, 0.75].flatMap((v) => [
    { v, job: left, from: point(v, 1 - v, 0), to: point(v, 0, 1 - v), dx: -7, dy: 0, anchor: 'end' },
    { v, job: top, from: point(0, v, 1 - v), to: point(1 - v, v, 0), dx: 7, dy: 4, anchor: 'start' },
    { v, job: right, from: point(1 - v, 0, v), to: point(0, 1 - v, v), dx: 0, dy: 16, anchor: 'middle' },
  ])
  f.g.append('g').selectAll('path').data(grid).join('path').attr('d', (d) => `M${d.from}L${d.to}`).attr('stroke', C.axis).attr('stroke-opacity', 0.7)
  f.g.append('g').selectAll('text').data(grid).join('text').attr('class', 'soft').attr('x', (d) => d.from[0] + d.dx).attr('y', (d) => d.from[1] + d.dy)
    .attr('text-anchor', (d) => d.anchor).text((d) => (phone ? fmt.pct(d.v) : `${fmt.pct(d.v)} ${d.job.toLowerCase()}`))
  const corners = [[left, [x0, high + 30], 'start'], [top, [x0 + side / 2, -9], 'middle'], [right, [x0 + side, high + 30], 'end']]
  f.g.append('g').selectAll('text').data(corners).join('text').attr('class', 'strong').attr('x', (d) => d[1][0]).attr('y', (d) => d[1][1]).attr('text-anchor', (d) => d[2]).text((d) => `Only ${d[0].toLowerCase()}`)

  const marks = f.g.append('g').selectAll('circle').data(rows).join('circle')
    .attr('cx', (d) => at(d)[0]).attr('cy', (d) => at(d)[1]).attr('r', (d) => r(d.perMatch))
    .attr('fill', (d) => color(styleOf(d))).attr('stroke', C.surface).attr('stroke-width', 1.5)
  labelPoints(f, rows, { x: (d) => at(d)[0], y: (d) => at(d)[1], r: phone ? 8 : 11, text: (d) => d.team, max: phone ? 5 : 9 })
  tip(marks, (d) => ({ title: `Team ${d.team}`, rows: [...Object.keys(JOBS).map((job) => [job, fmt.pct(d[job]), color(job)]), ['Cubes per match', fmt.one(d.perMatch)], ['Matches scouted', d.matches]] }))

  if (phone) return
  const sizes = [2, 5, 8].map((v, i) => ({ v, y: 30 + i * 34 }))
  const key = f.g.append('g').selectAll('g').data(sizes).join('g')
  key.append('circle').attr('cx', 16).attr('cy', (d) => d.y).attr('r', (d) => r(d.v)).attr('fill', 'none').attr('stroke', C.ink2)
  key.append('text').attr('class', 'soft').attr('x', 38).attr('y', (d) => d.y + 4).text((d) => `${d.v} cubes a match`)
}

export function takeaway(rows) {
  const n = (job) => rows.filter((d) => styleOf(d) === job).length, best = rows[0], [job, share] = d3.greatest(Object.keys(JOBS).map((k) => [k, best[k]]), (d) => d[1])
  return `Of ${rows.length} robots, ${n('Exchange')} work mostly at the exchange, ${n('Scale')} at the scale and ${n('Switch') || 'none'} at the switches. The other ${n('Mixed')} mix. The busiest, ${best.team}, places ${fmt.one(best.perMatch)} cubes a match, ${fmt.pct(share)} of them at the ${job.toLowerCase()}.`
}
