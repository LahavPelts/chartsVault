import { d3, frame, xAxis, yAxis, refLine, legend, tip, C, fmt } from '../../../lib/vault.js'
import { summarise, sortBy } from '../../../lib/data.js'
import { mean, median } from '../../../lib/stats.js'

export const meta = {
  id: '2026-02',
  title: 'How many times better is the best scorer?',
  question: 'How much more fuel does the best robot score than a typical one?',
  form: 'Dot plot on a log scale',
  family: 'comparison',
  data: 'scouting_4089.csv',
  scope: 'Pacific Northwest championship 2026, 87 qualification matches, 19 of 50 robots',
  shape: '[{ team, place, of, fuel, typical }] one row per robot shown, best first; only the best robots keep their team number',
  read: 'Every step to the right means twice as much fuel: 16, 32, 64, 128. On this kind of axis, called a log scale, equal distances are equal multiples, so big and small robots can be compared fairly. There is no zero on it, which is why these are dots and not bars. The five best robots have names; below them every third place is shown. The last three robots scored too little to fit. Fuel in teleop without auto, counted by scouts; several scouts on one robot are averaged.',
  adapt: 'Good for any count where the best is many times the typical one. Change NAMED and STEP to show more or fewer robots.',
}

const NAMED = 5, STEP = 3, LEAST = 8   // robots below LEAST fuel would stretch the axis

export function prepare({ scouting_4089 }) {
  const perMatch = summarise(scouting_4089, ['team', 'match'], { fuel: (g) => mean(g.map((r) => r.tele_fuel)) })
  const robots = sortBy(summarise(perMatch, 'team', { fuel: (g) => mean(g.map((r) => r.fuel)) }), 'fuel', 'desc')
  const typical = median(robots.map((r) => r.fuel))
  return robots.map((r, i) => ({ team: i < NAMED ? r.team : null, place: i + 1, of: robots.length, fuel: r.fuel, typical }))
    .filter((r) => r.fuel >= LEAST && (r.place <= NAMED || (r.place - NAMED) % STEP === 0))
}

const times = (d) => d.fuel / d.typical

export function draw(el, rows) {
  const f = frame(el, { height: 480, margin: { top: 26, left: 62, right: 42 } }), named = (d) => d.place <= NAMED
  const x = d3.scaleLog([LEAST, rows[0].fuel * 1.4], [0, f.w]).base(2)
  const y = d3.scalePoint(rows.map((d) => d.place), [0, f.h]).padding(0.6), name = new Map(rows.map((d) => [d.place, named(d) ? d.team : fmt.nth(d.place)]))

  legend(f, [{ label: 'Five best robots', color: C.s2, shape: 'dot' }, { label: 'Every third robot after them', color: C.s1, shape: 'dot' }])
  xAxis(f, x, { label: 'Teleop fuel per match, each step doubles', values: d3.range(0, 12).map((p) => 2 ** p).filter((v) => v >= LEAST && v <= x.domain()[1]), format: fmt.int, grid: true })
  yAxis(f, y, { format: (p) => name.get(p), grid: false }).selectAll('.tick text').style('font-weight', (p) => (p <= NAMED ? 650 : 400)).style('fill', (p) => (p <= NAMED ? C.ink : C.ink2))
  f.g.append('g').attr('stroke', C.grid).selectAll('line').data(rows).join('line').attr('x2', f.w).attr('y1', (d) => y(d.place)).attr('y2', (d) => y(d.place))
  f.g.append('g').attr('stroke-width', 2).selectAll('line').data(rows.filter(named)).join('line')
    .attr('x1', x(rows[0].typical)).attr('x2', (d) => x(d.fuel)).attr('y1', (d) => y(d.place)).attr('y2', (d) => y(d.place)).attr('stroke', C.muted)
  refLine(f, { x: rows[0].typical, scale: x, label: `typical robot: ${fmt.int(rows[0].typical)}` }).select('text').attr('y', -8).attr('x', x(rows[0].typical)).attr('text-anchor', 'middle')

  const marks = f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.fuel)).attr('cy', (d) => y(d.place)).attr('r', 6)
    .attr('fill', (d) => (named(d) ? C.s2 : C.s1)).attr('stroke', C.surface).attr('stroke-width', 2)
  f.g.append('g').selectAll('text').data(rows.filter(named)).join('text').attr('class', 'strong halo')
    .attr('x', (d) => x(d.fuel) + 11).attr('y', (d) => y(d.place) + 4).text((d) => `${fmt.one(times(d))}x`)
  tip(marks, (d) => ({ title: named(d) ? String(d.team) : `${fmt.nth(d.place)} of ${d.of}`, rows: [['Teleop fuel per match', fmt.one(d.fuel)], ['Times a typical robot', `${fmt.two(times(d))}x`]] }))
}

export function takeaway(rows) {
  const [first, second] = rows, steps = Math.log2(times(first))
  return `${first.team} scores ${fmt.int(first.fuel)} fuel a match, ${fmt.one(times(first))} times a typical robot. That is ${fmt.one(steps)} doublings. It is also ${fmt.one(first.fuel / second.fuel)} times ${second.team} in second place.`
}
