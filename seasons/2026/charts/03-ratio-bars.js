import { d3, frame, xAxis, legend, bar, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, summarise, sortBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2026-03',
  title: 'How much did robots grow in five weeks?',
  question: 'How much did robots grow between their first event and the district championship?',
  form: 'Ratio bars',
  family: 'comparison',
  data: 'scouting_997.csv',
  scope: 'Oregon State Fair event (early March) and Pacific Northwest championship (April) 2026, robots scouted at both with at least 20 fuel in March',
  shape: '[{ team, before, after, ratio }] one row per robot, most growth first; team is empty for a fall',
  read: 'The bars start at 1x, which means no change. A bar to the right is growth and a bar to the left is a fall. Each step is a doubling or a halving, so 2x and 0.5x are equally long. A fall does not have to mean a worse robot: at the championship a robot may pass fuel or defend for stronger partners. Those robots are shown without a team number. Teleop fuel counted by one scouting team, which missed more fuel in April than in March, so real growth is a little higher.',
  adapt: 'Works for any before and after. Leave out robots that started near zero (LEAST), because their ratios jump around.',
}

const BEFORE = '2026orsal', AFTER = '2026pncmp', LEAST = 20

export function prepare({ scouting_997 }) {
  const played = scouting_997.filter((r) => r.team_matches_schedule === 1 && r.no_show !== 1)
  const perMatch = summarise(played, ['event', 'team', 'match'], { fuel: (g) => mean(g.map((r) => r.tele_fuel)) })
  const average = (event) => new Map([...groupBy(perMatch.filter((r) => r.event === event), 'team')].map(([team, g]) => [team, mean(g.map((r) => r.fuel))]))
  const before = average(BEFORE), after = average(AFTER)
  const rows = [...before].filter(([team, fuel]) => after.has(team) && fuel >= LEAST).map(([team, fuel]) => {
    const ratio = after.get(team) / fuel
    return { team: ratio >= 1 ? team : null, before: fuel, after: after.get(team), ratio }   // a fall stays without a name
  })
  return sortBy(rows, 'ratio', 'desc')
}

const grew = (d) => d.ratio >= 1
const times = (v) => (v >= 0.95 ? `${fmt.one(v)}x` : `${fmt.two(v)}x`)

export function draw(el, rows) {
  const f = frame(el, { height: 30 + rows.length * 27 + 44, margin: { top: 26, left: 40, right: 44 } })
  const step = (v) => 2 ** v, x = d3.scaleLog([step(Math.floor(Math.log2(d3.min(rows, (d) => d.ratio)))), step(Math.ceil(Math.log2(d3.max(rows, (d) => d.ratio)) * 2) / 2)], [0, f.w]).base(2)
  const y = d3.scaleBand(rows, [0, f.h]).padding(0.28), mid = (d) => y(d) + y.bandwidth() / 2 + 4

  legend(f, [{ label: 'More fuel in April', color: C.s1 }, { label: 'Less fuel in April', color: C.muted }])
  xAxis(f, x, { label: 'April fuel divided by March fuel', values: d3.range(Math.log2(x.domain()[0]), Math.log2(x.domain()[1]) + 0.01).filter(Number.isInteger).map(step), format: (v) => `${v}x`, grid: true })
  const marks = f.g.append('g').selectAll('path').data(rows).join('path').attr('fill', (d) => (grew(d) ? C.s1 : C.muted))
    .attr('d', (d) => bar(Math.min(x(1), x(d.ratio)), y(d), Math.max(2, Math.abs(x(d.ratio) - x(1))), y.bandwidth(), grew(d) ? 'right' : 'left'))
  f.g.append('line').attr('x1', x(1)).attr('x2', x(1)).attr('y1', -4).attr('y2', f.h).attr('stroke', C.ink2)
  f.g.append('text').attr('class', 'soft').attr('x', x(1)).attr('y', -10).attr('text-anchor', 'middle').text('no change')

  f.g.append('g').selectAll('text').data(rows.filter(grew)).join('text').attr('class', 'strong').attr('x', x(1) - 8).attr('y', mid).attr('text-anchor', 'end').text((d) => d.team)
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', (d) => (grew(d) ? 'strong' : 'soft')).attr('x', (d) => x(d.ratio) + (grew(d) ? 6 : -6)).attr('y', mid)
    .attr('text-anchor', (d) => (grew(d) ? 'start' : 'end')).text((d) => times(d.ratio))
  tip(marks, (d) => ({ title: grew(d) ? String(d.team) : 'Robot not named', rows: [['March, fuel per match', fmt.int(d.before)], ['April, fuel per match', fmt.int(d.after)], ['April divided by March', times(d.ratio)]] }))
}

export function takeaway(rows) {
  const [first] = rows, up = rows.filter((d) => d.ratio >= 1.1).length, most = d3.greatest(rows, (d) => d.after - d.before)
  return `${first.team} grew the most: ${fmt.one(first.ratio)} times its March fuel, from ${fmt.int(first.before)} to ${fmt.int(first.after)} a match. ${up} of ${rows.length} robots grew by at least a tenth.` +
    (most === first ? '' : ` ${most.team} added even more fuel, ${fmt.int(most.after - most.before)}, but it started higher.`)
}
