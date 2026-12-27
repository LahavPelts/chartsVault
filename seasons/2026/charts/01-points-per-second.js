import { d3, frame, xAxis, yAxis, legend, tip, C, fmt, inkOn } from '../../../lib/vault.js'
import { mean, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2026-01',
  title: 'When in the match does fuel come fastest?',
  question: 'In which part of the match does an alliance score the most fuel per second?',
  form: 'Variable-width columns',
  family: 'composition',
  data: ['matches.csv', 'events.csv'],
  scope: 'The 8 Championship divisions 2026, all qualification and playoff matches',
  shape: '[{ part, short, seconds, fuel, rate, on }] one row per part of the match, in playing order',
  read: 'A column is as wide as that part of the match is long, and as high as the fuel scored per second. So its area is the fuel: a wide, low column can hold as much as a narrow, high one. Each fuel is 1 point. The hub of an alliance is switched on for only two of the four 25 second shifts in teleop; the chart calls these its first and second shift. In the other two, 50 seconds in all, fuel does not count. They are drawn at the end, but in a real match they lie between the shifts. Official scores, average of one alliance.',
  adapt: 'List the parts of the next game in PARTS with their length in seconds and the column that holds the points.',
}

const PARTS = [
  { part: 'Auto', short: 'Auto', seconds: 20, column: 'auto_fuel' },
  { part: 'Transition', short: 'Tr.', seconds: 10, column: 'transition_fuel' },
  { part: 'First shift', short: '1st on', seconds: 25, column: 'first_shift_fuel' },
  { part: 'Second shift', short: '2nd on', seconds: 25, column: 'second_shift_fuel' },
  { part: 'Endgame', short: 'End', seconds: 30, column: 'endgame_fuel' },
  { part: 'Hub off', short: 'Hub off', seconds: 50, column: null },
]
const CLOSE = 0.1   // rates this close count as equally fast

export function prepare({ matches, events }) {
  const divisions = new Set(events.filter((e) => e.type === 'champs_div').map((e) => e.event))
  const played = matches.filter((m) => divisions.has(m.event) && m.score > 0 && m.auto_fuel !== null)
  return PARTS.map(({ part, short, seconds, column }) => {
    const fuel = column ? mean(played.map((m) => m[column])) : 0
    return { part, short, seconds, fuel, rate: fuel / seconds, on: Boolean(column) }
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 400, margin: { top: 28, right: 12, bottom: 58 } }), narrow = f.w < 500
  const total = sum(rows.map((d) => d.seconds)), top = d3.max(rows, (d) => d.rate), fast = (d) => top - d.rate < CLOSE
  const x = d3.scaleLinear([0, total], [0, f.w]), y = d3.scaleLinear([0, top * 1.08], [f.h, 0])
  const columns = rows.map((d, i) => ({ ...d, from: sum(rows.slice(0, i).map((r) => r.seconds)) })), middle = (d) => x(d.from + d.seconds / 2)

  legend(f, [{ label: 'Hub on, fastest', color: C.s2 }, { label: 'Hub on, slower', color: C.s1 }, { label: 'Hub off, no points', color: C.muted }])
  xAxis(f, x, { label: 'Seconds of the match', values: [], format: () => '' }).select('.axis-label').attr('y', 50)
  yAxis(f, y, { label: 'Fuel per second' })

  const marks = f.g.append('g').selectAll('rect').data(columns).join('rect')
    .attr('x', (d) => x(d.from) + 1).attr('width', (d) => x(d.seconds) - 2)
    .attr('y', (d) => (d.on ? y(d.rate) : f.h - 4)).attr('height', (d) => (d.on ? f.h - y(d.rate) : 4))
    .attr('fill', (d) => (fast(d) ? C.s2 : d.on ? C.s1 : C.muted))
  const write = (text, at, cls, fill = C.ink) => f.g.append('g').style('pointer-events', 'none').selectAll('text').data(columns).join('text')
    .attr('class', cls).attr('x', middle).attr('y', at).attr('text-anchor', 'middle').style('fill', fill).text(text)
  write((d) => (d.on ? fmt.one(d.rate) : '0'), (d) => (d.on ? y(d.rate) : f.h - 4) - 6, 'strong')
  write((d) => (d.on ? fmt.int(d.fuel) : ''), (d) => (y(d.rate) + f.h) / 2, 'strong', (d) => inkOn(fast(d) ? C.s2 : C.s1))
  if (!narrow) write((d) => (d.on ? 'fuel' : ''), (d) => (y(d.rate) + f.h) / 2 + 14, '', (d) => inkOn(fast(d) ? C.s2 : C.s1))
  write((d) => (narrow ? d.short : d.part), f.h + 17, '')
  write((d) => `${d.seconds} s`, f.h + 32, 'soft')
  tip(marks, (d) => ({ title: d.part, rows: [['Fuel per second', fmt.one(d.rate)], ['Length', `${d.seconds} s`], ['Fuel in this part', fmt.int(d.fuel)]] }))
}

export function takeaway(rows) {
  const on = d3.sort(rows.filter((d) => d.on), (d) => -d.rate), [first, second] = on, slow = on.at(-1), biggest = d3.greatest(on, (d) => d.fuel)
  const close = first.rate - second.rate < CLOSE
  return `${first.part}${close ? ` and ${second.part.toLowerCase()} share the top speed:` : ' is fastest:'} ${fmt.one(first.rate)} fuel per second, against ${fmt.one(slow.rate)} in the ${slow.part.toLowerCase()}. ${biggest.part} brings the most fuel in total, ${fmt.int(biggest.fuel)}.`
}
