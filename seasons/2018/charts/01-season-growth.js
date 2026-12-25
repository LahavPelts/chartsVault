import { d3, frame, xAxis, yAxis, crosshair, labelPoints, C, fmt } from '../../../lib/vault.js'
import { groupBy, top } from '../../../lib/data.js'
import { quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2018-01',
  title: 'How fast did the best teams grow?',
  question: 'Which of the strongest teams kept improving, and which peaked early?',
  form: 'Many lines, few highlighted',
  family: 'time',
  data: 'epa_history.csv',
  scope: 'All of 2018, the 60 highest-rated teams in the file',
  shape: '[{ team, points: [{ match, value }] }] one row per team, matches in the order played',
  read: 'Every line is one team’s rating after each match of the season. Grey lines are context; the coloured ones finished highest.',
  adapt: 'Any rating that updates match by match works. Set SHOW to highlight your own team or your next opponents.',
}

const SHOW = 4
const COLORS = [C.s1, C.s2, C.s3, C.s4]

export function prepare({ epa_history }) {
  const teams = [...groupBy(epa_history, 'team')].map(([team, g]) => ({ team, points: g.map((r) => ({ match: r.seq, value: r.epa })), last: g.at(-1).epa }))
  return top(teams.filter((t) => t.points.length >= 20), 60, 'last')
}

export function draw(el, rows) {
  const f = frame(el, { height: 420, margin: { top: 24, right: 30 } })
  const longest = d3.max(rows, (d) => d.points.length), values = rows.flatMap((d) => d.points.map((p) => p.value))
  const x = d3.scaleLinear([1, longest], [0, f.w]), y = d3.scaleLinear([Math.min(0, quantile(values, 0.001)), d3.max(values)], [f.h, 0]).nice()
  const line = d3.line((p) => x(p.match), (p) => y(p.value)).curve(d3.curveMonotoneX)

  xAxis(f, x, { label: 'Matches played this season' })
  yAxis(f, y, { label: 'Points added per match (EPA)' })
  f.g.append('g').attr('fill', 'none').selectAll('path').data(rows.slice(SHOW)).join('path')
    .attr('d', (d) => line(d.points)).attr('stroke', C.muted).attr('stroke-width', 1).attr('opacity', 0.55)
  const lead = rows.slice(0, SHOW).map((d, i) => ({ ...d, color: COLORS[i], at: new Map(d.points.map((p) => [p.match, p.value])) }))
  f.g.append('g').attr('fill', 'none').attr('stroke-linejoin', 'round').selectAll('path').data(lead).join('path')
    .attr('d', (d) => line(d.points)).attr('stroke', (d) => d.color).attr('stroke-width', 2)

  // teams play different numbers of matches, so each name sits where its own line ends
  const endX = (d) => x(d.points.at(-1).match), endY = (d) => y(d.points.at(-1).value)
  f.g.append('g').selectAll('circle').data(lead).join('circle')
    .attr('cx', endX).attr('cy', endY).attr('r', 4).attr('fill', (d) => d.color).attr('stroke', C.surface).attr('stroke-width', 2)
  labelPoints(f, lead, { x: endX, y: endY, r: 4, text: (d) => d.team, cls: 'strong' })
  crosshair(f, { xs: d3.range(1, longest + 1), x, dots: (m) => lead.map((d) => ({ y: y(d.at.get(m)), color: d.color })) },
    (m) => ({ title: `After match ${m}`, rows: lead.filter((d) => d.at.has(m)).map((d) => [String(d.team), fmt.one(d.at.get(m)), d.color]) }))
}

export function takeaway(rows) {
  const growth = (d) => d.points.at(-1).value - d.points[0].value
  const lead = rows[0], most = d3.greatest(rows.slice(0, SHOW), growth)
  return `${lead.team} finished highest at ${fmt.one(lead.last)} points a match. Of the top ${SHOW}, ${most.team} gained the most over the season: ${fmt.signed(growth(most))}.`
}
