import { d3, frame, xAxis, bar, tip, C, fmt, cased } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { rateInterval } from '../../../lib/stats.js'

export const meta = {
  id: '2017-35',
  title: 'Which next move is worth the most points?',
  question: 'One more rotor, a climb or an auto gear: what pays best once you count the chance that it fails?',
  form: 'Expected value bars',
  family: 'prediction',
  data: ['scouting_calb4201.csv', 'matches.csv'],
  scope: 'Los Angeles Regional 2017: climbs and auto from scouted matches 1 to 56, rotors from all 90 official ones',
  shape: '[{ move, when, chance, points, value, low, high, hits, tries }] one row per move, best first',
  read: 'Bar length is the expected value: chance times points, what the move brings on average if you try it many times. The thin line is the likely range for this many tries. The chances are what really happened at this event, and a robot or alliance that did not try counts as a miss, so a team that practised one move may do better. Ranking points are not counted.',
  adapt: 'List your moves in prepare() with how often each one worked, how often it was possible, and its points.',
}

const EVENT = '2017calb'
const POINTS = { climb: 50, rotor: 40, autoRotor: 60 }
const move = (name, when, hits, tries, points) => {
  const { rate, low, high } = rateInterval(hits, tries)
  return { move: name, when, hits, tries, chance: rate, points, value: rate * points, low: low * points, high: high * points }
}

export function prepare({ scouting_calb4201: scouting, matches }) {
  const quals = matches.filter((m) => m.event === EVENT && m.level === 'qm'), reached = (gears) => quals.filter((m) => m.gears >= gears).length
  const official = new Map(quals.map((m) => [m.match + m.alliance, m]))
  // each robot's later matches, split by whether it had climbed at this event before
  const later = [...groupBy(sortBy(scouting, 'match_number'), 'team').values()].flatMap((g) => g.slice(1).map((r, i) => ({ climb: r.climb, before: g.slice(0, i + 1).some((q) => q.climb) })))
  const climbs = (before) => { const g = later.filter((r) => r.before === before); return [d3.sum(g, (r) => r.climb), g.length] }
  const center = scouting.filter((r) => r.start_position === 'center'), started = center.filter((r) => r.auto_gear && official.get(r.match + r.alliance).auto_rotor_points > 0)
  return sortBy([
    move('Climb with a proven climber', 'has climbed at this event before', ...climbs(true), POINTS.climb),
    move('Go from 2 rotors to 3', 'needs 4 more gears', reached(7), reached(3), POINTS.rotor),
    move('Climb with a robot that never has', 'no climb seen so far', ...climbs(false), POINTS.climb),
    move('Center gear in auto', 'rotor 1 pays 60, not 40', started.length, center.length, POINTS.autoRotor - POINTS.rotor),
    move('Go from 3 rotors to 4', 'needs 6 more gears', reached(13), reached(7), POINTS.rotor),
  ], 'value', 'desc')
}

export function draw(el, rows) {
  const width = el.clientWidth || 720, phone = width < 500, rowH = phone ? 66 : 60, right = phone ? 46 : 250
  const f = frame(el, { height: rows.length * rowH + 62, margin: { top: 20, left: phone ? 8 : 208, right } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.high) * 1.03], [0, f.w]), y = (i) => i * rowH + (phone ? 22 : 20), thick = 24
  xAxis(f, x, { label: 'Expected points', grid: true, ticks: 5 })

  const g = f.g.append('g').selectAll('g').data(rows).join('g')
  const marks = g.append('path').attr('d', (d, i) => bar(0, y(i), Math.max(2, x(d.value)), thick)).attr('fill', (d, i) => (i ? C.muted : C.s1))
  cased(g.append('path').attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 1.5).attr('d', (d, i) => { const m = y(i) + thick / 2; return `M${x(d.low)},${m - 4}v8m0,-4H${x(d.high)}m0,-4v8` }))

  const name = g.append('text').attr('class', 'strong').style('font-size', '12px')
  if (phone) {
    name.attr('x', 0).attr('y', (d, i) => y(i) - 7).text((d) => d.move)
    g.append('text').attr('class', 'soft').attr('x', 0).attr('y', (d, i) => y(i) + thick + 11).text((d) => `${fmt.pct(d.chance)} × ${d.points} points`)
    g.append('text').attr('class', 'strong').attr('x', f.w + 8).attr('y', (d, i) => y(i) + 17).style('font-size', '14px').text((d) => fmt.one(d.value))
  } else {
    name.attr('x', -14).attr('y', (d, i) => y(i) + 9).attr('text-anchor', 'end').text((d) => d.move)
    g.append('text').attr('class', 'soft').attr('x', -14).attr('y', (d, i) => y(i) + 24).attr('text-anchor', 'end').text((d) => d.when)
    const columns = [['chance', 62, (d) => fmt.pct(d.chance)], ['', 82, () => '×'], ['points', 122, (d) => d.points], ['', 146, () => '='], ['expected', 214, (d) => fmt.one(d.value)]]
    for (const [head, at, text] of columns) {
      f.g.append('text').attr('class', 'soft').attr('x', f.w + at).attr('y', -4).attr('text-anchor', 'end').text(head)
      g.append('text').attr('class', head === 'expected' ? 'strong' : head ? '' : 'soft').attr('x', f.w + at).attr('y', (d, i) => y(i) + 17).attr('text-anchor', 'end').style('font-size', head === 'expected' ? '16px' : '13px').text(text)
    }
  }
  tip(marks, (d) => ({ title: d.move, rows: [['Worked', `${d.hits} of ${d.tries} times`], ['Points if it works', d.points], ['Expected points', fmt.one(d.value)], ['Likely range', `${fmt.one(d.low)} to ${fmt.one(d.high)}`]] }))
}

export function takeaway(rows) {
  const [best, next] = rows, last = rows.at(-1), lead = best.value - next.value
  return `“${best.move}” works ${fmt.pct(best.chance)} of the time, so it is worth ${fmt.int(best.value)} points on average, ${fmt.int(lead)} more than “${next.move.toLowerCase()}”. “${last.move}” worked only ${last.hits} of ${last.tries} times.`
}
