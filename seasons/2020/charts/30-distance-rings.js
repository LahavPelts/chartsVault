import { d3, xAxis, legend, rampLegend, seq, inkOn, tip, C, fmt } from '../../../lib/vault.js'
import { field } from '../../../lib/field.js'
import { top } from '../../../lib/data.js'
import { sum } from '../../../lib/stats.js'

export const meta = {
  id: '2020-30',
  title: 'Do shots from far away miss more?',
  question: 'How does accuracy change when robots shoot from the wall, from the near half or from the far half?',
  form: 'Distance rings',
  family: 'field',
  data: 'scouting_6328_chezy2021.csv',
  scope: 'Chezy Champs, an off-season event in 2021: the 258 robot matches in which scouts ticked exactly one shooting place',
  shape: '[{ place, from, to, hits, shots, rate, matches, robots, sameNear, topThree }] one row per ring, nearest first; from and to are metres, sameNear is what the same robots hit from the near half, topThree the share of the shots taken by three robots',
  read: 'The rings are drawn around the blue power port, the goal of the blue alliance. The number is the share of high shots that went in. Scouts did not measure metres: they ticked “at the wall”, “near half” or “far half” for the whole match, so the edges of the rings are approximate. Teams choose their own place, so a high number can also mean that better shooters stand there.',
  adapt: 'Any goal works: give its element name in GOAL and your own places in PLACES. With measured shot positions, use the real distance instead.',
}

const GOAL = 'blue_power_port'
const PLACES = [
  { place: 'At the wall', column: 'shot_from_wall', from: 0, to: 1.6 },
  { place: 'Near half', column: 'shot_from_near_side', from: 1.6, to: 8 },
  { place: 'Far half', column: 'shot_from_far_side', from: 8, to: 18 },
]
const total = (rows, columns) => sum(rows.flatMap((r) => columns.map((c) => r[c])))

export function prepare({ scouting_6328_chezy2021 }) {
  const onePlace = scouting_6328_chezy2021.filter((r) => sum(PLACES.map((p) => r[p.column])) === 1)
  const score = (g) => {
    const hits = total(g, ['auto_outer', 'auto_inner', 'tele_outer', 'tele_inner']), shots = hits + total(g, ['auto_missed_high', 'tele_missed_high'])
    return { hits, shots, rate: hits / shots }
  }
  return PLACES.map(({ place, column, from, to }) => {
    const g = onePlace.filter((r) => r[column]), robots = new Set(g.map((r) => r.team))
    return { place, from, to, ...score(g), matches: g.length, robots: robots.size,
      sameNear: score(onePlace.filter((r) => r.shot_from_near_side && robots.has(r.team))).rate,
      topThree: sum(top([...robots].map((t) => score(g.filter((r) => r.team === t))), 3, 'shots').map((d) => d.shots)) / score(g).shots }
  })
}

export function draw(el, rows, { season }) {
  const blueOnly = { ...season, field: { ...season.field, elements: season.field.elements.filter((e) => e.alliance !== 'red') } }
  const f = field(el, blueOnly, { margin: { bottom: 44, left: 16, right: 16 }, maxHeight: 480 }), small = f.w < 500
  const goal = { x: season.field.lengthM, y: f.at(GOAL).y }, color = seq([0.7, 0.95], 'o')
  const cx = f.X(goal.x), cy = f.Y(goal.y)

  rampLegend(f, color, { label: 'High shots that went in', format: fmt.pct })
  legend(f, [{ label: 'Power port', color: C.blue }])
  const clip = 'rings-' + Math.round(f.w)
  f.defs.append('clipPath').attr('id', clip).append('rect').attr('width', f.w).attr('height', f.h).attr('rx', 3)
  const ring = (d) => d3.arc()({ innerRadius: d.from * f.k, outerRadius: d.to * f.k, startAngle: 0, endAngle: 2 * Math.PI })
  const rings = f.base.insert('g', 'g').attr('clip-path', `url(#${clip})`).style('pointer-events', 'auto').selectAll('path').data(rows).join('path')
    .attr('transform', `translate(${cx},${cy})`).attr('d', ring).attr('fill', (d) => color(d.rate)).attr('stroke', C.surface).attr('stroke-width', 2)
  tip(rings, (d) => ({ title: d.place, rows: [['Went in', fmt.pct(d.rate), color(d.rate)], ['High shots', fmt.int(d.shots)], ['Robot matches', d.matches],
    ['Different robots', d.robots]] }))
  f.g.append('rect').attr('x', cx - 7).attr('y', cy - 0.61 * f.k).attr('width', 7).attr('height', 1.22 * f.k).attr('fill', C.blue)

  // the numbers stand in the free upper part of each ring; the wall ring is small, so its number stands above it
  const at = { 'At the wall': [small ? 14.6 : 14.65, 5.0], 'Near half': [small ? 10.7 : 11.2, 6.6], 'Far half': [3.2, 6.6] }
  const label = f.g.append('g').style('pointer-events', 'none').selectAll('g').data(rows).join('g')
    .attr('transform', (d) => `translate(${f.X(at[d.place][0])},${f.Y(at[d.place][1])})`)
  const ink = (d) => inkOn(color((d.place === 'At the wall' ? rows[1] : d).rate))
  const line = (text, dy, size, weight) => label.append('text').attr('text-anchor', 'middle').attr('y', dy).style('font-size', size + 'px')
    .style('font-weight', weight).attr('fill', ink).style('fill', ink).text(text)
  line((d) => fmt.pct(d.rate), 0, small ? 17 : 26, 700)
  line((d) => (small ? d.place.toLowerCase().replace('at the ', '') : d.place.toLowerCase()), small ? 16 : 21, small ? 10 : 12, 500)
  if (!small) line((d) => `${fmt.int(d.shots)} shots, ${d.robots} robots`, 37, 11, 400)

  xAxis(f, d3.scaleLinear([goal.x, 0], [0, f.w]), { values: small ? [0, 4, 8, 12] : d3.range(0, 16, 2), format: (v) => `${v} m`,
    label: 'Distance from the power port' })
}

export function takeaway(rows) {
  const far = rows.at(-1), near = rows[1]
  const answer = far.rate > near.rate ? 'No' : 'Yes'
  return `${answer}: from the far half ${fmt.pct(far.rate)} of the shots went in, from the near half ${fmt.pct(near.rate)}. But the far number comes from only ${far.robots} robots; in their matches from the near half the same robots hit ${fmt.pct(far.sameNear)}. Three of them took ${fmt.pct(far.topThree)} of the far shots, so this is a skill of a few.`
}
