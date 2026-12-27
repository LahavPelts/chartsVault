import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { rateInterval } from '../../../lib/stats.js'

export const meta = {
  id: '2017-31',
  title: 'Where should an auto gear start from?',
  question: 'From which starting spot do robots deliver a gear in the first 15 seconds?',
  form: 'Lift placement diagram',
  family: 'field',
  data: 'scouting_calb4201.csv',
  scope: 'Los Angeles Regional 2017, matches 1 to 56, 317 scouted robot starts',
  shape: '[{ start, label, lift, starts, gears, low, high }] one row per starting spot',
  read: 'The airship seen from above, with your driver station wall at the bottom. Each wide arrow is as wide as the number of robots that started there; the coloured core is the part that delivered an auto gear. Robots that did not try count as no gear. Scouts wrote down the start, not the lift, so each arrow points to the closest lift. Red and blue robots are counted together.',
  adapt: 'Change SPOTS to next season’s starting places and the field element each one aims at.',
}

const SPOTS = [
  { start: 'boiler_side', label: 'Boiler side', lift: 'blue_lift_boiler_side', from: [0.35, 6.55] },
  { start: 'center', label: 'Center', lift: 'blue_lift_center', from: [0.35, 4.115] },
  { start: 'loading_side', label: 'Loading side', lift: 'blue_lift_loading_side', from: [0.35, 1.68] },
]
const VIEW = 5.35   // metres shown from the driver station wall

export function prepare({ scouting_calb4201 }) {
  return SPOTS.map((spot) => {
    const g = scouting_calb4201.filter((r) => r.start_position === spot.start), gears = d3.sum(g, (r) => r.auto_gear)
    return { ...spot, starts: g.length, gears, rate: gears / g.length, ...rateRange(gears, g.length) }
  })
}
const rateRange = (hits, tries) => { const { low, high } = rateInterval(hits, tries); return { low, high } }

export function draw(el, rows, { season }) {
  const width = el.clientWidth || 720, { widthM, elements } = season.field, k = width / widthM
  const f = frame(el, { height: k * VIEW + 66, margin: { top: 0, right: 0, bottom: 66, left: 0 } })
  legend(f, [{ label: 'Robots that started here', color: C.muted }, { label: 'Delivered a gear in auto', color: C.s1 }])
  const phone = width < 500   // the field turned so that the driver looks up
  const px = ([x, y]) => [(widthM - y) * k, f.h - x * k], find = (key) => elements.find((e) => e.key === key)
  const size = d3.scaleLinear([0, d3.max(rows, (d) => d.starts)], [0, phone ? 46 : 84])

  f.g.append('rect').attr('width', f.w).attr('height', f.h).attr('fill', C.faint).attr('rx', 3)
  f.g.append('rect').attr('y', f.h - 5).attr('width', f.w).attr('height', 5).attr('fill', C.axis)
  const line = px([2.39, 0])[1]
  f.g.append('line').attr('x2', f.w).attr('y1', line).attr('y2', line).attr('stroke', C.axis)
  f.g.append('text').attr('class', 'soft').attr('x', 8).attr('y', line - 6).text('base line')
  const ship = find('blue_airship_deck').points.map(px), middle = [d3.mean(ship, (p) => p[0]), d3.mean(ship, (p) => p[1])]
  f.g.append('path').attr('d', `M${ship.join('L')}Z`).attr('fill', C.surface).attr('stroke', C.ink2).attr('stroke-width', 2).attr('stroke-linejoin', 'round')
  f.g.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('x', middle[0]).attr('y', middle[1] + 4).style('font-size', '13px').text('Airship')

  // an arrow from the start to just in front of the lift, tip included
  const arrow = (d, w, full = w) => {
    const [x0, y0] = px(d.from), { x, y } = find(d.lift), [x2, y2] = px([x, y]), length = Math.hypot(x2 - x0, y2 - y0) - 9
    const u = [(x2 - x0) / (length + 9), (y2 - y0) / (length + 9)], head = Math.min(length * 0.4, full * 0.62) * (w / full), at = (s, side) => [x0 + u[0] * s - u[1] * side, y0 + u[1] * s + u[0] * side]
    return `M${[at(0, w / 2), at(length - head, w / 2), at(length, 0), at(length - head, -w / 2), at(0, -w / 2)].join('L')}Z`
  }
  const arrows = f.g.append('g').selectAll('g').data(rows).join('g')
  arrows.append('path').attr('d', (d) => arrow(d, size(d.starts))).attr('fill', C.muted).attr('stroke', C.surface).attr('stroke-width', 1.5)
  arrows.append('path').attr('d', (d) => arrow(d, Math.max(2, size(d.gears)), size(d.starts))).attr('fill', C.s1)
  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('r', 5).attr('fill', C.ink).attr('stroke', C.surface).attr('stroke-width', 1.5)
    .attr('cx', (d) => px([find(d.lift).x, find(d.lift).y])[0]).attr('cy', (d) => px([find(d.lift).x, find(d.lift).y])[1])

  const notes = f.g.append('g').attr('text-anchor', 'middle').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${px(d.from)[0]},${f.h + 24})`)
  notes.append('text').attr('class', 'strong').style('font-size', '22px').text((d) => fmt.pct(d.rate))
  notes.append('text').attr('y', 17).attr('class', 'strong').text((d) => d.label)
  notes.append('text').attr('y', 32).attr('class', 'soft').text((d) => `${d.gears} of ${d.starts} robots`)
  tip(arrows, (d) => ({ title: d.label, rows: [['Starts', d.starts], ['Auto gears', d.gears, C.s1], ['Success', fmt.pct(d.rate)], ['Likely range', `${fmt.pct(d.low)} to ${fmt.pct(d.high)}`]] }))
}

export function takeaway(rows) {
  const [best, next] = [...rows].sort((a, b) => b.rate - a.rate), all = d3.sum(rows, (d) => d.gears), worst = d3.least(rows, (d) => d.rate)
  return `Starting at the ${best.label.toLowerCase()} gave a gear ${fmt.pct(best.rate)} of the time, ${fmt.one(best.rate / next.rate)} times as often as the ${next.label.toLowerCase()}. That is ${best.gears} of all ${all} auto gears. From the ${worst.label.toLowerCase()} only ${worst.gears} of ${worst.starts} robots delivered one.`
}
