import { d3, frame, xAxis, yAxis, legend, roomFor, tip, C, fmt, cased } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2024-03',
  title: 'Where was the gap between alliances widest?',
  question: 'At which championship did strong and weak alliances score most differently?',
  form: 'Floating range bars',
  family: 'distribution',
  data: ['season_matches.csv', 'events.csv'],
  scope: 'The 17 district championship fields of 2024, qualification matches, official scores',
  shape: '[{ event, name, alliances, low, mid, high }] one row per event, widest range first',
  read: 'Each bar covers the middle 80% of alliance scores at one event: 1 in 10 alliances scored less than its left end, 1 in 10 scored more than its right end. The dark line is the median, the score in the middle. The widest range is at the top. Each event has only 150 to 240 scores, so a difference of a few points between two events can be luck.',
  adapt: 'Change TYPE to compare regionals or world championship divisions. Any number you have many times per group works: cycle times, notes, fouls.',
}

const TYPE = 'district_cmp'
const LEAST = 100   // alliance scores needed; the small finals-only events are left out
const NAMES = {
  '2024iscmp': 'Israel', '2024gacmp': 'Peachtree', '2024oncmp1': 'Ontario (Technology)', '2024oncmp2': 'Ontario (Science)', '2024txcmp1': 'Texas (Apollo)', '2024txcmp2': 'Texas (Mercury)',
  '2024micmp1': 'Michigan (DTE Energy)', '2024micmp2': 'Michigan (Ford)', '2024micmp3': 'Michigan (Aptiv)', '2024micmp4': 'Michigan (Consumers)', '2024pncmp': 'Pacific Northwest',
  '2024necmp1': 'New England (Meir)', '2024necmp2': 'New England (Wilson)', '2024nccmp': 'North Carolina', '2024chcmp': 'Chesapeake', '2024incmp': 'Indiana', '2024mrcmp': 'Mid-Atlantic',
}

export function prepare({ season_matches, events }) {
  const type = new Map(events.map((e) => [e.event, e]))
  const rows = [...groupBy(season_matches.filter((m) => m.level === 'qm' && type.get(m.event)?.type === TYPE), 'event')].map(([event, g]) => {
    const scores = g.flatMap((m) => [m.red, m.blue]).filter((s) => s > 0)   // 0 is a disqualification
    return { event, name: NAMES[event] ?? type.get(event).name, alliances: scores.length, low: quantile(scores, 0.1), mid: quantile(scores, 0.5), high: quantile(scores, 0.9) }
  })
  return sortBy(rows.filter((d) => d.alliances >= LEAST), (d) => d.high - d.low, 'desc')
}

export function draw(el, rows) {
  const f = frame(el, { height: 24 + rows.length * 24 + 44, margin: { top: 22, left: roomFor(rows.map((d) => d.name)), right: 52 } })
  const x = d3.scaleLinear([d3.min(rows, (d) => d.low), d3.max(rows, (d) => d.high)], [0, f.w]).nice()
  const y = d3.scaleBand(rows.map((d) => d.name), [0, f.h]).padding(0.34)

  xAxis(f, x, { label: 'Alliance score', grid: true })
  yAxis(f, y)
  legend(f, [{ label: 'Middle 80% of scores', color: C.s1 }, { label: 'Median', color: C.ink, shape: 'line' }])
  const bars = f.g.append('g').selectAll('rect').data(rows).join('rect')
    .attr('x', (d) => x(d.low)).attr('width', (d) => x(d.high) - x(d.low)).attr('y', (d) => y(d.name)).attr('height', y.bandwidth()).attr('rx', 3)
    .attr('fill', C.s1)
  cased(f.g.append('g').style('pointer-events', 'none').selectAll('line').data(rows).join('line')
    .attr('x1', (d) => x(d.mid)).attr('x2', (d) => x(d.mid)).attr('y1', (d) => y(d.name) - 2).attr('y2', (d) => y(d.name) + y.bandwidth() + 2).attr('stroke', C.ink).attr('stroke-width', 2.5))
  f.g.append('text').attr('class', 'soft').attr('x', f.w + 44).attr('y', -8).attr('text-anchor', 'end').text('Range')
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong').attr('text-anchor', 'end')
    .attr('x', f.w + 44).attr('y', (d) => y(d.name) + y.bandwidth() / 2 + 4).text((d) => fmt.int(d.high - d.low))
  tip(bars, (d) => ({ title: d.name, rows: [['1 in 10 scored more than', fmt.int(d.high)], ['Median', fmt.int(d.mid)], ['1 in 10 scored less than', fmt.int(d.low)], ['Alliance scores', d.alliances]] }))
}

export function takeaway(rows) {
  const gap = (d) => fmt.int(d.high - d.low), wide = rows[0], even = rows.filter((d) => gap(d) === gap(rows.at(-1))).map((d) => d.name)
  return `${wide.name} had the widest range: a strong alliance scored ${fmt.int(wide.high)}, a weak one ${fmt.int(wide.low)}. The most even scores came from ${even.join(' and ')}, with ${gap(rows.at(-1))} points between them instead of ${gap(wide)}.`
}
