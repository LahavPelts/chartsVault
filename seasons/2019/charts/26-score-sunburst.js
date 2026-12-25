import { d3, frame, tip, inkOn, textWidth, C, fmt } from '../../../lib/vault.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2019-26',
  title: 'What is the score made of, ring by ring?',
  question: 'Where do the points of a championship final alliance come from?',
  form: 'Sunburst',
  family: 'composition',
  data: 'matches.csv',
  scope: 'Einstein field in Detroit 2019, average of all 36 alliance scores in 18 matches',
  shape: '[{ part, target, piece, level, points }] one row per slice at the outside; blank columns where a part is not split further',
  read: 'The centre is the average score. The first ring splits it into parts, and every ring further out splits the slice below it: first the target, then the piece, then the height on the rocket. A wider slice means more points. “Sandstorm” is the bonus for leaving the platform in the first 15 seconds. Point at a thin slice to see its name. Einstein is the last stage of the championship, played by the winners of six divisions. Official scores.',
  adapt: 'List your scoring columns in PARTS as [part, target, piece, level, points per match]. Leave a name empty to stop splitting there.',
}

const EVENT = '2019cmpmi'
const rocket = (piece, key, value) => [['Low', 'low'], ['Middle', 'mid'], ['High', 'high']].map(([level, end]) => ['Game pieces', 'Rocket', piece, level, (m) => value * m[`rocket_${key}_${end}`]])
const PARTS = [
  ['Game pieces', 'Cargo ship', 'Cargo', '', (m) => 3 * m.ship_cargo],
  ['Game pieces', 'Cargo ship', 'Panels', '', (m) => 2 * m.ship_hatch],
  ...rocket('Panels', 'hatch', 2),
  ...rocket('Cargo', 'cargo', 3),
  ['Climbing', '', '', '', (m) => m.hab_climb_points],
  ['Sandstorm', '', '', '', (m) => m.sandstorm_points],
  ['Fouls', '', '', '', (m) => m.foul],
]
// one hue per part; its rings get lighter towards the outside
const TONES = [['var(--q7)', 'var(--q5)', 'var(--q4)', 'var(--q2)'], [C.s3], [C.s4], [C.muted]]

export function prepare({ matches }) {
  const played = matches.filter((m) => m.event === EVENT && m.score > 0)
  return PARTS.map(([part, target, piece, level, points]) => ({ part, target, piece, level, points: mean(played.map(points)) }))
}

export function draw(el, rows) {
  const narrow = el.clientWidth < 500, size = Math.min(500, el.clientWidth - 8), R = size / 2, list = d3.rollups(rows, (v) => d3.sum(v, (d) => d.points), (d) => d.part), total = d3.sum(list, (d) => d[1])
  const f = frame(el, { height: size + 8 + (narrow ? 24 + list.length * 24 : 0), margin: { top: 4, left: 4, right: 4, bottom: 4 } }), cx = narrow ? f.w / 2 : R + (f.w - R * 1.5 - 110) / 2, g = f.g.append('g').attr('transform', `translate(${cx},${R})`)
  const tree = d3.hierarchy(d3.rollup(rows, (v) => d3.sum(v, (d) => d.points), (d) => d.part, (d) => d.target, (d) => d.piece, (d) => d.level)).sum((d) => (typeof d[1] === 'number' ? d[1] : 0))
  d3.partition().size([2 * Math.PI, 5])(tree)
  const ring = d3.scaleLinear([1, 5], [R * 0.24, R]), nodes = tree.descendants().filter((n) => n.depth && n.data[0] && n.value > 0)
  const turn = narrow ? 0 : Math.PI * (1.5 - list[0][1] / total)   // the parts without further rings face the key on the right
  const colour = (n) => TONES[list.findIndex((p) => p[0] === n.ancestors().at(-2).data[0])]?.[n.depth - 1] ?? C.muted
  const arc = d3.arc().startAngle((n) => n.x0 + turn).endAngle((n) => n.x1 + turn).innerRadius((n) => ring(n.y0)).outerRadius((n) => ring(n.y1) - 1).cornerRadius(2)

  const slices = g.append('g').selectAll('path').data(nodes).join('path').attr('d', arc).attr('fill', colour).attr('stroke', C.surface).attr('stroke-width', 1.5)
  // a name is written only where the slice is wide enough for it, along the ring; names in the lower half are turned to stay readable
  const middle = (n) => (n.x0 + n.x1) / 2 + turn, radius = (n) => ring((n.y0 + n.y1) / 2), fits = (n) => (n.x1 - n.x0) * radius(n) * (n.x1 - n.x0 > 1.6 ? 0.6 : 1) > textWidth(n.data[0], 11, 600) + 6
  const under = (n) => Math.cos(middle(n)) < 0
  g.append('g').style('pointer-events', 'none').selectAll('text').data(nodes.filter(fits)).join('text').attr('text-anchor', 'middle').attr('dy', '0.35em').style('font-weight', 600).style('fill', (n) => inkOn(colour(n)))
    .attr('transform', (n) => `rotate(${(middle(n) * 180) / Math.PI}) translate(0,${-radius(n)}) rotate(${under(n) ? 180 : 0})`).text((n) => n.data[0])
  g.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', 6).style('font-size', '26px').text(fmt.one(total))
  g.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('y', 24).text('points')

  const key = f.g.append('g').attr('transform', narrow ? `translate(12,${size + 24})` : `translate(${cx + R * 0.5},${R - (list.length * 48) / 2 + 12})`).selectAll('g').data(list).join('g').attr('transform', (d, i) => `translate(0,${i * (narrow ? 24 : 48)})`)
  key.append('rect').attr('width', 12).attr('height', narrow ? 12 : 34).attr('y', narrow ? -10 : -14).attr('rx', 2).attr('fill', (d, i) => TONES[i]?.[0] ?? C.muted)
  key.append('text').attr('class', 'strong').attr('x', 22).style('font-size', '13px').text((d) => d[0])
  key.append('text').attr('class', 'soft').attr('x', narrow ? 130 : 22).attr('y', narrow ? 0 : 17).style('font-size', '12px').text((d) => `${fmt.one(d[1])} points, ${fmt.pct(d[1] / total)}`)
  tip(slices, (n) => ({ title: n.ancestors().slice(0, -1).reverse().map((q) => q.data[0]).filter(Boolean).join(', '), rows: [['Points', fmt.one(n.value), colour(n)], ['Share of the score', fmt.pct(n.value / total)]] }))
}

export function takeaway(rows) {
  const add = (test) => d3.sum(rows.filter(test), (d) => d.points), total = add(() => true), rocketPoints = add((d) => d.target === 'Rocket'), ship = add((d) => d.target === 'Cargo ship'), climb = add((d) => d.part === 'Climbing')
  return `Of ${fmt.one(total)} points, ${fmt.pct((rocketPoints + ship) / total)} come from game pieces, with ${fmt.one(rocketPoints)} from the rockets and ${fmt.one(ship)} from the cargo ship. The climb in the last seconds brings ${fmt.one(climb)}, which is ${fmt.pct(climb / ship)} of what the whole cargo ship brings.`
}
