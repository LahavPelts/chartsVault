import { d3, frame, legend, tip, roomFor, C, fmt } from '../../../lib/vault.js'
import { groupBy, top } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2020-05',
  title: 'How many power cells can one robot score?',
  question: 'What does an average match of a great shooter look like, counted in balls?',
  form: 'Pictogram rows',
  family: 'comparison',
  data: 'scouting_6328_chezy2021.csv',
  scope: 'Chezy Champs, an off-season event in October 2021 with the 2020 game: 65 qualification matches, the 10 robots that scored most',
  shape: '[{ team, auto, drivers, total }] one row per robot, average cells per match, most first',
  read: 'One ball is one power cell scored in an average match, counted by scouts. The balls stand in groups of five, because a robot could hold five at once, so one group is one full load. Auto is the first 15 seconds, when the robot drives itself. The last ball is only partly filled: an average is rarely a whole number.',
  adapt: 'Good for small counts, up to about 35 per row. Set LOAD to the number of pieces a robot can carry.',
}

const SHOW = 10
const LOAD = 5
const PHASES = [{ key: 'auto', label: 'Scored in auto', color: C.s2 }, { key: 'drivers', label: 'Scored with drivers', color: C.s1 }]

export function prepare({ scouting_6328_chezy2021: scouting }) {
  const robots = [...groupBy(scouting, 'team')].map(([team, g]) => ({
    team, auto: mean(g.map((r) => r.auto_cells)), drivers: mean(g.map((r) => r.tele_cells)), total: mean(g.map((r) => r.cells)),
  }))
  return top(robots, SHOW, 'total')
}

export function draw(el, rows) {
  const most = Math.ceil(d3.max(rows, (d) => d.total)), gap = 0.55, slots = most + gap * Math.floor((most - 1) / LOAD)
  const left = roomFor(rows.map((d) => d.team)), right = 34, step = Math.min(24, (el.clientWidth - left - right) / slots), r = step * 0.44
  const line = Math.max(26, step + 12), f = frame(el, { height: rows.length * line + 6, margin: { top: 4, bottom: 2, left, right } })
  const at = (i) => (i + gap * Math.floor(i / LOAD)) * step

  legend(f, PHASES.map((p) => ({ label: p.label, color: p.color, shape: 'dot' })))
  // each ball is cut into slices from left to right: auto first, then drivers, then empty
  const balls = rows.flatMap((d, row) => d3.range(Math.ceil(d.total)).map((i) => ({ ...d, row, i })))
  const slices = balls.flatMap((b) => [[0, b.auto, 0], [b.auto, b.total, 1]]
    .map(([from, to, phase]) => ({ ...b, phase, a: Math.max(0, from - b.i), z: Math.min(1, to - b.i) })).filter((s) => s.z > s.a))
  const slice = ({ a, z }) => {
    const u0 = 2 * r * a - r, u1 = 2 * r * z - r, h = (u) => Math.sqrt(Math.max(0, r * r - u * u))
    return `M${u0},${-h(u0)}A${r},${r} 0 0 1 ${u1},${-h(u1)}V${h(u1)}A${r},${r} 0 0 1 ${u0},${h(u0)}Z`
  }
  const place = (d) => `translate(${at(d.i) + r},${(d.row + 0.5) * line})`
  f.g.append('g').selectAll('circle').data(balls.filter((b) => b.total < b.i + 1)).join('circle').attr('transform', place).attr('r', r - 0.5).attr('fill', 'none').attr('stroke', C.muted)
  f.g.append('g').style('pointer-events', 'none').selectAll('path').data(slices).join('path').attr('transform', place).attr('d', slice).attr('fill', (s) => PHASES[s.phase].color)

  const names = f.g.append('g').selectAll('text').data(rows).join('text').attr('x', -10).attr('text-anchor', 'end').attr('y', (d, i) => (i + 0.5) * line + 4).text((d) => d.team)
  names.style('font-weight', (d, i) => (i ? 400 : 650))
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong').attr('x', (d) => at(Math.ceil(d.total) - 1) + 2 * r + 7).attr('y', (d, i) => (i + 0.5) * line + 4).text((d) => fmt.one(d.total))
  const hits = f.g.append('g').selectAll('rect').data(rows).join('rect').attr('y', (d, i) => i * line).attr('width', f.w).attr('height', line).attr('fill', 'transparent')
  tip(hits, (d) => ({ title: d.team, rows: [...PHASES.map((p) => [p.label, fmt.one(d[p.key]), p.color]), ['Together', fmt.one(d.total)]] }))
}

export function takeaway(rows) {
  const lead = rows[0], auto = d3.greatest(rows, (d) => d.auto)
  return `${lead.team} scores ${fmt.one(lead.total)} power cells in an average match, about ${fmt.int(lead.total / LOAD)} full loads of ${LOAD}. In auto, ${auto.team} is best: ${fmt.one(auto.auto)} cells in the first 15 seconds, ${fmt.pct(auto.auto / auto.total)} of its total.`
}
