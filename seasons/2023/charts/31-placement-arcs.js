import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy, uniqueBy } from '../../../lib/data.js'

export const meta = {
  id: '2023-31',
  title: 'Do robots work their way along the grid?',
  question: 'After placing a piece in one column, which column does the same robot use next?',
  form: 'Arc diagram',
  family: 'flow',
  data: 'cycles_3176.csv',
  scope: 'Mishawaka district event 2023 (week 1), teleop pieces in 66 qualification matches',
  shape: '[{ from, to, count, chance }] one row per pair of columns, count 0 when nobody did it',
  read: 'The nine columns of the grid stand in a line, 1 on the left when you stand on the field and face the grid. A larger circle means the column was used more. An arc joins one placement to the next one by the same robot. Read arcs above the line from left to right and arcs below from right to left. Thicker means more often. Two pieces in a row in the same column are counted, but have no arc. Scouts tapped every piece on a picture of the grid; they caught about 85% of the pieces.',
  adapt: 'Works for any places that have an order: shooting spots, reef sides, pickup stations. Change STOPS and the column that says where.',
}

const STOPS = d3.range(1, 10)

export function prepare({ cycles_3176 }) {
  const teleop = cycles_3176.filter((r) => r.phase === 'teleop')
  const sheets = uniqueBy(teleop, (r) => `${r.match} ${r.team}`), chosen = new Set(sheets.map((r) => `${r.match} ${r.team} ${r.scouter}`))   // some robots had two scouts, keep one
  const count = d3.rollup([...groupBy(teleop.filter((r) => chosen.has(`${r.match} ${r.team} ${r.scouter}`)), (r) => `${r.match} ${r.team}`).values()]
    .flatMap((g) => d3.pairs(sortBy(g, 'cycle'))).filter(([a, b]) => a.column && b.column), (g) => g.length, ([a]) => a.column, ([, b]) => b.column)
  const total = d3.sum(count.values(), (m) => d3.sum(m.values()))
  const out = (c) => d3.sum((count.get(c) ?? new Map()).values()) / total, into = (c) => d3.sum(count.values(), (m) => m.get(c) ?? 0) / total
  // chance: how often this pair would happen if the next column had nothing to do with the last one
  return STOPS.flatMap((from) => STOPS.map((to) => ({ from, to, count: count.get(from)?.get(to) ?? 0, chance: out(from) * into(to) })))
}

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 560, f = frame(el, { height: wide ? 430 : 330, margin: { top: 8, right: 22, bottom: 8, left: 22 } })
  const x = d3.scalePoint(STOPS, [0, f.w]), mid = f.h / 2, step = x.step(), rise = (mid - 24) / (STOPS.length - 1)
  const arcs = d3.sort(rows.filter((d) => d.count && d.from !== d.to), (d) => Math.abs(d.to - d.from) === 1, (d) => d.count)
  const pieces = (c) => d3.sum(rows, (d) => (d.from === c ? d.count : 0) + (d.to === c ? d.count : 0)), r = d3.scaleSqrt([0, d3.max(STOPS, pieces)], [0, Math.min(17, step * 0.42)])
  const thick = d3.scaleLinear([0, d3.max(arcs, (d) => d.count)], [0, wide ? 13 : 8])
  const near = (d) => Math.abs(d.to - d.from) === 1

  legend(f, [{ label: 'to the column next door', color: C.s1, shape: 'line' }, { label: 'further along the grid', color: C.muted, shape: 'line' }])
  const marks = f.g.append('g').attr('fill', 'none').selectAll('path').data(arcs).join('path')
    .attr('d', (d) => `M${x(d.from)},${mid}A${Math.abs(x(d.to) - x(d.from)) / 2},${Math.abs(d.to - d.from) * rise} 0 0 1 ${x(d.to)},${mid}`)
    .attr('stroke', (d) => (near(d) ? C.s1 : C.muted)).attr('stroke-width', (d) => Math.max(0.8, thick(d.count))).attr('stroke-opacity', (d) => (near(d) ? 1 : 0.65))
  const stop = f.g.append('g').style('pointer-events', 'none').selectAll('g').data(STOPS).join('g').attr('transform', (c) => `translate(${x(c)},${mid})`)
  stop.append('circle').attr('r', (c) => r(pieces(c))).attr('fill', C.surface).attr('stroke', C.ink).attr('stroke-width', 1.5)
  stop.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', 4).style('font-size', '12px').text((c) => c)

  const forward = d3.sum(arcs, (d) => (d.to > d.from ? d.count : 0)), back = d3.sum(arcs, (d) => (d.to < d.from ? d.count : 0))
  const note = f.g.append('g').selectAll('g').data([{ y: 6, text: `${forward} moves to the right →` }, { y: f.h - 14, text: `← ${back} moves to the left` }]).join('g')
    .attr('transform', (d) => `translate(-18,${d.y})`)
  note.append('text').attr('class', 'strong').attr('y', 6).style('font-size', '13px').text((d) => d.text)
  const top = d3.greatest(arcs, (d) => d.count)
  note.filter((d, i) => i === 0).append('text').attr('class', 'soft').attr('y', 23).text(`thickest arc: ${top.from} to ${top.to}, ${top.count} times`)
  tip(marks, (d) => ({
    title: `Column ${d.from}, then column ${d.to}`,
    rows: [['Times', d.count], ['Expected if random', fmt.one(d.chance * d3.sum(rows, (q) => q.count))]],
  }))
}

export function takeaway(rows) {
  const all = d3.sum(rows, (d) => d.count), next = rows.filter((d) => Math.abs(d.to - d.from) === 1), seen = d3.sum(next, (d) => d.count) / all, chance = d3.sum(next, (d) => d.chance)
  const right = d3.sum(rows, (d) => (d.to > d.from ? d.count : 0)), left = d3.sum(rows, (d) => (d.to < d.from ? d.count : 0)), even = Math.abs(right - left) < 0.1 * (right + left)
  return `${fmt.pct(seen)} of the ${all} moves go to the column next door, against ${fmt.pct(chance)} if the choice were random. ${even ? 'But robots do not sweep in one direction' : 'One direction is more common'}: ${right} moves go right and ${left} go left.`
}
