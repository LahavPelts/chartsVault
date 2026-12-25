import { d3, frame, legend, bar, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, robotRows, sortBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2025-22',
  title: 'How did the lead change during the event?',
  question: 'Were the three best-ranked teams in front from the beginning, or did they catch up?',
  form: 'Bar race frames',
  family: 'time',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Pacific Northwest district championship 2025, 100 qualification matches',
  shape: '[{ after, bars: [{ team, name, place, points }] }] one row per frame, best eight teams in each',
  read: 'Four stills from a race. Each one shows the best eight teams after everybody has played that many matches. Bar length is the ranking points so far: 3 for a win, 1 for each of three bonuses, so at most 6 a match. The coloured teams are the final top three. Equal points: the higher average score goes first.',
  adapt: 'Set EVENT and the FRAMES you want. For next season change POINTS if a win or a bonus is worth something else.',
}

const EVENT = '2025pncmp', FRAMES = [3, 6, 9, 12], SHOW = 8
const POINTS = (r) => ({ W: 3, T: 1, L: 0 }[r.result] + (r.rp1 ?? 0) + (r.rp2 ?? 0) + (r.rp3 ?? 0))
const COLORS = [C.s1, C.s2, C.s3]

export function prepare({ matches, teams }) {
  const names = new Map(teams.filter((t) => t.event === EVENT).map((t) => [t.team, t.name]))
  const played = groupBy(sortBy(robotRows(matches.filter((m) => m.event === EVENT && m.level === 'qm')), 'num'), 'team')
  return FRAMES.map((after) => {
    const table = [...played].map(([team, g]) => ({ team, name: names.get(team), points: d3.sum(g.slice(0, after), POINTS), score: mean(g.slice(0, after).map((r) => r.score)) }))
    return { after, bars: d3.sort(table, (a, b) => b.points - a.points || b.score - a.score).map((d, i) => ({ ...d, place: i + 1 })) }
  })
}

const podium = (rows) => rows.at(-1).bars.slice(0, 3)

export function draw(el, rows) {
  const W = el.clientWidth || 720, across = W < 560 ? 2 : rows.length, down = Math.ceil(rows.length / across), step = 32, high = 30 + SHOW * step
  const f = frame(el, { height: down * high + (down - 1) * 14, margin: { top: 0, left: 0, right: 0, bottom: 0 } }), gap = 18,
    wide = (f.w - (across - 1) * gap) / across, left = 38
  const x = d3.scaleLinear([0, d3.max(rows.at(-1).bars, (d) => d.points)], [0, wide - left - 24]), lead = podium(rows),
    color = (d) => COLORS[lead.findIndex((p) => p.team === d.team)] ?? C.muted

  legend(f, lead.map((d, i) => ({ label: `${d.team}, finished ${fmt.nth(i + 1)}`, color: COLORS[i] })))
  const frames = f.g.selectAll('g.frame').data(rows).join('g').attr('class', 'frame')
    .attr('transform', (d, i) => `translate(${(i % across) * (wide + gap)},${Math.floor(i / across) * (high + 14)})`)
  frames.append('text').attr('class', 'strong').attr('x', left).attr('y', 14).style('font-size', '12px').text((d) => `After ${d.after} matches`)
  frames.append('line').attr('x1', left).attr('x2', left).attr('y1', 24).attr('y2', high).attr('stroke', C.axis)
  const lines = frames.selectAll('g').data((d) => d.bars.slice(0, SHOW).map((b) => ({ ...b, after: d.after }))).join('g')
    .attr('transform', (d, i) => `translate(0,${28 + i * step})`)
  lines.append('text').attr('class', (d) => (lead.some((p) => p.team === d.team) ? 'strong' : 'soft')).attr('x', left - 6).attr('y', step / 2)
    .attr('text-anchor', 'end').text((d) => d.team)
  const marks = lines.append('path').attr('d', (d) => bar(left, 0, x(d.points), step - 9, 'right')).attr('fill', color)
  lines.append('text').attr('x', (d) => left + x(d.points) + 5).attr('y', step / 2).text((d) => d.points)
  tip(marks, (d) => ({ title: `${d.team} ${d.name}`, rows: [[`Place after ${d.after} matches`, d.place], ['Ranking points', d.points], ['Average score', fmt.one(d.score)]] }))
}

export function takeaway(rows) {
  const [first, second] = podium(rows), start = rows[0], shared = start.bars.filter((d) => d.points === start.bars[0].points).length
  const later = rows.slice(1, -1).map((r) => `${r.bars[0].team} led after ${r.after}`).join(', '), gap = first.points - second.points
  const opening = shared > 1 ? `${shared} teams shared first place with ${start.bars[0].points} points` : `${start.bars[0].team} led alone`
  return `After ${start.after} matches ${opening}. Then ${later}, and ${first.team} finished first with ${first.points} points, ${gap ? `${gap} more than` : 'level with'} ${second.team}.`
}
