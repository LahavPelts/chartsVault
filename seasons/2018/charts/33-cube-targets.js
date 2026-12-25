import { d3, legend, rampLegend, tip, seq, inkOn, C, fmt } from '../../../lib/vault.js'
import { field } from '../../../lib/field.js'
import { sum } from '../../../lib/stats.js'

export const meta = {
  id: '2018-33',
  title: 'Where do cubes go, and how often do they miss?',
  question: 'Which targets get the most cubes from an average robot, and which are hard to hit?',
  form: 'Bubble field map',
  family: 'field',
  data: 'scouting_spartronics4915.csv',
  scope: 'Mount Vernon and Glacier Peak 2018, 807 scouted robot-matches, after auto',
  shape: '[{ place, spot, cubes, rate }] one row per target; rate is null when misses were not counted',
  read: 'All robots are drawn as if they played for blue, on the left. Circle area is cubes per robot in one match; colour is the share of tries that scored. Scouts counted misses for both switches together and not at all for the exchange, the wall slot that feeds the vault.',
  adapt: 'Put next season’s targets in PLACES: the column to count, the column with misses and the field element from season.json.',
}

const PLACES = [
  { place: 'Exchange', spot: 'blue_exchange_zone', made: 'cubes_exchange' },
  { place: 'Own switch', spot: 'blue_switch', made: 'cubes_own_switch', group: 'switch' },
  { place: 'Scale', spot: 'scale_arm', made: 'cubes_scale', group: 'scale' },
  { place: 'Opponent switch', spot: 'red_switch', made: 'cubes_opp_switch', group: 'switch' },
]
const MISSES = { switch: 'cubes_missed_switch', scale: 'cubes_missed_scale' }

export function prepare({ scouting_spartronics4915: scouting }) {
  const seen = scouting.filter((r) => r.on_schedule === 1 && r.entry === 1), total = (column) => sum(seen.map((r) => r[column]))
  return PLACES.map(({ place, spot, made, group }) => {
    const hits = sum(PLACES.filter((p) => group && p.group === group).map((p) => total(p.made)))
    return { place, spot, cubes: total(made) / seen.length, rate: group ? hits / (hits + total(MISSES[group])) : null }
  })
}

export function draw(el, rows, { season }) {
  const f = field(el, season, { margin: { top: 14, right: 2, bottom: 14, left: 2 } })
  const color = seq([0.6, 0.96]), r = d3.scaleSqrt([0, d3.max(rows, (d) => d.cubes)], [0, 1.5 * f.k]), small = f.w < 500
  const fill = (d) => (d.rate === null ? C.muted : color(d.rate)), ink = (d) => (d.rate === null ? C.ink : inkOn(fill(d)))
  const x = (d) => Math.max(r(d.cubes) + 2, f.X(f.at(d.spot).x)), y = (d) => f.Y(f.at(d.spot).y)

  legend(f, [{ label: 'number and circle size: cubes per robot in a match', color: C.muted, shape: 'dot' }])
  rampLegend(f, color, { label: 'Cubes that scored', format: fmt.pct })
  const marks = f.g.append('g').selectAll('circle').data(rows).join('circle')
    .attr('cx', x).attr('cy', y).attr('r', (d) => r(d.cubes)).attr('fill', fill).attr('stroke', C.surface).attr('stroke-width', 2)
  const label = f.g.append('g').style('pointer-events', 'none').attr('text-anchor', 'middle').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${x(d)},${y(d)})`)
  label.append('text').attr('class', 'strong').attr('y', small ? 4 : 2).style('font-size', small ? '12px' : '20px').attr('fill', ink).style('fill', ink).text((d) => fmt.one(d.cubes))
  if (!small) label.append('text').attr('y', 17).style('fill', ink).text((d) => (d.rate === null ? 'misses not counted' : fmt.pct(d.rate)))
  label.append('text').attr('class', 'halo strong').attr('y', (d) => r(d.cubes) + 15).style('font-size', small ? '10px' : '13px').text((d) => (small ? d.place.replace('Opponent', 'Their') : d.place))
  tip(marks, (d) => ({ title: d.place, rows: [['Cubes per robot and match', fmt.two(d.cubes)], ['Cubes that scored', d.rate === null ? 'misses not counted' : fmt.pct(d.rate)]] }))
}

export function takeaway(rows) {
  const [first, second] = d3.sort(rows, (d) => -d.cubes), counted = d3.sort(rows.filter((d) => d.rate !== null), (d) => d.rate), hard = counted[0], easy = counted.at(-1)
  return `The ${first.place.toLowerCase()} takes ${fmt.one(first.cubes)} cubes per robot in a match and the ${second.place.toLowerCase()} ${fmt.one(second.cubes)}. Misses are most common at the ${hard.place.toLowerCase()}: ${fmt.pct(1 - hard.rate)} of tries fail there, against ${fmt.pct(1 - easy.rate)} at the switches.`
}
