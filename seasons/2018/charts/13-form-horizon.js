import { d3, frame, xAxis, rampLegend, crosshair, diverge, roomFor, C, fmt } from '../../../lib/vault.js'
import { groupBy, top } from '../../../lib/data.js'

export const meta = {
  id: '2018-13',
  title: 'Who was on the rise, and when?',
  question: 'In which part of the season did each top team improve, and when did it stand still?',
  form: 'Horizon chart',
  family: 'time',
  data: ['epa_history.csv', 'season_teams.csv'],
  scope: 'The 12 highest-rated teams in the 2018 file, from match 21 of their season on',
  shape: '[{ team, name, points: [{ match, change }] }] one row per team, highest final rating first',
  read: 'The number behind each strip is how much a team’s rating (EPA, points it adds per match) changed over its last 10 matches. When a hill is too tall for its strip, the top is cut off and laid over it in a stronger colour. Teal is a rise and orange is a drop. The first 20 matches are left out: a rating starts as a guess and always moves fast at first.',
  adapt: 'Works for any number with a natural zero. LOOKBACK is how many matches back you compare; SETTLE is how many early matches to ignore; TEAMS is the number of strips.',
}

const TEAMS = 12, LOOKBACK = 10
const SETTLE = 10   // a rating needs about this many matches to leave its starting guess behind
const BANDS = 4   // matches the four colour steps on each side of the middle

export function prepare({ epa_history, season_teams }) {
  const names = new Map(season_teams.map((t) => [t.team, t.name]))
  const teams = [...groupBy(epa_history, 'team')].map(([team, g]) => ({ team, name: names.get(team) ?? '', last: g.at(-1).epa, points: g.slice(SETTLE + LOOKBACK).map((r, i) => ({ match: r.seq, change: r.epa - g[SETTLE + i].epa })) }))
  return top(teams, TEAMS, 'last')
}

export function draw(el, rows) {
  const phone = (el.clientWidth || 720) < 500, label = (d) => (phone ? String(d.team) : `${d.team} ${d.name}`), rowH = 28
  const f = frame(el, { height: rows.length * rowH + 48, margin: { top: 2, right: 14, left: roomFor(rows.map(label), { size: 12, pad: 14, max: 190 }) } })
  const biggest = d3.max(rows.flatMap((d) => d.points), (p) => Math.abs(p.change)), step = Math.ceil(biggest / BANDS), limit = step * BANDS
  const color = diverge([-limit, 0, limit]), last = d3.max(rows, (d) => d.points.at(-1).match)
  const x = d3.scaleLinear([rows[0].points[0].match, last], [0, f.w]), H = rowH - 3, y = d3.scaleLinear([0, step], [H, 0]).clamp(true)

  rampLegend(f, color, { label: phone ? 'Change' : `Rating change over ${LOOKBACK} matches`, format: (v) => fmt.signed(v, 0) })
  xAxis(f, x, { label: 'Matches played this season' })
  const strip = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(0,${i * rowH})`)
  strip.append('rect').attr('width', (d) => x(d.points.at(-1).match)).attr('height', H).attr('fill', C.faint)
  strip.append('text').attr('x', -10).attr('y', H / 2 + 4).attr('text-anchor', 'end').text(label)

  // one layer per colour step: each shows only the slice of the hill that lies inside its own band
  const layers = d3.range(BANDS).flatMap((b) => [1, -1].map((sign) => ({ b, sign })))
  strip.selectAll('path').data((d) => layers.filter(({ b, sign }) => d.points.some((p) => p.change * sign > b * step)).map((l) => ({ ...l, points: d.points }))).join('path')
    .attr('d', ({ b, sign, points }) => d3.area((p) => x(p.match), H, (p) => y(p.change * sign - b * step))(points))
    .attr('fill', ({ b, sign }) => color.range()[4 + sign * (b + 1)])

  const teams = rows.map((d) => ({ team: String(d.team), at: new Map(d.points.map((p) => [p.match, p.change])) }))
  crosshair(f, { xs: d3.range(rows[0].points[0].match, last + 1), x }, (m) => ({ title: `After match ${m}, last ${LOOKBACK} matches`, rows: teams.filter((d) => d.at.has(m)).map((d) => [d.team, fmt.signed(d.at.get(m)), color(d.at.get(m))]) }))
}

export function takeaway(rows) {
  const peak = (d) => d3.greatest(d.points, (p) => p.change), best = d3.greatest(rows, (d) => peak(d).change), all = rows.flatMap((d) => d.points)
  return `${best.team} had the steepest climb: ${fmt.signed(peak(best).change, 0)} points in the ${LOOKBACK} matches up to match ${peak(best).match}. Even the best teams slip: in ${fmt.pct(all.filter((p) => p.change < 0).length / all.length)} of these moments a rating was lower than ${LOOKBACK} matches before.`
}
