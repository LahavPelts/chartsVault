import { d3, frame, xAxis, yAxis, legend, bar, tip, C, roomFor, fmt } from '../../../lib/vault.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2017-08',
  title: 'How does a winning score add up?',
  question: 'What did it take to win a match on Einstein, the final round of the championship?',
  form: 'Waterfall chart',
  family: 'composition',
  data: 'matches.csv',
  scope: 'Einstein in Houston 2017, the winning alliance of each of the 17 playoff matches',
  shape: '[{ part, value, from, to, matches }] one row per step, in the order points are explained',
  read: 'Start at the top. Every bar begins where the one before it ended, so its length is what that part adds. The last bar is the average winning score. The playoff bonus is 100 points for four rotors and 20 for 40 kPa of steam pressure. Fouls are points given by the opponent’s mistakes. All numbers are official.',
  adapt: 'List the parts of your game’s score in PARTS. They must add up to the final score, fouls included.',
}

const EVENT = '2017cmptx'
const PARTS = {
  'Cross the base line': 'auto_mobility_points',
  'Rotors in auto': 'auto_rotor_points',
  'Rotors in teleop': 'teleop_rotor_points',
  'Fuel': 'kpa',
  'Climbs': 'takeoff_points',
  'Playoff bonus': 'playoff_bonus',
  'Fouls by the opponent': 'foul',
}

export function prepare({ matches }) {
  const wins = matches.filter((m) => m.event === EVENT && m.result === 'W')
  let at = 0
  const steps = Object.entries(PARTS).map(([part, column]) => { const value = mean(wins.map((m) => m[column])); at += value; return { part, value, from: at - value, to: at, matches: wins.length } })
  return [...steps, { part: 'Winning score', value: at, from: 0, to: at, matches: wins.length }]
}

export function draw(el, rows) {
  const f = frame(el, { height: 8 + rows.length * 42 + 44, margin: { top: 8, left: roomFor(rows.map((d) => d.part)), right: 42 } })
  const total = rows.at(-1), x = d3.scaleLinear([0, total.to], [0, f.w]), y = d3.scaleBand(rows.map((d) => d.part), [0, f.h]).padding(0.42), h = y.bandwidth()
  const color = (d) => (d === total ? C.s2 : C.s1)

  legend(f, [{ label: 'Adds to the score', color: C.s1 }, { label: 'Average winning score', color: C.s2 }])
  xAxis(f, x, { label: 'Points per match', grid: true })
  yAxis(f, y)

  f.g.append('g').attr('stroke', C.ink2).selectAll('line').data(rows.slice(1)).join('line')
    .attr('x1', (d, i) => x(rows[i].to)).attr('x2', (d, i) => x(rows[i].to)).attr('y1', (d, i) => y(rows[i].part) + h).attr('y2', (d) => y(d.part))
  const marks = f.g.append('g').selectAll('path').data(rows).join('path')
    .attr('d', (d) => bar(x(d.from), y(d.part), x(d.to) - x(d.from), h)).attr('fill', color)
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong halo')
    .attr('x', (d) => x(d.to) + 6).attr('y', (d) => y(d.part) + h / 2 + 4).text((d) => (d === total ? '' : '+') + fmt.int(d.value))
  tip(marks, (d) => ({ title: d.part, rows: [['Points per match', fmt.one(d.value), color(d)], ['Share of the score', fmt.pct(d.value / total.value)], ['Score so far', fmt.int(d.to)]] }))
}

export function takeaway(rows) {
  const total = rows.at(-1), [a, b] = d3.sort(rows.slice(0, -1), (d) => -d.value)
  return `An average winner scored ${fmt.int(total.value)} points. ${a.part} (${fmt.int(a.value)}) and ${b.part.toLowerCase()} (${fmt.int(b.value)}) together make ${fmt.pct((a.value + b.value) / total.value)} of it; fuel adds only ${fmt.int(rows.find((d) => d.part === 'Fuel').value)}.`
}
