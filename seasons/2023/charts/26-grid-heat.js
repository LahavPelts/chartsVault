import { d3, frame, rampLegend, tip, seq, inkOn, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'

export const meta = {
  id: '2023-26',
  title: 'Which nodes fill up most often?',
  question: 'At the end of a match, how often does each of the 27 nodes hold a piece?',
  form: 'Grid heat map',
  family: 'field',
  data: 'grid_nodes_wildstang.csv',
  scope: 'Seven Rivers Regional 2023, 210 alliances in 105 matches, official data',
  shape: '[{ row, place, node, share, cones, cubes, alliances }] one row per node, place 1 to 9 from the scoring table side',
  read: 'This is the grid as a blue robot sees it from the field. The red grid is its mirror image, so both are counted on the same drawing. Round nodes are poles for cones, square nodes are shelves for cubes, and wide nodes at the bottom take both. The stronger the colour, the more alliances had a piece on it at the end. The number on the right is the average of the whole row.',
  adapt: 'Change EVENT. For another game, rewrite the node list in prepare() and the three shapes in draw().',
}

const EVENT = '2023wila'
const ROWS = [['high', 'Top'], ['mid', 'Middle'], ['low', 'Bottom']]
const NODE_NAMES = { cone: 'cone node', cube: 'cube node', any: 'cone or cube' }

export function prepare({ grid_nodes_wildstang }) {
  const list = grid_nodes_wildstang.filter((r) => r.event === EVENT), alliances = new Set(list.map((r) => r.match + r.alliance)).size
  // red and blue number their columns from opposite ends, so the position in metres is used for both
  const places = d3.sort(new Set(list.map((r) => r.y_m))), nodes = groupBy(list, (r) => `${r.row}|${r.y_m}`)
  return ROWS.flatMap(([key, row]) => places.map((y, i) => {
    const g = nodes.get(`${key}|${y}`) ?? [], cones = g.filter((r) => r.final_piece === 'cone').length
    return { row, place: i + 1, node: key === 'low' ? 'any' : i % 3 === 1 ? 'cube' : 'cone', share: g.length / alliances, cones, cubes: g.length - cones, alliances }
  }))
}

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 500, names = ROWS.map(([, name]) => name)
  const f = frame(el, { height: small ? 250 : 350, margin: { top: 28, left: small ? 48 : 62, right: small ? 40 : 58, bottom: 34 } })
  const x = d3.scaleBand(d3.range(1, 10), [0, f.w]), y = d3.scaleBand(names, [0, f.h]), color = seq([0, 1])
  const cx = (d) => x(d.place) + x.bandwidth() / 2, cy = (name) => y(name) + y.bandwidth() / 2
  const size = Math.min(x.bandwidth(), y.bandwidth()) - (small ? 3 : 12)

  rampLegend(f, color, { label: small ? 'Filled by' : 'Alliances that filled the node', format: fmt.pct })
  // three grids of three columns; the one in the middle is the co-op grid
  f.g.append('g').selectAll('rect').data([1, 4, 7]).join('rect').attr('x', (c) => x(c) + 1).attr('width', 3 * x.bandwidth() - 2).attr('height', f.h).attr('rx', 4)
    .attr('fill', C.faint)
  const write = (cls, px, py, anchor, text) => f.g.append('text').attr('class', cls).attr('x', px).attr('y', py).attr('text-anchor', anchor).text(text)
  ;['Outer grid', 'Co-op grid', 'Outer grid'].forEach((name, i) => write('soft', x(3 * i + 2) + x.bandwidth() / 2, -9, 'middle', name))
  write('soft', 0, f.h + 20, 'start', small ? 'Table side' : 'Scoring table side')
  write('soft', f.w, f.h + 20, 'end', small ? 'Loading side' : 'Loading zone side')
  write('soft', f.w + f.margin.right - 4, -9, 'end', small ? 'Mean' : 'Average')
  names.forEach((name) => {
    write('strong', -8, cy(name) + 4, 'end', name)
    write('strong', f.w + f.margin.right - 4, cy(name) + 4, 'end', fmt.pct(rowShare(rows, name)))
  })

  const node = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${cx(d)},${cy(d.row)})`)
  const wide = x.bandwidth() - (small ? 3 : 8)
  node.append('rect').attr('fill', (d) => color(d.share)).attr('stroke', C.axis)
    .attr('x', (d) => -(d.node === 'any' ? wide : size) / 2).attr('width', (d) => (d.node === 'any' ? wide : size))
    .attr('y', (d) => -(d.node === 'any' ? size * 0.7 : size) / 2).attr('height', (d) => (d.node === 'any' ? size * 0.7 : size))
    .attr('rx', (d) => (d.node === 'cone' ? size / 2 : 4))
  node.append('text').attr('class', 'strong').attr('y', 4).attr('text-anchor', 'middle').style('font-size', small ? '10px' : '13px')
    .style('fill', (d) => inkOn(color(d.share))).text((d) => fmt.pct(d.share))
  tip(node, (d) => ({
    title: `${d.row} row, column ${d.place} (${NODE_NAMES[d.node]})`,
    rows: [['Filled', `${d.cones + d.cubes} of ${d.alliances} alliances`], ['With a cone', d.cones], ['With a cube', d.cubes]],
  }))
}
const rowShare = (rows, name) => d3.mean(rows.filter((d) => d.row === name), (d) => d.share)

export function takeaway(rows) {
  const order = d3.sort(new Set(rows.map((d) => d.row)), (r) => -rowShare(rows, r)), share = (r) => fmt.pct(rowShare(rows, r))
  const best = d3.greatest(rows, (d) => d.share), low = order.at(-1).toLowerCase()
  return `The ${order[0].toLowerCase()} row is the fullest, ${share(order[0])} on average, and the ${low} row the emptiest with only ${share(order.at(-1))}. The most used node is a ${NODE_NAMES[best.node]} on the ${best.row.toLowerCase()} row: ${fmt.pct(best.share)} of alliances filled it.`
}
