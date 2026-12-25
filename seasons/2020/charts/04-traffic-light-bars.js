import { d3, frame, xAxis, yAxis, legend, bar, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { sum } from '../../../lib/stats.js'

export const meta = {
  id: '2020-04',
  title: 'Who is accurate enough for our plan?',
  question: 'Which robots hit the high goal often enough that we can build a plan on them?',
  form: 'Threshold-coloured bars',
  family: 'comparison',
  data: 'scouting_6328_chezy2021.csv',
  scope: 'Chezy Champs, an off-season event in October 2021 with the 2020 game: 65 qualification matches, all robots with 100 or more high shots',
  shape: '[{ team, hits, shots, share, level }] one row per robot, most accurate first. level = 0 ready, 1 close, 2 not yet',
  read: 'Accuracy is the share of shots at the high goal that went in, counted by scouts in auto and with drivers together. The two dashed lines are our own limits, and the colour says which side of them a robot is on. Robots below the lower limit are shown without a number.',
  adapt: 'Agree on the limits with your drive team first, then write them in LEVELS. Works for any rate or average.',
}

const MIN_SHOTS = 100
const LEVELS = [
  { name: 'Ready', from: 0.85, color: C.good },
  { name: 'Close', from: 0.7, color: C.warn },
  { name: 'Not yet', from: 0, color: C.bad },
]

export function prepare({ scouting_6328_chezy2021: scouting }) {
  const robots = [...groupBy(scouting, 'team')].map(([team, g]) => {
    const hits = sum(g.map((r) => r.auto_outer + r.auto_inner + r.tele_outer + r.tele_inner)), shots = hits + sum(g.map((r) => r.auto_missed_high + r.tele_missed_high))
    return { team, hits, shots, share: hits / shots, level: LEVELS.findIndex((l) => hits / shots >= l.from) }
  })
  return sortBy(robots.filter((d) => d.shots >= MIN_SHOTS), 'share', 'desc').map((d) => (d.level === 2 ? { ...d, team: 'not named' } : d))
}

export function draw(el, rows) {
  const f = frame(el, { height: 24 + rows.length * 20 + 44, margin: { top: 24, left: 66, right: 14 } })
  const x = d3.scaleLinear([0, 1], [0, f.w]), y = d3.scaleBand(d3.range(rows.length), [0, f.h]).padding(0.24)
  const color = (d) => LEVELS[d.level].color, limit = (l) => fmt.pct(l.from)

  legend(f, LEVELS.map((l, i) => ({ label: `${l.name}: ${i === 0 ? `${limit(l)} or more` : i === 1 ? `${limit(l)} to ${limit(LEVELS[0])}` : `under ${limit(LEVELS[1])}`}`, color: l.color })))
  xAxis(f, x, { label: 'High shots that went in', format: fmt.pct, ticks: 5 })
  yAxis(f, y, { format: (i) => rows[i].team }).selectAll('text').style('fill', (i) => (rows[i].level === 2 ? C.ink2 : C.ink))

  const marks = f.g.append('g').selectAll('path').data(rows).join('path')
    .attr('d', (d, i) => bar(0, y(i), x(d.share), y.bandwidth())).attr('fill', color)
  f.g.append('g').selectAll('line').data(LEVELS.slice(0, 2)).join('line').attr('class', 'ref').style('stroke', C.ink)
    .attr('x1', (l) => x(l.from)).attr('x2', (l) => x(l.from)).attr('y1', -4).attr('y2', f.h).style('pointer-events', 'none')
  f.g.append('g').selectAll('text').data(LEVELS.slice(0, 2)).join('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('x', (l) => x(l.from)).attr('y', -10).text(limit)
  // 84.98% looks like 85.0%, so the tooltip also says how many hits are missing
  const missing = (d) => Math.ceil(LEVELS[0].from * d.shots) - d.hits
  tip(marks, (d) => ({
    title: d.level === 2 ? 'A robot under the limit' : d.team,
    rows: [[LEVELS[d.level].name, fmt.pct1(d.share), color(d)], ['Shots', `${d.hits} in, ${d.shots - d.hits} missed`], ...(d.level ? [[`Hits missing to reach ${limit(LEVELS[0])}`, missing(d)]] : [])],
  }))
}

export function takeaway(rows) {
  const ready = rows.filter((d) => d.level === 0), busiest = d3.greatest(ready, (d) => d.shots)
  if (!ready.length) return `None of the ${rows.length} robots hits ${fmt.pct(LEVELS[0].from)} of its high shots, so the plan should not depend on accuracy.`
  const start = `${ready.length} of ${rows.length} robots hit at least ${fmt.pct(LEVELS[0].from)}. ${ready[0].team} is the most accurate at ${fmt.pct(ready[0].share)}`
  if (busiest === ready[0]) return `${start} and also the busiest of them, with ${busiest.shots} shots.`
  return `${start} of ${ready[0].shots} shots, but ${busiest.team} has proved it more often: ${fmt.pct(busiest.share)} of ${busiest.shots}.`
}
