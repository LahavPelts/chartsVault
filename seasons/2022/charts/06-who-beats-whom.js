import { d3, frame, rampLegend, tip, diverge, inkOn, fmt } from '../../../lib/vault.js'
import { groupBy, top, sortBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2022-06',
  title: 'If two top robots compare matches, who wins?',
  question: 'How often does one robot have a better match than another, and which pairs are too close to call?',
  form: 'Pairwise comparison matrix',
  family: 'ranking',
  data: 'scouting_wildstang.csv',
  scope: 'Newton division 2022, the 12 robots that scored the most points, 10 matches each',
  shape: '[{ row, col, share, average }] one row per pair of robots; share is how often row beats col, average is row against all the others',
  read: 'Take one match of the robot on the left and one match of the robot on top, and see who scored more points. The number is the percent of all such pairs that the robot on the left wins; a tie counts as half. '
    + 'Green means it wins more often, orange means it loses more often, grey is a coin flip. Points are balls and climb of that one robot, counted by scouts.',
  adapt: 'Any number per robot and match works. Change points and SHOW; more than 14 robots gets hard to read.',
}

const EVENT = '2022new', SHOW = 12
const points = (r) => r.auto_cargo_points + r.teleop_cargo_points + r.climb_points
const wins = (a, b) => mean(d3.cross(a, b, (p, q) => (p > q ? 1 : p === q ? 0.5 : 0)))

export function prepare({ scouting_wildstang }) {
  const robots = [...groupBy(scouting_wildstang.filter((r) => r.event === EVENT), 'team')].map(([team, g]) => ({ team, scores: g.map(points) }))
  const best = top(robots, SHOW, (d) => mean(d.scores)), rest = (d) => best.filter((q) => q !== d)
  const sorted = sortBy(best.map((d) => ({ ...d, average: mean(rest(d).map((q) => wins(d.scores, q.scores))) })), 'average', 'desc')
  return sorted.flatMap((a) => sorted.filter((b) => b !== a).map((b) => ({ row: a.team, col: b.team, share: wins(a.scores, b.scores), average: a.average })))
}

export function draw(el, rows) {
  const teams = [...new Set(rows.map((d) => d.row))], small = (el.clientWidth || 720) < 520
  const f = frame(el, { height: (small ? 30 : 38) * teams.length + (small ? 38 : 30), margin: { top: small ? 34 : 26, left: small ? 34 : 48, right: small ? 34 : 86, bottom: 4 } })
  const x = d3.scaleBand(teams, [0, f.w]).padding(0.05), y = d3.scaleBand(teams, [0, f.h]).padding(0.07), color = diverge([0, 0.5, 1])
  const size = small ? '10px' : '12px', mid = y.bandwidth() / 2 + 4

  rampLegend(f, color, { label: small ? 'Left robot wins' : 'Robot on the left has the better match', format: fmt.pct })
  const text = (g, data) => g.append('g').selectAll('text').data(data).join('text').style('font-size', size)
  text(f.g, teams).attr('x', -7).attr('y', (t) => y(t) + mid).attr('text-anchor', 'end').attr('class', 'strong').text((t) => t)
  text(f.g, teams).attr('transform', (t) => (small ? `translate(${x(t) + 9},-6) rotate(-50)` : `translate(${x(t) + x.bandwidth() / 2},-8)`)).attr('text-anchor', small ? 'start' : 'middle').text((t) => t)

  const cells = f.g.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.col)).attr('y', (d) => y(d.row))
    .attr('width', x.bandwidth()).attr('height', y.bandwidth()).attr('rx', 2).attr('fill', (d) => color(d.share))
  text(f.g, rows).attr('x', (d) => x(d.col) + x.bandwidth() / 2).attr('y', (d) => y(d.row) + mid).attr('text-anchor', 'middle').style('fill', (d) => inkOn(color(d.share)))
    .style('pointer-events', 'none').text((d) => Math.round(100 * d.share))
  f.g.append('text').attr('class', 'soft').attr('x', f.w + (small ? 30 : 12)).attr('y', -8).attr('text-anchor', small ? 'end' : 'start').style('font-size', size).text(small ? 'All' : 'Against all')
  text(f.g, teams).attr('x', f.w + (small ? 30 : 12)).attr('y', (t) => y(t) + mid).attr('text-anchor', small ? 'end' : 'start').attr('class', 'strong')
    .text((t) => fmt.pct(rows.find((d) => d.row === t).average))
  tip(cells, (d) => ({ title: `${d.row} against ${d.col}`, rows: [[`${d.row} scores more`, fmt.pct(d.share), color(d.share)], [`${d.col} scores more`, fmt.pct(1 - d.share), color(1 - d.share)]] }), { focus: false })
}

export function takeaway(rows) {
  const order = d3.rollups(rows, (g) => g[0].average, (d) => d.row), [[first, a], [second]] = order, duel = rows.find((d) => d.row === first && d.col === second)
  const close = rows.filter((d) => d.row < d.col && Math.abs(d.share - 0.5) <= 0.1).length
  return `${first} has the better match in ${fmt.pct(a)} of all comparisons, but only ${fmt.pct(duel.share)} against ${second}. ${close} of the ${rows.length / 2} pairs are nearly a coin flip, between 40% and 60%.`
}
