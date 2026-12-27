import { d3, frame, xAxis, rampLegend, tip, seq, inkOn, C, fmt } from '../../../lib/vault.js'
import { groupBy, robotRows, sortBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2024-06',
  title: 'How soon does the ranking settle?',
  question: 'After how many matches can we trust the ranking to show the final top 8?',
  form: 'Rank stability heat map',
  family: 'ranking',
  data: 'matches.csv',
  scope: 'Israel district event 1, 2024, all 31 teams, qualification matches, official results',
  shape: '[{ place, team, ranks: [5, 3, ...] }] one row per team in final order; ranks after its 1st, 2nd, ... match',
  read: 'One line is one team, in the final order. Each cell is its rank after that many matches, with the strongest colour for the top. A line that keeps one colour settled early. Ranks are calculated from ranking points per match; ties go to the higher average score without fouls.',
  adapt: 'Change EVENT and the ranking points in POINTS. If your event publishes more tie-breakers, add them to better().',
}

const EVENT = '2024isde1'
const TOP = 8   // sure to be in the playoffs, most of them as captains
const POINTS = (m) => ({ W: 2, T: 1, L: 0 })[m.result] + m.rp1 + m.rp2
const better = (a, b) => b.points - a.points || b.score - a.score

export function prepare({ matches }) {
  const teams = [...groupBy(robotRows(sortBy(matches.filter((m) => m.event === EVENT && m.level === 'qm'), 'num')), 'team')]
  const rounds = d3.range(1, d3.min(teams, ([, g]) => g.length) + 1)
  const ranks = rounds.map((n) => new Map(teams
    .map(([team, g]) => ({ team, points: mean(g.slice(0, n).map(POINTS)), score: mean(g.slice(0, n).map((m) => m.score - m.foul)) }))
    .sort(better).map((d, i) => [d.team, i + 1])))
  return teams.map(([team]) => ({ place: ranks.at(-1).get(team), team, ranks: ranks.map((r) => r.get(team)) })).sort((a, b) => a.place - b.place)
}

export function draw(el, rows) {
  const n = rows.length, f = frame(el, { height: 26 + n * 16 + 44, margin: { top: 6, left: 74, right: 6 } })
  const x = d3.scaleBand(d3.range(1, rows[0].ranks.length + 1), [0, f.w]), y = d3.scaleBand(rows.map((d) => d.place), [0, f.h])
  const color = seq([1, n]), fill = (rank) => color(n + 1 - rank)

  rampLegend(f, color, { label: 'Rank at that moment', format: (v) => fmt.nth(n + 1 - v) })
  xAxis(f, x, { label: 'Matches each team has played' }).select('.domain').remove()
  f.g.append('g').selectAll('text').data(rows).join('text').attr('x', -10).attr('text-anchor', 'end').attr('y', (d) => y(d.place) + y.bandwidth() / 2 + 4)
    .attr('class', (d) => (d.place <= TOP ? 'strong' : 'soft')).text((d) => fmt.nth(d.place) + (d.place <= TOP ? `\u2002${d.team}` : ''))

  const cells = f.g.append('g').selectAll('rect').data(rows.flatMap((d) => d.ranks.map((rank, i) => ({ ...d, rank, after: i + 1 })))).join('rect')
    .attr('x', (c) => x(c.after) + 0.5).attr('y', (c) => y(c.place) + 0.5).attr('width', x.bandwidth() - 1).attr('height', y.bandwidth() - 1).attr('fill', (c) => fill(c.rank))
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(cells.data()).join('text').attr('text-anchor', 'middle').style('font-size', '10px')
    .attr('x', (c) => x(c.after) + x.bandwidth() / 2).attr('y', (c) => y(c.place) + y.bandwidth() / 2 + 3.5).style('fill', (c) => inkOn(fill(c.rank))).text((c) => c.rank)
  f.g.append('line').attr('x1', -70).attr('x2', f.w).attr('y1', y(TOP + 1)).attr('y2', y(TOP + 1)).attr('stroke', C.ink).attr('stroke-width', 2)
  tip(cells, (c) => ({ title: c.place <= TOP ? `Team ${c.team}` : `Team that finished ${fmt.nth(c.place)}`, rows: [[`Rank after ${c.after} match${c.after > 1 ? 'es' : ''}`, fmt.nth(c.rank)], ['Final rank', fmt.nth(c.place)]] }))
}

export function takeaway(rows) {
  const leaders = rows.slice(0, TOP), last = rows[0].ranks.length, there = d3.range(last).map((i) => leaders.filter((d) => d.ranks[i] <= TOP).length)
  const half = Math.floor(last / 2), settled = d3.range(last).find((i) => there.slice(i).every((n) => n >= TOP - 1)) + 1
  return `After ${half} of ${last} matches, ${there[half - 1]} of the final top ${TOP} were already there, and one match before the end ${there[last - 2]}. ${settled === last ? 'The last places were decided only in the final match.' : `From match ${settled} on, at least ${TOP - 1} of them stayed there.`}`
}
