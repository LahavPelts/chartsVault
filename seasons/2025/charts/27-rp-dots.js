import { d3, frame, legend, roomFor, tip, cat, C } from '../../../lib/vault.js'
import { groupBy, robotRows, sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2025-27',
  title: 'How did each team earn its ranking points?',
  question: 'Did the best-ranked teams get there by winning, or by collecting bonuses?',
  form: 'Ranking point dot matrix',
  family: 'composition',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Israel district championship 2025, the 12 best-ranked teams, 10 qualification matches each',
  shape: '[{ team, name, rank, matches, points: { Win: 24, ... }, total }] one row per team, in ranking order',
  read: 'One full dot is one ranking point; the points decide the ranking. A win gives 3, a tie 1, and three bonuses give 1 each: auto (all robots leave the line and one coral is scored), coral (normally 5 on every level) and barge (14 points from climbing and parking). Empty dots are points the team could have earned but did not.',
  adapt: 'Write next season’s ranking points in SOURCES as [name, points for one match, most points for one match].',
}

const EVENT = '2025iscmp', SHOW = 12
const SOURCES = [
  ['Win', (r) => ({ W: 3, T: 1, L: 0 }[r.result]), 3],
  ['Auto bonus', (r) => r.rp1, 1],
  ['Coral bonus', (r) => r.rp2, 1],
  ['Barge bonus', (r) => r.rp3, 1],
]

export function prepare({ matches, teams }) {
  const played = groupBy(robotRows(matches.filter((m) => m.event === EVENT && m.level === 'qm')), 'team')
  return sortBy(teams.filter((t) => t.event === EVENT), 'rank').slice(0, SHOW).map((t) => {
    const g = played.get(t.team), points = Object.fromEntries(SOURCES.map(([name, f]) => [name, d3.sum(g, f)]))
    return { team: t.team, name: t.name, rank: t.rank, matches: g.length, points, total: d3.sum(Object.values(points)) }
  })
}

export function draw(el, rows) {
  const names = Object.keys(rows[0].points), color = cat(names), narrow = (el.clientWidth || 720) < 560, most = d3.max(rows, (d) => d.matches)
  const row = narrow ? 44 : 34, left = roomFor(rows.map((d) => d.team)),
    f = frame(el, { height: 26 + rows.length * row, margin: { top: 24, left, right: narrow ? 26 : 32, bottom: 2 } })
  // blocks side by side; on a phone the bonuses move to a second line under the wins
  const blocks = SOURCES.map(([name, , max], i) => ({ name, size: max * most, line: narrow && i ? 1 : 0 }))
  const inLine = d3.rollups(blocks, (g) => [d3.sum(g, (b) => b.size), g.length - 1], (b) => b.line), space = narrow ? 8 : 12,
    pitch = d3.min(inLine, ([, [n, gaps]]) => (f.w - gaps * space) / n)
  for (const [i, b] of blocks.entries()) { const before = blocks[i - 1]; b.x = before && before.line === b.line ? before.x + before.size * pitch + space : 0 }
  const r = Math.min(4.6, pitch / 2 - 0.6)

  if (narrow) legend(f, names.map((name) => ({ label: name === 'Win' ? 'Win or tie' : name, color: color(name), shape: 'dot' })))
  if (!narrow) f.g.append('g').selectAll('text').data(blocks).join('text').attr('class', 'soft').attr('x', (b) => b.x + 1).attr('y', -8)
    .text((b) => (b.name === 'Win' ? 'Wins (3 points each)' : b.name))
  f.g.append('text').attr('class', 'soft').attr('x', f.w + f.margin.right - 1).attr('y', -8).attr('text-anchor', 'end').text('Total')
  const teams = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(0,${i * row})`)
  teams.append('line').attr('x1', -left).attr('x2', f.w + f.margin.right).attr('stroke', C.grid)
  teams.append('text').attr('class', 'strong').attr('x', -8).attr('y', row / 2 + 4).attr('text-anchor', 'end').text((d) => d.team)
  teams.append('text').attr('class', 'strong').attr('x', f.w + f.margin.right - 2).attr('y', row / 2 + 4).attr('text-anchor', 'end').style('font-size', '13px')
    .text((d) => d.total)
  teams.append('g').selectAll('circle').data((d) => blocks.flatMap((b) => d3.range(b.size).map((k) => ({ b, k, on: k < d.points[b.name] })))).join('circle')
    .attr('cx', (q) => q.b.x + (q.k + 0.5) * pitch).attr('cy', (q) => (narrow ? 14 + q.b.line * 16 : row / 2)).attr('r', (q) => (q.on ? r : r - 0.6))
    .attr('fill', (q) => (q.on ? color(q.b.name) : C.surface)).attr('stroke', (q) => (q.on ? null : C.muted)).attr('stroke-width', 1)
  const cover = teams.append('rect').attr('x', -left).attr('width', f.w + left + f.margin.right).attr('height', row).attr('fill', 'transparent')
  tip(cover, (d) => ({
    title: `${d.rank}. ${d.team} ${d.name}`,
    rows: [...names.map((name) => [name === 'Win' ? 'Wins and ties' : name, d.points[name], color(name)]), ['Total', `${d.total} of ${6 * d.matches}`]],
  }))
}

export function takeaway(rows) {
  const [first] = rows, bonuses = (d) => d.total - d.points.Win, rich = d3.greatest(rows, bonuses), same = rows.filter((d) => d.points.Win === first.points.Win),
    last = same.at(-1)
  const share = d3.sum(rows, bonuses) / d3.sum(rows, (d) => d.total)
  const compare = last === first ? `${first.team} won the ranking with ${first.total} points.` : `${same.length} of these teams got ${first.points.Win} points from wins, but finished between rank ${first.rank} and rank ${last.rank}: bonuses made the difference, ${bonuses(first)} for ${first.team} and ${bonuses(last)} for ${last.team}.`
  return `${compare} Bonuses are ${d3.format('.0%')(share)} of all points here, and ${rich.team} has the most: ${bonuses(rich)}.`
}
