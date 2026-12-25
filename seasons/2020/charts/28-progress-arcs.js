import { d3, frame, tip, cat, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2020-28',
  title: 'How close is an average alliance to the bonuses?',
  question: 'How far does a normal alliance get towards the cell bonus and the endgame bonus?',
  form: 'Concentric progress arcs',
  family: 'composition',
  data: 'scouting_6328_chezy2021.csv',
  scope: 'Chezy Champs, off-season event in October 2021, 129 alliances with all three robots scouted',
  shape: '[{ goal, unit, value, target, reached, alliances, note }] one row per goal; note is optional',
  read: 'A full circle means the goal is reached. The coloured part shows how far the average alliance gets. 50 power cells give one bonus ranking point, 65 endgame points give another. Endgame points here are only hangs (25) and parks (5): the 15 points for a level switch were not scouted, so the real average is higher and more alliances got the bonus. The inner ring is not a bonus of its own: it shows how many of the three robots hang. Compare how far the arcs go round, not how long they are.',
  adapt: 'Fill GOALS with next season’s bonus limits: name, unit, target and how to add it up from three robots.',
}

const GOALS = [
  { goal: 'Power cells', unit: 'cells', target: 50, add: (g) => d3.sum(g, (r) => r.cells) },
  { goal: 'Endgame points', unit: 'points', target: 65, note: ', level not counted', add: (g) => d3.sum(g, (r) => r.endgame_points) },
  { goal: 'Robots hanging', unit: 'robots', target: 3, add: (g) => d3.sum(g, (r) => r.climbed) },
]

export function prepare({ scouting_6328_chezy2021 }) {
  const alliances = [...groupBy(scouting_6328_chezy2021, (r) => `${r.match} ${r.alliance}`).values()].filter((g) => g.length === 3)
  return GOALS.map(({ goal, unit, target, note = '', add }) => {
    const v = alliances.map(add)
    return { goal, unit, target, value: mean(v), reached: v.filter((d) => d >= target).length, alliances: v.length, note }
  })
}

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 560, size = small ? Math.min(300, el.clientWidth) : 340, row = small ? 58 : 88
  const f = frame(el, { height: small ? size + 12 + rows.length * row : size, margin: { top: 0, right: 0, bottom: 0, left: 0 } })
  const color = cat(rows.map((d) => d.goal)), band = size * 0.085, radius = (i) => size / 2 - 4 - i * (band + 5), share = (d) => Math.min(1, d.value / d.target)
  const left = small ? 0 : Math.max(0, (f.w - size - 340) / 2)
  const c = f.g.append('g').attr('transform', `translate(${small ? f.w / 2 : left + size / 2},${size / 2})`)
  const arc = d3.arc().innerRadius((d) => radius(rows.indexOf(d)) - band).outerRadius((d) => radius(rows.indexOf(d))).startAngle(0).cornerRadius(3)

  c.append('g').selectAll('path').data(rows).join('path').attr('d', (d) => arc.endAngle(2 * Math.PI)(d)).attr('fill', C.faint)
  const marks = c.append('g').selectAll('path').data(rows).join('path').attr('d', (d) => arc.endAngle(2 * Math.PI * share(d))(d)).attr('fill', (d) => color(d.goal))
  c.append('line').attr('y1', -radius(0) - 3).attr('y2', -radius(rows.length - 1) + band + 3).attr('stroke', C.ink).attr('stroke-width', 1.5)
  const main = rows[0]
  c.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', 2).style('font-size', '32px').text(fmt.int(main.value))
  c.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('y', 26).style('font-size', '12px').text(`of ${main.target} ${main.unit}`)

  const list = f.g.append('g').selectAll('g').data(rows).join('g')
    .attr('transform', (d, i) => `translate(${small ? 4 : left + size + 40},${small ? size + 28 + i * row : size / 2 + (i - (rows.length - 1) / 2) * row - 14})`)
  list.append('rect').attr('width', 12).attr('height', 12).attr('y', -10).attr('rx', 2).attr('fill', (d) => color(d.goal))
  list.append('text').attr('class', 'strong').attr('x', 20).style('font-size', '14px').text((d) => `${d.goal}: ${fmt.pct(d.value / d.target)}`)
  list.append('text').attr('x', 20).attr('y', 18).style('font-size', '12px')
    .text((d) => `${d.target > 10 ? fmt.int(d.value) : fmt.one(d.value)} of ${d.target} ${d.unit} on average`)
  list.append('text').attr('class', 'soft').attr('x', 20).attr('y', 34).style('font-size', '12px').text((d) => `${d.reached} of ${d.alliances} alliances got all the way${d.note}`)
  tip(marks, (d) => ({ title: d.goal, rows: [['Average alliance', fmt.one(d.value), color(d.goal)], ['Goal', d.target], ['Reached by', `${d.reached} of ${d.alliances}`]] }))
}

export function takeaway(rows) {
  const [cells] = rows, end = rows[1]
  return `The average alliance scores ${fmt.int(cells.value)} of the ${cells.target} power cells it needs, and ${cells.reached} of ${cells.alliances} alliances ` +
    `(${fmt.pct(cells.reached / cells.alliances)}) reach the goal. ` +
    `Its hangs and parks bring ${fmt.int(end.value)} of ${end.target} endgame points, which leaves ${fmt.int(end.target - end.value)} to find: a level switch gives 15, one more hang 25.`
}
