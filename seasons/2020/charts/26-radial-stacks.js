import { d3, frame, legend, tip, cat, C, fmt } from '../../../lib/vault.js'
import { summarise, top } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2020-26',
  title: 'How is each top robot’s score built?',
  question: 'Do the best robots earn their points in auto, in teleop or by hanging?',
  form: 'Radial stacked bars',
  family: 'composition',
  data: 'scouting_6328_chezy2021.csv',
  scope: 'Chezy Champs, off-season event in October 2021, the 12 robots with the most points per match',
  shape: '[{ team, total, matches, parts: { Auto, Teleop, Endgame } }] one row per robot, best first',
  read: 'Each wedge is one robot, best at the top and then clockwise. Going outward, the colours show auto, teleop and endgame points per match, and the bold number is the total. The rings are not evenly spaced on purpose: they are drawn so that equal areas are equal points. A straight stacked bar is easier to compare; this one shows the pattern of a small group. Counted by scouts, without the level bonus.',
  adapt: 'List next season’s scoring parts in PARTS as [name, column]. Best with 8 to 16 robots and up to four parts.',
}

const TOP = 12
const GAP = 0.16   // empty slice for the numbers of the rings, in radians
const PARTS = { Auto: 'auto_points', Teleop: 'tele_cell_points', Endgame: 'endgame_points' }

export function prepare({ scouting_6328_chezy2021 }) {
  const robots = summarise(scouting_6328_chezy2021, 'team', {
    parts: (g) => Object.fromEntries(Object.entries(PARTS).map(([name, column]) => [name, mean(g.map((r) => r[column]))])), matches: (g) => g.length,
  })
  return top(robots.map((d) => ({ ...d, total: d3.sum(Object.values(d.parts)) })), TOP, 'total')
}

export function draw(el, rows) {
  const names = Object.keys(PARTS), color = cat(names), size = Math.min(560, el.clientWidth || 720)
  const f = frame(el, { height: size, margin: { top: 0, left: 0, right: 0, bottom: 0 } })
  const outer = size / 2 - 40, inner = outer * 0.24, max = d3.max(rows, (d) => d.total)
  const r = d3.scaleRadial([0, max], [inner, outer])   // squares of the radius are even, so area is proportional to points
  const angle = d3.scaleBand(rows.map((d) => d.team), [0, 2 * Math.PI - GAP]).padding(0.08), turn = -angle.step() / 2
  const c = f.g.append('g').attr('transform', `translate(${f.w / 2},${size / 2})`)
  const spot = (d, radius) => d3.pointRadial(angle(d.team) + angle.bandwidth() / 2 + turn, radius)

  legend(f, names.map((n) => ({ label: `${n} points`, color: color(n) })))
  const rings = [25, 50, 75, 100].filter((v) => v < max)
  c.append('g').selectAll('circle').data(rings).join('circle').attr('r', r).attr('fill', 'none').attr('stroke', C.grid)

  const cells = rows.flatMap((d) => { let at = 0; return names.map((name) => { const cell = { ...d, name, value: d.parts[name], from: at }; at += cell.value; return cell }) })
  const arc = d3.arc().innerRadius((d) => r(d.from)).outerRadius((d) => r(d.from + d.value))
    .startAngle((d) => angle(d.team) + turn).endAngle((d) => angle(d.team) + angle.bandwidth() + turn)
  const marks = c.append('g').selectAll('path').data(cells).join('path').attr('d', arc).attr('fill', (d) => color(d.name)).attr('stroke', C.surface).attr('stroke-width', 1.5)

  const label = c.append('g').selectAll('text').data(rows).join('text').attr('text-anchor', 'middle').attr('transform', (d) => `translate(${spot(d, r(d.total) + 19)})`)
  label.append('tspan').attr('x', 0).attr('y', -1).style('font-weight', 650).style('font-size', '13px').text((d) => fmt.int(d.total))
  label.append('tspan').attr('x', 0).attr('y', 11).attr('fill', C.ink2).text((d) => d.team)
  c.append('g').selectAll('text').data(rings).join('text').attr('class', 'soft halo').attr('text-anchor', 'middle').style('font-size', '10px')
    .attr('transform', (v) => `translate(${d3.pointRadial(turn - GAP / 2, r(v))})`).attr('y', 4).text((v) => v)
  c.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('y', -2).text('points')
  c.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('y', 11).text('per match')
  tip(marks, (d) => ({ title: `Team ${d.team}`, rows: names.map((n) => [n, fmt.one(d.parts[n]), color(n)]).concat([['Total', fmt.one(d.total)]]) }))
}

export function takeaway(rows) {
  const share = (n) => d3.sum(rows, (d) => d.parts[n]) / d3.sum(rows, (d) => d.total), lead = rows[0], hang = d3.greatest(rows, (d) => d.parts.Endgame / d.total)
  return `Teleop brings ${fmt.pct(share('Teleop'))} of the points of these ${rows.length} robots, auto ${fmt.pct(share('Auto'))} and endgame ${fmt.pct(share('Endgame'))}. ` +
    `${lead.team} leads with ${fmt.int(lead.total)} points a match, while ${hang.team} gets ${fmt.pct(hang.parts.Endgame / hang.total)} of its score from the endgame alone.`
}
