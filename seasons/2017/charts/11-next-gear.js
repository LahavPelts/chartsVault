import { d3, frame, xAxis, yAxis, legend, bar, tip, textWidth, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { sum } from '../../../lib/stats.js'

export const meta = {
  id: '2017-11',
  title: 'What is the next gear worth?',
  question: 'When does one more gear bring points, and when does it bring nothing yet?',
  form: 'Marginal value steps',
  family: 'composition',
  data: 'scouting_calb4201.csv',
  scope: 'Rules of 2017 (top) and 93 alliances with all three robots scouted at the Los Angeles Regional (bottom)',
  shape: '[{ gears, points, nextGear, alliances }] one row per number of gears delivered',
  read: 'The line shows rotor points in teleop for the gears robots delivered. It only jumps when a rotor is complete: at 2, 6 and 12 gears. The bottom line of 40 points needs no delivery, because a reserve gear starts inside the airship. A rotor started in auto paid 60 instead of 40. The bars count how many gears real alliances delivered, as seen by scouts, who sometimes miss one.',
  adapt: 'Write your game’s thresholds in STEPS. Works for every bonus that needs a full set of something.',
}

const STEPS = [0, 2, 6, 12], VALUE = 40, MOST = 13   // gears robots must deliver for rotor 1, 2, 3, 4

export function prepare({ scouting_calb4201 }) {
  const full = [...groupBy(scouting_calb4201, (r) => r.match + r.alliance).values()].filter((g) => g.length === 3)
  const delivered = full.map((g) => sum(g.map((r) => r.teleop_gears + r.auto_gear)))
  const points = (gears) => VALUE * STEPS.filter((s) => gears >= s).length
  return d3.range(MOST + 1).map((gears) => ({ gears, points: points(gears), nextGear: points(gears + 1) - points(gears), alliances: delivered.filter((d) => d === gears).length }))
}

export function draw(el, rows) {
  const strip = 92, f = frame(el, { height: 470, margin: { top: 26, left: 40, right: 12 } }), top = f.h - strip - 62
  const x = d3.scaleLinear([-0.5, rows.at(-1).gears + 0.5], [0, f.w]), y = d3.scaleLinear([0, d3.max(rows, (d) => d.points) + VALUE / 2], [top, 0])
  const n = d3.scaleLinear([0, d3.max(rows, (d) => d.alliances)], [0, strip]), ways = rows.filter((d, i) => i && d.points > rows[i - 1].points)
  const color = (d) => (d.nextGear ? C.s2 : C.muted), unit = x(1) - x(0)

  legend(f, [{ label: 'Points from rotors', color: C.s1, shape: 'line' }, { label: 'More gears, same points', color: C.faint }, { label: 'One gear short of the next rotor', color: C.s2 }])
  yAxis(f, y, { label: 'Points from rotors in teleop', values: d3.range(0, y.domain()[1], VALUE) })
  xAxis(f, x, { label: 'Gears delivered by the three robots', values: rows.map((d) => d.gears) })

  // every flat stretch runs from the gear that started a rotor to the last gear before the next one
  const flat = d3.groups(rows, (d) => d.points).map(([points, g]) => ({ points, from: g[0].gears, to: g.at(-1).gears }))
  f.g.append('g').attr('fill', C.faint).selectAll('rect').data(flat.filter((d) => d.to > d.from)).join('rect')
    .attr('x', (d) => x(d.from)).attr('width', (d) => x(Math.min(d.to + 1, x.domain()[1])) - x(d.from)).attr('y', (d) => y(d.points)).attr('height', (d) => top - y(d.points))
  const idle = flat.filter((d) => d.to > d.from && d.to < rows.at(-1).gears).map((d) => ({ ...d, mid: x((d.from + d.to + 1) / 2), text: d.to - d.from === 1 ? `gear ${d.to}: +0` : `gears ${d.from + 1} to ${d.to}: +0` }))
  f.g.append('g').attr('text-anchor', 'middle').selectAll('text').data(idle.filter((d) => textWidth(d.text) < (d.to + 1 - d.from) * unit - 6)).join('text').attr('class', 'soft')
    .attr('x', (d) => d.mid).attr('y', (d) => y(d.points) + 20).text((d) => d.text)
  f.g.append('path').attr('d', d3.line((d) => x(d.gears), (d) => y(d.points)).curve(d3.curveStepAfter)([...rows, { gears: x.domain()[1], points: rows.at(-1).points }]))
    .attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 3)
  const jump = f.g.append('g').selectAll('g').data(ways).join('g').attr('transform', (d) => `translate(${x(d.gears)},${y(d.points)})`)
  jump.append('circle').attr('r', 5).attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 2)
  jump.append('text').attr('class', 'strong').attr('x', -9).attr('y', -6).attr('text-anchor', 'end').text((d) => (f.w < 450 ? '' : `gear ${d.gears}: `) + `+${VALUE}`)

  f.g.append('text').attr('class', 'axis-label').attr('x', -38).attr('y', f.h - strip - 24).text('Alliances that delivered this many')
  const bars = f.g.append('g').selectAll('path').data(rows).join('path')
    .attr('d', (d) => bar(x(d.gears) - Math.min(24, unit * 0.7) / 2, f.h - n(d.alliances), Math.min(24, unit * 0.7), n(d.alliances), 'up')).attr('fill', color)
  f.g.append('g').attr('text-anchor', 'middle').selectAll('text').data(rows.filter((d) => d.alliances)).join('text').attr('class', (d) => (d.nextGear ? 'strong' : 'soft'))
    .attr('x', (d) => x(d.gears)).attr('y', (d) => f.h - n(d.alliances) - 5).text((d) => d.alliances)
  tip(bars, (d) => ({ title: `${d.gears} gear${d.gears === 1 ? '' : 's'} delivered`, rows: [['Rotor points', d.points, C.s1], ['Next gear adds', d.nextGear ? `+${d.nextGear}` : 'nothing'], ['Alliances', d.alliances]] }))
}

export function takeaway(rows) {
  const all = sum(rows.map((d) => d.alliances)), short = sum(rows.filter((d) => d.nextGear).map((d) => d.alliances))
  return `The next gear is worth ${VALUE} points or nothing. For ${short} of ${all} alliances (${fmt.pct(short / all)}), one more gear would have started another rotor. The fourth rotor is the longest road: ${STEPS[3] - STEPS[2]} gears for the same ${VALUE} points, plus a ranking point.`
}
