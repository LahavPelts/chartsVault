import { d3, frame, xAxis, yAxis, crosshair, endLabels, C, cat, fmt } from '../../../lib/vault.js'
import { robotRows, groupBy } from '../../../lib/data.js'
import { median } from '../../../lib/stats.js'

export const meta = {
  id: '2018-11',
  title: 'Who is ahead of the pace?',
  question: 'Is each captain collecting ranking points fast enough, match by match?',
  form: 'Worm chart',
  family: 'time',
  data: 'matches.csv',
  scope: 'Israel district championship 2018, qualification matches of six alliance captains, official data',
  shape: '[{ team, points: [{ played, rp, ahead }] }] one row per team, matches in order',
  read: 'Ranking points decide who becomes a captain: 2 for a win, 1 for a tie and up to 2 bonus points per match. The zero line is a steady 2 points per match, exactly the pace of the lowest-ranked captain here. A line that climbs earns more than that; above zero means ahead of the pace.',
  adapt: 'Change PACE to the ranking points per match a captain needs at your event, and put your own team in SHOW.',
}

const EVENT = '2018iscmp'
const PACE = 2
const SHOW = [1577, 5554, 2231, 3339, 7039, 5635]
const RESULT = { W: 2, T: 1, L: 0 }

export function prepare({ matches }) {
  const robots = robotRows(matches.filter((m) => m.event === EVENT && m.level === 'qm')).sort((a, b) => a.num - b.num)
  const byTeam = groupBy(robots, 'team'), usual = median([...byTeam.values()].map((g) => g.length))
  return SHOW.map((team) => {
    const all = byTeam.get(team), counted = all.length > usual ? all.filter((_, i) => i !== 2) : all   // an extra match is the team's third and never counts for ranking
    let total = 0
    return { team, points: [{ played: 0, rp: 0, ahead: 0 }, ...counted.map((m, i) => { const rp = RESULT[m.result] + m.rp1 + m.rp2; total += rp; return { played: i + 1, rp, ahead: total - PACE * (i + 1) } })] }
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 400, margin: { top: 26, right: 66, left: 42 } }), color = cat(rows.map((d) => d.team))
  const last = d3.max(rows, (d) => d.points.length) - 1, values = rows.flatMap((d) => d.points.map((p) => p.ahead))
  const x = d3.scaleLinear([0, last], [0, f.w]), y = d3.scaleLinear([Math.min(0, d3.min(values)) - 1, d3.max(values) + 1], [f.h, 0])

  xAxis(f, x, { label: 'Qualification matches played', values: d3.range(0, last + 1, f.w < 400 ? 2 : 1), format: d3.format('d') })
  yAxis(f, y, { label: 'Ranking points ahead of the pace', format: (v) => fmt.signed(v, 0) })
  f.g.append('rect').attr('y', y(0)).attr('width', f.w).attr('height', f.h - y(0)).attr('fill', C.faint).lower()
  f.g.append('line').attr('x2', f.w).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', C.ink).attr('stroke-width', 1.5)
  f.g.append('text').attr('class', 'soft').attr('x', f.w - 6).attr('y', f.h - 8).attr('text-anchor', 'end').text('behind the pace')

  const line = d3.line((p) => x(p.played), (p) => y(p.ahead))
  f.g.append('g').attr('fill', 'none').attr('stroke-linejoin', 'round').selectAll('path').data(rows).join('path').attr('d', (d) => line(d.points)).attr('stroke', (d) => color(d.team)).attr('stroke-width', 2.25)
  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', f.w).attr('cy', (d) => y(d.points.at(-1).ahead)).attr('r', 4).attr('fill', (d) => color(d.team)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  endLabels(f, rows, { y: (d) => y(d.points.at(-1).ahead), text: (d) => `${d.team}  ${fmt.signed(d.points.at(-1).ahead, 0)}`, color: (d) => color(d.team), gap: 14 })
  crosshair(f, { xs: d3.range(0, last + 1), x, dots: (_, i) => rows.map((d) => ({ y: y(d.points[i]?.ahead), color: color(d.team) })) },
    (played, i) => ({ title: played ? `After match ${played}` : 'Start', rows: d3.sort(rows.filter((d) => d.points[i]), (d) => -d.points[i].ahead).map((d) => [String(d.team), fmt.signed(d.points[i].ahead, 0), color(d.team)]) }))
}

export function takeaway(rows) {
  const end = (d) => d.points.at(-1).ahead, low = (d) => d3.min(d.points, (p) => p.ahead), best = d3.greatest(rows, end), slow = rows.filter((d) => low(d) < 0)
  const story = slow.length ? `A bad patch is not the end: ${slow.length} of these ${rows.length} captains ${slow.length === 1 ? 'was' : 'were'} behind the pace at some point.` : `None of these ${rows.length} captains ever fell behind it.`
  return `${best.team} finished ${fmt.int(end(best))} ranking points ahead of the pace. ${story}`
}
