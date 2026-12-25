import { d3, frame, legend, tip, C } from '../../../lib/vault.js'

export const meta = {
  id: '2023-27',
  title: 'Can two empty nodes cost a match?',
  question: 'Which links did this alliance finish, and which ones were one piece short?',
  form: 'Link map',
  family: 'field',
  data: ['grid_nodes_wildstang.csv', 'matches.csv'],
  scope: 'Archimedes division 2023, qualification match 101, the grid of the red alliance at the end, official data',
  shape: '{ score, opponent, nodes: [{ row, column, piece }], links: [{ row, from, done, missing }] } as one row',
  read: 'A link is three filled nodes side by side in one row and pays 5 points. Triangles are cones and squares are cubes. A solid outline is a finished link. A dashed outline is a link that needed one more piece, with the empty node marked by a cross. Column 1 is on the left when you look at the grid from the field.',
  adapt: 'Set MATCH to any alliance in the file. Works for every game where neighbouring places give a bonus.',
}

const MATCH = { event: '2023arc', match: 'qm101', alliance: 'red' }
const ROWS = [['high', 'Top', 5], ['mid', 'Middle', 3], ['low', 'Bottom', 2]]   // key, name, points of a teleop piece
const LINK = 5
const COLUMNS = d3.range(1, 10)

export function prepare({ grid_nodes_wildstang, matches }) {
  const same = (r) => Object.entries(MATCH).every(([key, value]) => r[key] === value)
  const filled = new Map(grid_nodes_wildstang.filter(same).map((r) => [`${r.row}${r.column}`, r.final_piece])), game = matches.find(same)
  const nodes = ROWS.flatMap(([key, row, points]) => COLUMNS.map((column) => ({ row, column, points, piece: filled.get(`${key}${column}`) ?? null })))
  return [{ score: game.score, opponent: game.opp_score, nodes, links: ROWS.flatMap(([, row]) => findLinks(nodes.filter((d) => d.row === row))) }]
}
/** Marks every full three in a row as a link first, then looks for threes with one hole among the nodes that are left. */
function findLinks(row) {
  const out = [], used = new Set()
  for (const holes of [0, 1]) for (let i = 0; i + 2 < row.length; i++) {
    const three = row.slice(i, i + 3), empty = three.filter((d) => !d.piece)
    if (empty.length !== holes || three.some((d) => used.has(d))) continue
    out.push({ row: row[0].row, from: three[0].column, done: !holes, missing: empty[0]?.column ?? null, points: LINK + (empty[0]?.points ?? 0) })
    three.forEach((d) => used.add(d))
  }
  return out
}

export function draw(el, [data]) {
  const small = (el.clientWidth || 720) < 500, names = ROWS.map(([, name]) => name)
  const f = frame(el, { height: small ? 260 : 370, margin: { top: 12, left: small ? 48 : 62, right: small ? 8 : 14, bottom: 30 } })
  const x = d3.scaleBand(COLUMNS, [0, f.w]), y = d3.scaleBand(names, [0, f.h]).paddingInner(0.12)
  const cx = (c) => x(c) + x.bandwidth() / 2, cy = (row) => y(row) + y.bandwidth() / 2, r = Math.min(x.bandwidth(), y.bandwidth()) * 0.27
  // the real pieces were yellow cones and purple cubes
  const color = { cone: C.s4, cube: C.s3 }, shape = { cone: d3.symbolTriangle, cube: d3.symbolSquare }, high = y.bandwidth() * 0.78

  legend(f, [
    { label: 'Cone', color: color.cone }, { label: 'Cube', color: color.cube },
    { label: 'Finished link', color: C.ink, shape: 'line' }, { label: 'One piece short', color: C.ink2, shape: 'dash' },
  ])
  f.g.append('g').selectAll('rect').data(names).join('rect').attr('y', y).attr('width', f.w).attr('height', y.bandwidth()).attr('rx', 6).attr('fill', C.faint)
  f.g.append('g').selectAll('text').data(names).join('text').attr('class', 'strong').attr('x', -8).attr('y', (n) => cy(n) + 4).attr('text-anchor', 'end').text(String)
  f.g.append('g').selectAll('text').data(COLUMNS).join('text').attr('class', 'soft').attr('x', cx).attr('y', f.h + 18).attr('text-anchor', 'middle').text(String)

  const loops = f.g.append('g').selectAll('rect').data(data.links).join('rect').attr('x', (d) => x(d.from) + 4).attr('width', 3 * x.bandwidth() - 8)
    .attr('y', (d) => cy(d.row) - high / 2).attr('height', high).attr('rx', high / 2).attr('fill', (d) => (d.done ? C.surface : 'transparent'))
    .attr('stroke', (d) => (d.done ? C.ink : C.ink2)).attr('stroke-width', 2).attr('stroke-dasharray', (d) => (d.done ? null : '6 4'))
  tip(loops, (d) => ({
    title: d.done ? 'Finished link' : 'One piece short',
    rows: [['Row', d.row], ['Columns', `${d.from} to ${d.from + 2}`], [d.done ? 'Points' : 'Points missed', d.points]],
  }))

  const node = f.g.append('g').selectAll('g').data(data.nodes).join('g').attr('transform', (d) => `translate(${cx(d.column)},${cy(d.row)})`)
  node.append('circle').attr('r', r + 3).attr('fill', 'transparent')
  node.filter((d) => d.piece).append('path').attr('d', (d) => d3.symbol(shape[d.piece], 2.6 * r * r)())
    .attr('transform', (d) => (d.piece === 'cone' ? `translate(0,${r * 0.15})` : null)).attr('fill', (d) => color[d.piece])
  node.filter((d) => !d.piece).append('path').attr('d', d3.symbol(d3.symbolTimes, r * r)()).attr('stroke', C.bad).attr('stroke-width', 3).attr('stroke-linecap', 'round')
  tip(node, (d) => ({ title: `${d.row} row, column ${d.column}`, rows: [['Piece', d.piece ?? 'empty']] }))

  // what the missing piece would have paid, written in the middle of the dashed outline's lower edge
  const cost = f.g.append('g').style('pointer-events', 'none').selectAll('text').data(data.links.filter((d) => !d.done)).join('text')
  cost.attr('class', 'strong halo').attr('x', (d) => cx(d.from + 1)).attr('y', (d) => cy(d.row) + high / 2 + 4).attr('text-anchor', 'middle')
    .text((d) => (small ? `+${d.points}` : `${d.points} points missed`))
}

export function takeaway([data]) {
  const done = data.links.filter((d) => d.done).length, near = data.links.filter((d) => !d.done), lost = d3.sum(near, (d) => d.points), gap = data.opponent - data.score
  const filled = data.nodes.filter((d) => d.piece).length, start = `This alliance filled ${filled} of ${data.nodes.length} nodes and made ${done} links.`
  if (!near.length) return `${start} No link was one piece short.`
  const cost = `${near.length === 1 ? 'One more piece' : `Another ${near.length} pieces`} in the right place would have paid ${lost} points`
  return gap > 0 ? `${start} ${cost}. It lost by ${gap}${lost > gap ? ', enough to win if nothing else had changed' : ''}.` : `${start} ${cost}.`
}
