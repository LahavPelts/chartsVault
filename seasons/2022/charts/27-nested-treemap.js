import { d3, frame, tip, cat, inkOn, textWidth, C, fmt } from '../../../lib/vault.js'
import { sum } from '../../../lib/stats.js'

export const meta = {
  id: '2022-27',
  title: 'Where did all the points of an event come from?',
  question: 'If you add up every point of a whole event, which phase and which action brought the most?',
  form: 'Nested treemap',
  family: 'composition',
  data: 'matches.csv',
  scope: 'Peachtree (Georgia) district championship 2022, all 80 matches including playoffs',
  shape: '[{ phase, source, count, points }] one row per way to score; count is empty when it is not known',
  read: 'The area of a rectangle is its share of all points. The strip above each group names the phase of the match and adds it up. Upper and lower are the two levels of the hub. '
    + 'In auto a ball is worth twice as much as in teleop. Balls thrown in by human players count too. Official results.',
  adapt: 'List next season’s ways to score in SOURCES as [phase, source, column, points for one]. Use 1 when the column already holds points.',
}

const EVENT = '2022gacmp'
const SOURCES = [
  ['Auto', 'Taxi', 'auto_taxi_points', 1],
  ['Auto', 'Lower hub', 'auto_cargo_lower', 2],
  ['Auto', 'Upper hub', 'auto_cargo_upper', 4],
  ['Teleop', 'Lower hub', 'teleop_cargo_lower', 1],
  ['Teleop', 'Upper hub', 'teleop_cargo_upper', 2],
  ['Hangar', 'Climbing', 'hangar_points', 1],
  ['Penalties', 'Fouls by the opponent', 'foul', 1],
]
const PHASES = ['Teleop', 'Auto', 'Hangar']   // these get a colour, the rest stays grey

export function prepare({ matches }) {
  const event = matches.filter((m) => m.event === EVENT)
  return SOURCES.map(([phase, source, column, value]) => {
    const total = sum(event.map((m) => m[column]))
    return { phase, source, count: column.includes('cargo') ? total : null, points: total * value }
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 460, margin: { top: 2, left: 2, right: 2, bottom: 2 } }), color = cat(PHASES), total = sum(rows.map((d) => d.points)), HEAD = 24
  const root = d3.hierarchy(d3.group(rows, (d) => d.phase)).sum((d) => d.points ?? 0).sort((a, b) => b.value - a.value)
  d3.treemap().size([f.w, f.h]).paddingInner((n) => (n.depth ? 2 : 8)).paddingTop((n) => (n.depth === 1 ? HEAD : 0)).round(true)(root)
  const wide = (n) => n.x1 - n.x0, tall = (n) => n.y1 - n.y0, share = (n) => fmt.pct(n.value / total)
  const fits = (n, texts, size, weight) => texts.find((t) => textWidth(t, size, weight) <= wide(n) - 14) ?? ''

  const strips = f.g.append('g').selectAll('g').data(root.children).join('g').attr('transform', (n) => `translate(${n.x0},${n.y0})`)
  strips.append('rect').attr('width', wide).attr('height', HEAD - 2).attr('fill', C.faint)
  strips.append('rect').attr('width', 4).attr('height', HEAD - 2).attr('fill', (n) => color(n.data[0]))
  strips.append('text').attr('class', 'strong').attr('x', 10).attr('y', 15).style('font-size', '12px')
    .text((n) => fits(n, [`${n.data[0]}: ${fmt.int(n.value)} points, ${share(n)}`, `${n.data[0]}: ${share(n)}`, n.data[0]], 12, 650))

  const leaves = root.leaves(), fill = (n) => color(n.data.phase), large = (n) => wide(n) > 120 && tall(n) > 90, slim = (n) => wide(n) < 74 && wide(n) > 16 && tall(n) > 80
  const marks = f.g.append('g').selectAll('rect').data(leaves).join('rect').attr('x', (n) => n.x0).attr('y', (n) => n.y0).attr('width', wide).attr('height', tall).attr('fill', fill)
  const label = f.g.append('g').style('pointer-events', 'none').selectAll('g').data(leaves.filter((n) => tall(n) > 20 && !slim(n))).join('g').attr('transform', (n) => `translate(${n.x0 + 8},${n.y0})`)
  const line = (nodes, y, size, weight, texts) => nodes.append('text').attr('y', y).style('font-size', (n) => `${size(n)}px`).style('font-weight', weight).style('fill', (n) => inkOn(fill(n))).text((n) => fits(n, texts(n), size(n), weight))
  line(label, (n) => (large(n) ? 23 : 16), (n) => (large(n) ? 15 : 12), 650, (n) => [n.data.source, n.data.source.split(' ')[0]])
  line(label.filter((n) => tall(n) > 38), (n) => (large(n) ? 54 : 32), (n) => (large(n) ? 26 : 12), (n) => (large(n) ? 650 : 400), (n) => [fmt.int(n.value)])
  line(label.filter((n) => large(n) && n.data.count !== null), 74, () => 12, 400, (n) => [`points from ${fmt.int(n.data.count)} balls`, `${fmt.int(n.data.count)} balls`])
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(leaves.filter(slim)).join('text').attr('transform', (n) => `translate(${(n.x0 + n.x1) / 2 - 4},${n.y0 + 9}) rotate(90)`)
    .style('font-size', '12px').style('font-weight', 650).style('fill', (n) => inkOn(fill(n))).text((n) => [n.data.source, n.data.source.split(' ')[0]].map((t) => `${t}: ${fmt.int(n.value)}`).find((t) => textWidth(t, 12, 650) < tall(n) - 12) ?? '')
  tip(marks, (n) => ({ title: `${n.data.phase}, ${n.data.source.toLowerCase()}`, rows: [['Points', fmt.int(n.value), fill(n)], ['Share of all points', fmt.pct1(n.value / total)], ...(n.data.count === null ? [] : [['Balls', fmt.int(n.data.count)]])] }))
}

export function takeaway(rows) {
  const total = sum(rows.map((d) => d.points)), best = d3.greatest(rows, (d) => d.points), of = (d) => sum(rows.filter(d).map((r) => r.points)) / total
  return `The ${best.source.toLowerCase()} in ${best.phase.toLowerCase()} is the biggest single source, with ${fmt.pct(best.points / total)} of ${fmt.int(total)} points. Auto lasts only 15 of 150 seconds but brought ${fmt.pct(of((d) => d.phase === 'Auto'))}, and climbing brought ${fmt.pct(of((d) => d.phase === 'Hangar'))}.`
}
