import { d3, frame, xAxis, yAxis, legend, nearest, C, fmt } from '../../../lib/vault.js'
import { median, random } from '../../../lib/stats.js'

export const meta = {
  id: '2022-16',
  title: 'Are teams that play more also stronger?',
  question: 'How does the strength of a team go together with the number of matches it played?',
  form: 'Log-log scatter',
  family: 'relationship',
  data: 'season_teams.csv',
  scope: 'The whole world in 2022, every team rated at least 1 point, about 3,000 teams',
  shape: '[{ team, name, matches, epa }] one row per team',
  read: 'Each dot is a team. EPA is an official-score rating: the points a team adds to its alliance per match. On both axes the same step always means the same multiplication, so 10 to 20 is as wide as 20 to 40. The line joins the middle team of each group. Dots are moved sideways by less than half a match so they do not hide each other.',
  adapt: 'Use two log scales when both numbers run from small to huge and you care about "times as much". Neither may be zero or below.',
}

const MIN_EPA = 1
const GROUPS = [8, 11, 14, 20, 28, 40, 56, Infinity]   // matches played, from one step up to the next

export function prepare({ season_teams }) {
  return season_teams.map((t) => ({ team: t.team, name: t.name, matches: t.wins + t.losses + t.ties, epa: t.epa })).filter((t) => t.epa >= MIN_EPA)
}

const groups = (rows) => d3.pairs(GROUPS).map(([from, to]) => {
  const g = rows.filter((d) => d.matches >= from && d.matches < to)
  return { from, to, teams: g.length, matches: median(g.map((d) => d.matches)), epa: median(g.map((d) => d.epa)) }
}).filter((g) => g.teams)

export function draw(el, rows) {
  const f = frame(el, { height: 460, margin: { top: 24, right: 24 } }), narrow = f.w < 500
  const x = d3.scaleLog([d3.min(rows, (d) => d.matches) - 0.5, d3.max(rows, (d) => d.matches) + 1], [0, f.w]), y = d3.scaleLog([MIN_EPA, d3.max(rows, (d) => d.epa) * 1.05], [f.h, 0])
  const rng = random(16), dots = rows.map((d) => ({ ...d, x: x(d.matches + (rng() - 0.5) * 0.8) })), mid = groups(rows)

  legend(f, [{ label: 'One team', color: C.s1, shape: 'dot' }, { label: 'Middle team (median) of teams with a similar number of matches', color: C.ink, shape: 'line' }])
  xAxis(f, x, { label: 'Matches played in the season', grid: true, values: [10, 15, 20, 30, 40, 60, 90], format: fmt.int })
  yAxis(f, y, { label: 'Points added per match (EPA)', values: [1, 2, 5, 10, 20, 50], format: fmt.int })
  f.g.append('g').attr('fill', C.s1).attr('fill-opacity', 0.38).selectAll('circle').data(dots).join('circle')
    .attr('cx', (d) => d.x).attr('cy', (d) => y(d.epa)).attr('r', narrow ? 1.7 : 2.4)
  f.g.append('path').attr('d', d3.line((d) => x(d.matches), (d) => y(d.epa))(mid)).attr('fill', 'none').attr('stroke', C.surface).attr('stroke-width', 6)
  f.g.append('path').attr('d', d3.line((d) => x(d.matches), (d) => y(d.epa))(mid)).attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 2.5)
  f.g.append('g').selectAll('circle').data(mid).join('circle').attr('cx', (d) => x(d.matches)).attr('cy', (d) => y(d.epa)).attr('r', 4.5).attr('fill', C.ink).attr('stroke', C.surface).attr('stroke-width', 2)
  f.g.append('g').selectAll('text').data(narrow ? [mid[0], mid.at(-1)] : mid).join('text').attr('class', 'halo strong').attr('text-anchor', 'middle')
    .attr('x', (d) => x(d.matches)).attr('y', (d) => y(d.epa) - 11).style('font-size', '12px').text((d) => fmt.int(d.epa))
  nearest(f, dots, { x: (d) => d.x, y: (d) => y(d.epa), r: 3, reach: 25 }, (d) => ({ title: `${d.team} ${d.name}`, rows: [['Matches', d.matches], ['EPA', fmt.one(d.epa)]] }))
}

export function takeaway(rows) {
  const mid = groups(rows), a = mid[0], b = mid.at(-1)
  return `The middle team with ${a.from} to ${a.to - 1} matches adds ${fmt.int(a.epa)} points, with ${b.from} or more it adds ${fmt.int(b.epa)}: ${fmt.one(b.epa / a.epa)} times as much. Practice helps, but it also works backwards, because strong teams stay in longer and qualify for more events.`
}
