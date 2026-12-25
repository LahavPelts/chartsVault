import { d3, frame, tip, cat, roomFor, C, fmt } from '../../../lib/vault.js'
import { groupBy, top, uniqueBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2023-03',
  title: 'Which robot scores which piece where?',
  question: 'Does a robot place cones or cubes, and on which row of the grid?',
  form: 'Dot matrix table',
  family: 'comparison',
  data: 'scouting_phoenix5654.csv',
  scope: 'Israel 2023, all four scouted events together, the 16 robots with the most pieces per match',
  shape: '[{ team, matches, total, cells: [{ piece, row, value }] }] one row per robot, most pieces first',
  read: 'Each line is a robot and each column is one place on the grid. The area of a dot is the number of pieces per match, auto and teleop together. A line with one big dot is a specialist, a line with many middle-sized dots is flexible. The number belongs to the robot’s favourite place. Scouts counted the pieces and missed about 1 in 15.',
  adapt: 'Works for any robots by places table: reef levels, shooting spots, pickup places. Change PIECES and ROWS to the new column names and lower MIN_MATCHES for a single event.',
}

const SHOW = 16, MIN_MATCHES = 12   // robots with fewer matches are left out, their averages jump around too much
const PIECES = { Cone: 'cones', Cube: 'cubes' }
const ROWS = { Low: 'low', Middle: 'mid', Top: 'high' }
const report = (r) => (r.match ? `${r.event} ${r.match} ${r.team}` : r)   // some robots were scouted twice in one match, the last report counts

export function prepare({ scouting_phoenix5654 }) {
  const played = uniqueBy(scouting_phoenix5654.filter((r) => r.team_matches_schedule !== 0 && r.role !== 'no_show'), report, 'last')
  const robots = [...groupBy(played, 'team')].map(([team, g]) => {
    const cells = Object.entries(PIECES).flatMap(([piece, p]) => Object.entries(ROWS).map(([row, r]) => ({ piece, row, value: mean(g.map((m) => m[`auto_${r}_${p}`] + m[`tele_${r}_${p}`])) })))
    return { team, matches: g.length, total: d3.sum(cells, (c) => c.value), cells }
  })
  return top(robots.filter((d) => d.matches >= MIN_MATCHES), SHOW, 'total')
}

export function draw(el, rows) {
  const names = Object.keys(PIECES), levels = Object.keys(ROWS), color = cat(names), step = 27
  const f = frame(el, { height: rows.length * step + 96, margin: { top: 46, bottom: 50, left: roomFor(rows.map((d) => d.team)), right: 46 } })
  const gap = f.w < 400 ? 10 : 26, wide = (f.w - gap) / 6
  const x = (c) => (names.indexOf(c.piece) * 3 + levels.indexOf(c.row) + 0.5) * wide + names.indexOf(c.piece) * gap
  const y = d3.scaleBand(rows.map((d) => d.team), [0, f.h]), mid = (d) => y(d.team) + step / 2
  const r = d3.scaleSqrt([0, d3.max(rows, (d) => d3.max(d.cells, (c) => c.value))], [0, 14])

  f.g.append('g').selectAll('line').data([...rows.map((d) => y(d.team)), f.h]).join('line').attr('x1', -f.margin.left).attr('x2', f.w + f.margin.right).attr('y1', (d) => d).attr('y2', (d) => d).attr('stroke', C.grid)
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong').attr('x', -f.margin.left + 2).attr('y', (d) => mid(d) + 4).text((d) => d.team)
  f.g.append('g').selectAll('text').data(rows).join('text').attr('x', f.w + f.margin.right - 4).attr('y', (d) => mid(d) + 4).attr('text-anchor', 'end').text((d) => fmt.one(d.total))

  f.g.append('text').attr('class', 'soft').attr('x', f.w + f.margin.right - 4).attr('y', -9).attr('text-anchor', 'end').text('Total')
  f.g.append('g').selectAll('text').data(rows[0].cells).join('text').attr('class', 'soft').attr('x', x).attr('y', -9).attr('text-anchor', 'middle').text((c) => c.row)
  f.g.append('g').selectAll('text').data(names).join('text').attr('class', 'strong').attr('text-anchor', 'middle').style('font-size', '13px')
    .attr('x', (n) => x({ piece: n, row: levels[1] })).attr('y', -28).text((n) => `${n}s`)

  const cells = rows.flatMap((d) => d.cells.map((c) => ({ ...c, d, best: c.value === d3.max(d.cells, (q) => q.value) })))
  const marks = f.g.append('g').selectAll('g').data(cells).join('g').attr('transform', (c) => `translate(${x(c)},${mid(c.d)})`)
  marks.append('rect').attr('x', -wide / 2).attr('y', -step / 2 + 1).attr('width', wide).attr('height', step - 2).attr('fill', 'transparent')
  marks.append('circle').attr('r', (c) => Math.max(1.5, r(c.value))).attr('fill', (c) => (c.value < 0.05 ? C.muted : color(c.piece)))
  marks.filter((c) => c.best).append('text').attr('class', 'strong halo').attr('x', (c) => r(c.value) + 4).attr('y', 4).text((c) => fmt.one(c.value))
  tip(marks, (c) => ({ title: `Team ${c.d.team}: ${c.piece.toLowerCase()}s, ${c.row.toLowerCase()} row`,
    rows: [['Pieces per match', fmt.one(c.value), color(c.piece)], ['Share of its pieces', fmt.pct(c.value / c.d.total)], ['Matches', c.d.matches]] }))

  const key = f.g.append('g').attr('transform', `translate(0,${f.h + 28})`).selectAll('g').data([0.5, 1, 2, 4]).join('g').attr('transform', (v, i) => `translate(${84 + i * 52},0)`)
  key.append('circle').attr('r', r).attr('fill', 'none').attr('stroke', C.ink2)
  key.append('text').attr('class', 'soft').attr('x', (v) => r(v) + 4).attr('y', 4).text((v) => v)
  f.g.append('text').attr('class', 'soft').attr('x', 66).attr('y', f.h + 32).attr('text-anchor', 'end').text('Pieces per match')
}

export function takeaway(rows) {
  const favourite = (d) => d3.greatest(d.cells, (c) => c.value), topCones = rows.filter((d) => favourite(d).piece === 'Cone' && favourite(d).row === 'Top').length
  const pure = d3.greatest(rows, (d) => favourite(d).value / d.total), f = favourite(pure)
  return `Cones on the top row are the favourite of ${topCones} of these ${rows.length} robots. ${pure.team} is the clearest specialist: ${fmt.pct(f.value / pure.total)} of its pieces are ${f.piece.toLowerCase()}s on the ${f.row.toLowerCase()} row, ${fmt.one(f.value)} a match.`
}
