import { d3, frame, xAxis, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, matchOrder } from '../../../lib/data.js'
import { sum } from '../../../lib/stats.js'

export const meta = {
  id: '2022-21',
  title: 'What does a top scorer do, cycle after cycle?',
  question: 'How regular is one of the best robots, and did it get better from event to event?',
  form: 'Event raster',
  family: 'time',
  data: 'cycles_wildstang.csv',
  scope: 'Robot 111 at three events in 2022, its teleop cycles in 30 qualification matches',
  shape: '[{ event, match, cycle, made, missed, location, defended }] one row per cycle that had a shot',
  read: 'Each row is a match and each tick is one cycle: collect cargo, drive, shoot. A robot can carry two balls. A tall tick made both, a half tick made one, a small grey mark made none. '
    + 'Ticks follow the order of the cycles. Their distance is not time, because scouts did not write down times. One Midwest match without any cycle is left out.',
  adapt: 'Works for any list of repeated actions with an outcome. Change TEAM and EVENTS, and the outcomes in KINDS.',
}

const TEAM = 111
const EVENTS = { '2022ilpe': ['Central Illinois', 'week 3'], '2022ilch': ['Midwest Regional', 'week 6'], '2022new': ['Newton division', 'championship'] }   // in the order played
const KINDS = [
  { label: 'Both balls in', color: C.s3, from: 0, to: 1 },
  { label: 'One ball in', color: C.s1, from: 0.45, to: 1 },
  { label: 'None in', color: C.muted, from: 0.78, to: 1 },
]
const kind = (d) => KINDS[d.made >= 2 ? 0 : d.made === 1 ? 1 : 2]

export function prepare({ cycles_wildstang }) {
  const own = cycles_wildstang.filter((r) => r.team === TEAM && r.phase === 'teleop' && r.event in EVENTS)
    .map((r) => ({ event: r.event, match: r.match, made: r.high_made + r.low_made, missed: r.high_missed + r.low_missed, location: r.location.replace('_', ' '), defended: !!r.defended }))
    .filter((r) => r.made + r.missed > 0)
  return Object.keys(EVENTS).flatMap((event) => [...groupBy(own.filter((r) => r.event === event), 'match')]
    .sort((a, b) => matchOrder(a[0]) - matchOrder(b[0]))
    .flatMap(([, g]) => g.map((r, i) => ({ ...r, cycle: i + 1 }))))
}

export function draw(el, rows) {
  const narrow = el.clientWidth < 500, line = 15, gap = narrow ? 34 : 18
  const groups = [...groupBy(rows, 'event')].map(([event, g]) => ({ event, matches: [...groupBy(g, 'match')] }))
  let at = narrow ? 20 : 0
  for (const g of groups) { g.y = at; at += g.matches.length * line + gap }
  const f = frame(el, { height: at - gap + 66, margin: { top: 22, left: narrow ? 42 : 156, right: 46 } })
  const last = d3.max(rows, (d) => d.cycle), x = d3.scaleLinear([0.5, last + 0.5], [0, f.w]), tall = line - 3
  const row = new Map(groups.flatMap((g) => g.matches.map(([match], i) => [g.event + match, g.y + i * line])))

  legend(f, KINDS.map((k) => ({ label: k.label, color: k.color })))
  xAxis(f, x, { label: 'Cycle number in teleop (order, not time)', values: d3.range(1, last + 1, narrow ? 3 : 1), format: fmt.int })
  const lines = f.g.append('g').selectAll('g').data(groups.flatMap((g) => g.matches.map(([match, cycles]) => ({ match, cycles, y: row.get(g.event + match) })))).join('g').attr('transform', (d) => `translate(0,${d.y})`)
  lines.append('line').attr('x2', f.w).attr('y1', tall + 0.5).attr('y2', tall + 0.5).attr('stroke', C.grid)
  lines.append('text').attr('class', 'soft').attr('x', -8).attr('y', tall - 1).attr('text-anchor', 'end').text((d) => d.match)
  lines.append('text').attr('x', f.w + 36).attr('y', tall - 1).attr('text-anchor', 'end').text((d) => sum(d.cycles.map((c) => c.made)))
  f.g.append('text').attr('class', 'soft').attr('x', f.w + 44).attr('y', -10).attr('text-anchor', 'end').text('Balls made')

  const heads = f.g.append('g').selectAll('text').data(groups).join('text').attr('x', -f.margin.left + 2).attr('y', (g) => g.y + (narrow ? -7 : tall - 1))
  heads.append('tspan').style('font-weight', 650).text((g) => EVENTS[g.event][0])
  heads.append('tspan').attr('x', narrow ? null : -f.margin.left + 2).attr('dx', narrow ? 6 : null).attr('dy', narrow ? 0 : 15).style('fill', C.ink2).text((g) => EVENTS[g.event][1])

  const wide = Math.min(9, f.w / last - 3)
  const marks = f.g.append('g').selectAll('rect').data(rows).join('rect')
    .attr('x', (d) => x(d.cycle) - wide / 2).attr('width', wide).attr('y', (d) => row.get(d.event + d.match) + kind(d).from * tall)
    .attr('height', (d) => (kind(d).to - kind(d).from) * tall).attr('rx', 1).attr('fill', (d) => kind(d).color)
  tip(marks, (d) => ({ title: `${d.match}, cycle ${d.cycle}`, rows: [['Balls made', d.made], ['Balls missed', d.missed], ['Shot from', d.location], ['Defended', d.defended ? 'yes' : 'no']] }))
}

export function takeaway(rows) {
  const groups = [...groupBy(rows, 'event')], both = (g) => g.filter((d) => d.made >= 2).length / g.length
  const perMatch = (g) => sum(g.map((d) => d.made)) / new Set(g.map((d) => d.match)).size
  const cycles = (g) => g.length / new Set(g.map((d) => d.match)).size
  const [from, a] = groups[0], [to, b] = groups.at(-1)
  return `At ${EVENTS[from][0]}, ${TEAM} made both balls in ${fmt.pct(both(a))} of its cycles, at the ${EVENTS[to][0]} in ${fmt.pct(both(b))}. It also went from ${fmt.one(cycles(a))} to ${fmt.one(cycles(b))} cycles a match. Together that is ${fmt.one(perMatch(b))} balls a match in teleop instead of ${fmt.one(perMatch(a))}.`
}
