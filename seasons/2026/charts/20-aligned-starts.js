import { d3, frame, xAxis, yAxis, refLine, legend, crosshair, spread, C, cat, fmt } from '../../../lib/vault.js'
import { groupBy, top } from '../../../lib/data.js'

export const meta = {
  id: '2026-20',
  title: 'Who grew most during the Championship?',
  question: 'Which top robots got better after they arrived, whatever level they started from?',
  form: 'Aligned-start lines',
  family: 'time',
  data: ['epa_history.csv', 'teams.csv', 'matches.csv'],
  scope: 'Curie division 2026, the 12 highest-rated robots at the end of the event',
  shape: '[{ team, name, start, gain, points: [{ match, value }] }] one row per robot, most growth first; value is the change since arrival',
  read: 'EPA is a rating that says how many points a robot adds per match, calculated from official scores. Robots arrive with very different ratings, so here every line starts at zero. Up means better than on arrival, down means worse. A robot that starts high has less room to climb, so a flat line is no shame. The lines end at different places because playoff alliances play more matches.',
  adapt: 'Works for any rating or average per match. Change EVENT, or align on another moment, such as the first match after a big repair.',
}

const EVENT = '2026cur', ROBOTS = 12, NAMED = 4

export function prepare({ epa_history, teams, matches }) {
  const played = new Set(matches.filter((m) => m.event === EVENT && m.score >= 0).map((m) => m.match))   // a score of -1 marks a final that was not needed
  const best = top(teams.filter((t) => t.event === EVENT), ROBOTS, 'epa'), history = groupBy(epa_history.filter((r) => r.event === EVENT && played.has(r.match)), 'team')
  const rows = best.map((t) => {
    const ratings = [t.epa_start, ...d3.sort(history.get(t.team), (r) => r.seq).map((r) => r.epa)]   // the rating on arrival, then after every match
    return { team: t.team, name: t.name, start: ratings[0], gain: t.epa - ratings[0], points: ratings.map((v, i) => ({ match: i, value: v - ratings[0] })) }
  })
  return d3.sort(rows, (d) => -d.gain)
}

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 28, right: 92 } }), longest = d3.max(rows, (d) => d.points.length - 1), values = rows.flatMap((d) => d.points.map((p) => p.value))
  const x = d3.scaleLinear([0, longest], [0, f.w]), y = d3.scaleLinear(d3.extent(values), [f.h, 0]).nice(), line = d3.line((p) => x(p.match), (p) => y(p.value))
  const lead = rows.slice(0, NAMED), color = cat(lead.map((d) => d.team))

  legend(f, [{ label: `The other ${rows.length - NAMED} of the ${rows.length} strongest robots`, color: C.muted, shape: 'line' }])
  xAxis(f, x, { label: 'Matches played at the Championship' })
  yAxis(f, y, { label: 'Change in points per match (EPA) since arrival', format: (v) => fmt.signed(v, 0) })
  refLine(f, { y: 0, scale: y, label: 'same as on arrival' })
  f.g.append('g').attr('fill', 'none').attr('stroke', C.muted).attr('stroke-width', 1.5).selectAll('path').data(rows.slice(NAMED)).join('path').attr('d', (d) => line(d.points))
  f.g.append('g').attr('fill', 'none').attr('stroke-width', 2.5).attr('stroke-linejoin', 'round').selectAll('path').data(lead).join('path').attr('d', (d) => line(d.points))
    .attr('stroke', (d) => color(d.team))
  f.g.append('circle').attr('cx', 0).attr('cy', y(0)).attr('r', 5).attr('fill', C.ink)

  // names stand in one column on the right; a thin line leads to each robot's own last match
  const ends = spread(lead.map((d) => ({ ...d, last: d.points.at(-1) })), { pos: (d) => y(d.last.value), gap: 30, min: 6, max: f.h })
  const g = f.g.append('g').selectAll('g').data(ends).join('g')
  g.append('path').attr('fill', 'none').attr('stroke', (d) => color(d.team)).attr('d', (d) => `M${x(d.last.match) + 6},${y(d.last.value)}L${f.w + 8},${d.at}h6`)
  g.append('circle').attr('cx', (d) => x(d.last.match)).attr('cy', (d) => y(d.last.value)).attr('r', 4.5).attr('fill', (d) => color(d.team)).attr('stroke', C.surface)
    .attr('stroke-width', 2)
  g.append('text').attr('class', 'strong').attr('x', f.w + 18).attr('y', (d) => d.at).style('font-size', '12px').text((d) => `${d.team}  ${fmt.signed(d.gain, 0)}`)
  g.append('text').attr('class', 'soft').attr('x', f.w + 18).attr('y', (d) => d.at + 13).text((d) => `from ${fmt.int(d.start)}`)
  crosshair(f, { xs: d3.range(0, longest + 1), x, dots: (m) => lead.map((d) => ({ y: y(d.points[m]?.value), color: color(d.team) })) },
    (m) => ({ title: `After ${m} ${m === 1 ? 'match' : 'matches'}`, rows: lead.filter((d) => d.points[m]).map((d) => [String(d.team), fmt.signed(d.points[m].value), color(d.team)]) }))
}

export function takeaway(rows) {
  const [a, b] = rows, level = Math.round(a.gain) === Math.round(b.gain), up = rows.filter((d) => d.gain > 0).length
  return `${level ? `${a.team} and ${b.team} both` : a.team} added ${fmt.int(a.gain)} points per match during the event${level ? `, starting at ${fmt.int(a.start)} and ${fmt.int(b.start)}` : ''}. ` +
    `${up} of these ${rows.length} robots left with a better rating than they came with.`
}
