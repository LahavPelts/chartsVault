import { d3, legend, tip, C, fmt, inkOn } from '../../../lib/vault.js'
import { field } from '../../../lib/field.js'
import { groupBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2025-33',
  title: 'Which starting spot scores most in auto?',
  question: 'How many coral does a robot score in auto from each of the five starting spots?',
  form: 'Auto path map',
  family: 'field',
  data: 'scouting_195.csv',
  scope: 'Hartford district event 2025, 444 scouted robots in 78 qualification matches',
  shape: '[{ spot, name, y, faces, starts, coral, missed, scored }] one row per starting spot; y in metres, scored is the share of starts with a coral',
  read: 'Auto is the first 15 seconds, when robots drive alone. The data has five names for the starting spots and no measured places, so the circles are spread evenly along the starting line. A circle with twice the area means twice as much coral (plastic pipes) per start. The lines only show the nearest side of the reef: they are a drawing, not measured paths. Left and right are seen by the robot’s own drivers, who stand at the left edge of the picture. Teams choose their spot, so stronger robots may simply pick the better ones.',
  adapt: 'Put next season’s starting spots into SPOTS with their place on the line in metres and the field elements they drive to.',
}

// y in metres along the starting line, drawn evenly spaced; the two branches name the nearest side of the reef
const SPOTS = {
  left: { name: 'Left, by the cages', y: 7.2, faces: ['blue_branch_i', 'blue_branch_j'] }, left_center: { name: 'Left of centre', y: 5.65, faces: ['blue_branch_i', 'blue_branch_j'] },
  center: { name: 'Centre', y: 4.026, faces: ['blue_branch_g', 'blue_branch_h'] },
  right_center: { name: 'Right of centre', y: 2.4, faces: ['blue_branch_e', 'blue_branch_f'] }, right: { name: 'Right, by the processor', y: 0.85, faces: ['blue_branch_e', 'blue_branch_f'] },
}
const missed = (r) => r.auto_coral_missed_l1 + r.auto_coral_missed_l2 + r.auto_coral_missed_l3 + r.auto_coral_missed_l4

export function prepare({ scouting_195 }) {
  const starts = groupBy(scouting_195.filter((r) => r.auto_start), 'auto_start')
  return Object.entries(SPOTS).map(([spot, info]) => {
    const g = starts.get(spot)
    return { spot, ...info, starts: g.length, coral: mean(g.map((r) => r.auto_coral)), missed: mean(g.map(missed)), scored: mean(g.map((r) => +(r.auto_coral > 0))) }
  })
}

export function draw(el, rows, { season }) {
  const wide = (el.clientWidth || 720) >= 560, line = season.field.elements.find((e) => e.key === 'blue_starting_line')
  const f = field(el, season, { half: 'blue', maxHeight: 470, margin: { right: wide ? 218 : 8 }, labels: { blue_reef: 'Reef' } })
  const big = d3.greatest(rows, (d) => d.coral), r = (d) => 0.74 * f.k * Math.sqrt(d.coral / big.coral), x = f.X(line.x + line.w / 2), fill = (d) => (d === big ? C.s2 : C.s1)

  legend(f, [{ label: 'Coral per start', color: C.s1, shape: 'dot' }, { label: 'Most', color: C.s2, shape: 'dot' }, { label: 'Nearest side of the reef, not a real path', color: C.ink2, shape: 'line' }])
  f.base.selectAll('path').attr('opacity', 0.55)
  const goal = (d) => { const [a, b] = d.faces.map(f.at), c = f.at('blue_reef'), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; return [f.X(c.x + 1.35 * (mid.x - c.x)), f.Y(c.y + 1.35 * (mid.y - c.y))] }
  const routes = f.g.append('g').selectAll('g').data(rows).join('g')
  routes.append('path').attr('fill', 'none').attr('stroke', C.ink2).attr('stroke-width', 1.5)
    .attr('d', (d) => { const [gx, gy] = goal(d); return `M${x},${f.Y(d.y)}Q${(x + gx) / 2},${f.Y(d.y)} ${gx},${gy}` })
  routes.append('circle').attr('cx', (d) => goal(d)[0]).attr('cy', (d) => goal(d)[1]).attr('r', 3.5).attr('fill', C.ink2)
  const marks = f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', x).attr('cy', (d) => f.Y(d.y)).attr('r', r).attr('fill', fill)
    .attr('stroke', C.surface).attr('stroke-width', 2)
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(rows).join('text').attr('class', 'strong').attr('text-anchor', 'middle')
    .attr('x', x).attr('y', (d) => f.Y(d.y) + 5).style('font-size', wide ? '15px' : '11px').style('fill', (d) => inkOn(fill(d))).text((d) => fmt.two(d.coral))
  if (wide) {
    const side = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${f.w + 48},${f.Y(d.y)})`)
    side.append('text').attr('class', 'strong').attr('y', -8).style('font-size', '13px').text((d) => d.name)
    side.append('text').attr('y', 8).text((d) => `${fmt.pct(d.scored)} score at least one`)
    side.append('text').attr('class', 'soft').attr('y', 23).text((d) => `${d.starts} starts`)
  }
  f.g.append('text').attr('class', 'soft').attr('transform', `translate(15,${f.h / 2}) rotate(-90)`).attr('text-anchor', 'middle').text('Own drivers')
  tip(marks, (d) => ({ title: d.name, rows: [['Coral per start', fmt.two(d.coral)], ['Missed per start', fmt.two(d.missed)], ['Scored at least one', fmt.pct(d.scored)], ['Starts', d.starts]] }))
}

export function takeaway(rows) {
  const best = d3.greatest(rows, (d) => d.coral), least = d3.least(rows, (d) => d.coral), popular = d3.greatest(rows, (d) => d.starts), low = (d) => d.name.toLowerCase()
  const first = `Starting ${low(best)} brings ${fmt.two(best.coral)} coral per start, ${fmt.one(best.coral / least.coral)} times as much as ${low(least)}.`
  return popular === best ? `${first} It is also the most used spot.` : `${first} ${popular.name} is used most (${popular.starts} of ${d3.sum(rows, (d) => d.starts)} starts) but brings only ${fmt.two(popular.coral)}.`
}
