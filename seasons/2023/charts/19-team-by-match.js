import { d3, frame, rampLegend, roomFor, tip, seq, inkOn, C, fmt } from '../../../lib/vault.js'
import { groupBy, robotRows, sortBy, top, uniqueBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2023-19',
  title: 'Which top robots score in every match?',
  question: 'How many pieces did each of the best robots place in each of its matches?',
  form: 'Team-by-match heat map',
  family: 'time',
  data: ['scouting_phoenix5654.csv', 'matches.csv'],
  scope: 'Israel district championship 2023, the 20 best scorers of 45 robots, qualification matches',
  shape: '[{ team, average, cells: [{ nth, match, pieces }] }] one row per robot, best first, pieces is null when nobody scouted it',
  read: 'Each row is a robot and each square is one of its matches, from its first to its last. The number is how many cones and cubes it placed, auto and teleop together. Look along a row: an even colour means a steady robot. An empty square with a line means the scouts missed that match. Scouts counted about 7% fewer pieces here than the official score.',
  adapt: 'Works for any number per robot per match. Change EVENT, SHOW and pieces in prepare().',
}

const EVENT = '2023iscmp'
const SHOW = 20

export function prepare({ scouting_phoenix5654, matches }) {
  const seen = uniqueBy(scouting_phoenix5654.filter((r) => r.event === EVENT), (r) => `${r.match}|${r.team}`)
  const pieces = new Map(seen.map((r) => [`${r.match}|${r.team}`, r.auto_pieces + r.tele_pieces]))
  // the official schedule tells us which matches a robot played, so missing scouting stays visible
  const schedule = sortBy(robotRows(matches.filter((r) => r.event === EVENT && r.level === 'qm')), 'num')
  const rows = [...groupBy(schedule, 'team')].map(([team, g]) => {
    const cells = g.map((r, i) => ({ nth: i + 1, match: r.num, pieces: pieces.get(`${r.match}|${team}`) ?? null }))
    return { team, average: mean(cells.map((c) => c.pieces)), cells }
  })
  return top(rows, SHOW, 'average')
}

export function draw(el, rows) {
  const longest = d3.max(rows, (d) => d.cells.length)
  const f = frame(el, { height: 34 + rows.length * 23 + 34, margin: { top: 22, left: roomFor(rows.map((d) => d.team)), right: 52, bottom: 34 } })
  const x = d3.scaleBand(d3.range(1, longest + 1), [0, f.w]), y = d3.scaleBand(rows.map((d) => d.team), [0, f.h])
  const color = seq([0, d3.max(rows, (d) => d3.max(d.cells, (c) => c.pieces ?? 0))])
  const middle = (band, v) => band(v) + band.bandwidth() / 2

  rampLegend(f, color, { label: 'Pieces placed' })
  const cells = rows.flatMap((d) => d.cells.map((c) => ({ ...c, team: d.team })))
  const box = f.g.append('g').selectAll('g').data(cells).join('g').attr('transform', (c) => `translate(${x(c.nth) + 1},${y(c.team) + 1})`)
  box.append('rect').attr('width', x.bandwidth() - 2).attr('height', y.bandwidth() - 2).attr('rx', 2)
    .attr('fill', (c) => (c.pieces === null ? C.surface : color(c.pieces))).attr('stroke', (c) => (c.pieces === null ? C.grid : 'none'))
  box.filter((c) => c.pieces === null).append('line').attr('x1', 5).attr('x2', x.bandwidth() - 7).attr('y1', y.bandwidth() / 2 - 1)
    .attr('y2', y.bandwidth() / 2 - 1).attr('stroke', C.axis)
  box.filter((c) => c.pieces !== null).append('text').attr('x', x.bandwidth() / 2 - 1).attr('y', y.bandwidth() / 2 + 3).attr('text-anchor', 'middle')
    .style('fill', (c) => inkOn(color(c.pieces))).text((c) => c.pieces)

  const words = (data, cls, px, py, anchor, text) => f.g.append('g').selectAll('text').data(data).join('text').attr('class', cls).attr('x', px).attr('y', py)
    .attr('text-anchor', anchor).text(text)
  words(rows, 'strong', -8, (d) => middle(y, d.team) + 4, 'end', (d) => d.team)
  words(rows, 'strong', f.w + 44, (d) => middle(y, d.team) + 4, 'end', (d) => fmt.one(d.average))
  words(['average'], 'soft', f.w + 44, -8, 'end', String)
  words(x.domain(), 'soft', (n) => middle(x, n), -8, 'middle', String)
  words(['Match of this robot, in the order played'], 'soft', f.w, f.h + 20, 'end', String)
  tip(box, (c) => ({ title: `Team ${c.team}, qualification ${c.match}`, rows: [['Pieces', c.pieces ?? 'not scouted']] }), { focus: false })
}

const names = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : `${list[0]}`)

export function takeaway(rows) {
  const lowest = (d) => d3.min(d.cells, (c) => c.pieces ?? Infinity), lead = rows[0]
  const floor = d3.max(rows, lowest), steady = rows.filter((d) => lowest(d) === floor)
  const dips = rows.filter((d) => lowest(d) <= 2).length
  return `${lead.team} places the most, ${fmt.one(lead.average)} pieces per match. ${names(steady.map((d) => d.team))} never placed fewer than ${floor} in a scouted match. In contrast, ${dips} of these ${rows.length} robots had at least one match with 2 or fewer.`
}
