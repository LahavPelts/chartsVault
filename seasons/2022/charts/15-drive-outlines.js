import { d3, frame, xAxis, yAxis, legend, nearest, labelPoints, cat, C, fmt } from '../../../lib/vault.js'
import { summarise } from '../../../lib/data.js'
import { mean, median, sd } from '../../../lib/stats.js'

export const meta = {
  id: '2022-15',
  title: 'Is a championship robot a different kind of robot?',
  question: 'Do robots at the championship score in a range that regional robots do not reach?',
  form: 'Scatter with group outlines',
  family: 'relationship',
  data: 'scouting_wildstang.csv',
  scope: 'Two Illinois regionals and the Newton division 2022, 143 robots in 276 qualification matches',
  shape: '[{ team, event, auto, teleop, usual }] one row per robot at one event',
  read: 'Each dot is a robot at one event, so a robot that played at two events has two dots. It shows cargo points in auto across, in teleop upward, average per match. An outline holds the 90% of robots closest to the middle of their event. Dots outside every outline are special. Counted by scouts, who miss a few balls.',
  adapt: 'Any two numbers and any groups work: events, drivetrains, climb levels. Set the groups in EVENTS, at most three.',
}

const EVENTS = { '2022ilpe': 'Central Illinois Regional', '2022ilch': 'Midwest Regional', '2022new': 'Newton (championship)' }
const KEEP = 0.9
const MAX_AUTO_CYCLES = 4   // more than this means the scout left the auto page open in teleop

export function prepare({ scouting_wildstang }) {
  const clean = scouting_wildstang.filter((r) => r.auto_cycles <= MAX_AUTO_CYCLES)
  const robots = summarise(clean, ['event', 'team'], { auto: (g) => mean(g.map((r) => r.auto_cargo_points)), teleop: (g) => mean(g.map((r) => r.teleop_cargo_points)) })
  return Object.entries(EVENTS).flatMap(([event, name]) => {
    const group = robots.filter((r) => r.event === event)
    // both directions count the same, so distance is measured in standard deviations
    const off = (key) => { const v = group.map((r) => r[key]), m = median(v), s = sd(v); return (r) => (r[key] - m) / s }
    const dx = off('auto'), dy = off('teleop'), far = (r) => Math.hypot(dx(r), dy(r))
    return d3.sort(group, far).map((r, i) => ({ team: r.team, event: name, auto: r.auto, teleop: r.teleop, usual: i < KEEP * group.length }))
  })
}

export function draw(el, rows) {
  const names = [...new Set(rows.map((d) => d.event))], color = cat(names)
  const f = frame(el, { height: 460, margin: { top: 24 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.auto)], [0, f.w]).nice(), y = d3.scaleLinear([0, d3.max(rows, (d) => d.teleop)], [f.h, 0]).nice()
  const px = (d) => x(d.auto), py = (d) => y(d.teleop), r = f.w < 500 ? 3.5 : 4.5

  legend(f, names.map((n) => ({ label: n, color: color(n), shape: 'dot' })))
  xAxis(f, x, { label: 'Cargo points in auto, per match', grid: true })
  yAxis(f, y, { label: 'Cargo points in teleop, per match' })
  f.g.append('g').selectAll('path').data(names).join('path')
    .attr('d', (n) => `M${d3.polygonHull(rows.filter((d) => d.event === n && d.usual).map((d) => [px(d), py(d)])).join('L')}Z`)
    .attr('fill', color).attr('fill-opacity', 0.1).attr('stroke', color).attr('stroke-width', 2).attr('stroke-linejoin', 'round')
  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', px).attr('cy', py).attr('r', r)
    .attr('fill', (d) => color(d.event)).attr('stroke', C.surface).attr('stroke-width', 1)
  const best = d3.sort(rows, (d) => -d.auto - d.teleop)
  labelPoints(f, best, { x: px, y: py, r, text: (d) => d.team, max: f.w < 500 ? 5 : 10 })
  nearest(f, rows, { x: px, y: py, r }, (d) => ({ title: String(d.team), rows: [['At', d.event, color(d.event)], ['Auto', fmt.one(d.auto)], ['Teleop', fmt.one(d.teleop)]] }))
}

export function takeaway(rows) {
  const names = [...new Set(rows.map((d) => d.event))], last = names.at(-1), of = (n) => rows.filter((d) => d.event === n)
  const hulls = names.slice(0, -1).map((n) => d3.polygonHull(of(n).filter((d) => d.usual).map((d) => [d.auto, d.teleop])))
  const beyond = of(last).filter((d) => !hulls.some((h) => d3.polygonContains(h, [d.auto, d.teleop]))).length
  const mid = (list) => fmt.one(median(list.map((d) => d.teleop)))
  return `${of(last).length - beyond} of ${of(last).length} robots at ${last} still fit inside a regional outline, so they would not look unusual at home. But the middle robot there scores ${mid(of(last))} teleop points, against ${mid(rows.filter((d) => d.event !== last))} at the regionals.`
}
