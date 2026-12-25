import { d3, frame, legend, tip, cat, inkOn, textWidth, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2019-27',
  title: 'Which spots on the field do the work?',
  question: 'Which targets bring the most points once panels and cargo get their real value?',
  form: 'Treemap',
  family: 'composition',
  data: 'cycles_4611_ohcl.csv',
  scope: 'Buckeye Regional 2019, every piece placed by a robot in 90 qualification matches',
  shape: '[{ structure, spot, piece, placed, points }] one row per target spot and piece',
  read: 'The area of a rectangle is its share of all points from game pieces: 2 for a hatch panel, 3 for cargo. The cargo ship and the rockets are the two big groups, and inside them each block is one spot. Small blocks are places robots rarely used. Counted by scouts, without the cargo that was in the ship before the match. A few pieces may have scored nothing, because cargo only counts behind a panel.',
  adapt: 'Change SPOTS to your own targets and VALUE to your own points. Two levels, structure and spot, is all the eye can follow.',
}

const VALUE = { hatch: 2, cargo: 3 }, PIECE = { cargo: 'Cargo', hatch: 'Panels' }
const SPOTS = [
  ['Cargo ship', 'Side bays', (r) => r.bay_area === 'side'],
  ['Cargo ship', 'Front bays', (r) => r.bay_area === 'front'],
  ['Rockets', 'Low level', (r) => r.level === 'low'],
  ['Rockets', 'Middle level', (r) => r.level === 'mid'],
  ['Rockets', 'High level', (r) => r.level === 'high'],
]

export function prepare({ cycles_4611_ohcl }) {
  return SPOTS.flatMap(([structure, spot, test]) => Object.keys(PIECE).map((key) => {
    const placed = cycles_4611_ohcl.filter((r) => test(r) && r.piece === key).length
    return { structure, spot, piece: PIECE[key], placed, points: placed * VALUE[key] }
  }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 460, margin: { top: 2, left: 2, right: 2, bottom: 2 } }), color = cat([...new Set(rows.map((d) => d.piece))]), total = d3.sum(rows, (d) => d.points)
  legend(f, [...new Set(rows.map((d) => d.piece))].map((p) => ({ label: p === 'Panels' ? 'Hatch panels' : p, color: color(p) })))
  const root = d3.hierarchy(d3.group(rows, (d) => d.structure, (d) => d.spot)).sum((d) => d.points ?? 0).sort((a, b) => b.value - a.value)
  d3.treemap().size([f.w, f.h]).paddingInner((n) => (n.depth === 0 ? 14 : n.depth === 1 ? 7 : 2)).paddingTop((n) => (n.depth === 1 ? 24 : n.depth === 2 ? 19 : 0)).round(true)(root)
  const wide = (n) => n.x1 - n.x0, tall = (n) => n.y1 - n.y0, share = (n) => fmt.pct(n.value / total)

  const heads = root.descendants().filter((n) => n.depth === 1 || n.depth === 2)
  f.g.append('g').selectAll('text').data(heads).join('text').attr('class', (n) => (n.depth === 1 ? 'strong' : '')).attr('x', (n) => n.x0 + 1).attr('y', (n) => n.y0 + (n.depth === 1 ? 15 : 13)).style('font-size', (n) => (n.depth === 1 ? '15px' : '12px'))
    .text((n) => [`${n.data[0]}, ${share(n)}`, n.data[0], n.data[0].split(' ')[0]].find((t) => textWidth(t, n.depth === 1 ? 15 : 12, n.depth === 1 ? 650 : 400) < wide(n)) ?? '')
  const leaves = root.leaves(), fill = (n) => color(n.data.piece)
  const marks = f.g.append('g').selectAll('rect').data(leaves).join('rect').attr('x', (n) => n.x0).attr('y', (n) => n.y0).attr('width', wide).attr('height', tall).attr('rx', 2).attr('fill', fill)
  const label = f.g.append('g').style('pointer-events', 'none').selectAll('g').data(leaves.filter((n) => wide(n) > 40 && tall(n) > 22)).join('g').attr('transform', (n) => `translate(${n.x0 + 8},${n.y0 + 4})`)
  const big = (n) => (wide(n) > 110 && tall(n) > 90 ? 26 : 14)
  label.append('text').attr('class', 'strong').attr('y', (n) => big(n)).style('font-size', (n) => `${big(n)}px`).style('fill', (n) => inkOn(fill(n))).text((n) => fmt.int(n.value))
  label.filter((n) => tall(n) > 46 && wide(n) > 70).append('text').attr('y', (n) => big(n) + 17).style('fill', (n) => inkOn(fill(n))).text((n) => (wide(n) > 150 ? `points from ${fmt.int(n.data.placed)} ${n.data.piece.toLowerCase()}` : 'points'))
  tip(marks, ({ data: d, value }) => ({ title: `${d.structure}, ${d.spot.toLowerCase()}`, rows: [[d.piece, `${fmt.int(d.placed)} placed`, color(d.piece)], ['Points', fmt.int(value)], ['Share of all', fmt.pct1(value / total)]] }))
}

export function takeaway(rows) {
  const total = d3.sum(rows, (d) => d.points), spots = d3.sort(d3.rollups(rows, (v) => d3.sum(v, (d) => d.points), (d) => d.structure, (d) => d.spot).flatMap(([structure, s]) => s.map(([spot, points]) => ({ structure, spot, points }))), (d) => -d.points)
  const [first, second] = spots, last = spots.at(-1), says = (d) => `the ${d.spot.toLowerCase()} of the ${d.structure.toLowerCase()}`
  return `${says(first).replace('the', 'The')} bring ${fmt.pct(first.points / total)} of all piece points, more than ${says(second)} (${fmt.pct(second.points / total)}). ${says(last).replace('the', 'The')} brings only ${fmt.pct(last.points / total)}, so at this event a tall lift was rarely what won points.`
}
