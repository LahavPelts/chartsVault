import { d3, frame, legend, bar, tip, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2026-38',
  title: 'Do scouts count or guess?',
  question: 'Do the fuel counts of three scouting teams end in 0 and 5 more often than real counts would?',
  form: 'Digit preference chart',
  family: 'quality',
  data: ['scouting_4061.csv', 'scouting_997.csv', 'scouting_4089.csv'],
  scope: 'Pacific Northwest championship 2026, teleop fuel in every scouting report, the same event scouted by three teams',
  shape: '[{ source, counts, round, digits: [{ digit, count, share }] }] one row per scouting team; round is the share that ends in 0 or 5',
  read: 'Look only at the last digit of every count: 47 ends in 7. When people really count, all ten digits come up about equally often, 10% each (dashed line). When they estimate, they like round numbers, so 0 and 5 stand out. Only counts of 10 or more are used. An even spread is a good sign but no proof: Team A’s app adds up many bursts of shooting, and a sum hides round guesses. An estimate is not useless, but do not trust small differences between robots that were estimated.',
  adapt: 'Add your own file to SOURCES with the column that holds the count. Any number that people type in can be tested like this.',
}

const EVENT = '2026pncmp', SMALLEST = 10, EVEN = 0.1
const SOURCES = [   // name on the chart, file, column
  { source: 'Team A', file: 'scouting_4089', column: 'tele_fuel' },
  { source: 'Team B', file: 'scouting_4061', column: 'tele_fuel' },
  { source: 'Team C', file: 'scouting_997', column: 'tele_fuel' },
]

export function prepare(files) {
  return SOURCES.map(({ source, file, column }) => {
    const values = files[file].filter((r) => r.event === EVENT && r[column] >= SMALLEST).map((r) => r[column])
    const digits = d3.range(10).map((digit) => { const count = values.filter((v) => v % 10 === digit).length; return { digit, count, share: count / values.length } })
    return { source, counts: values.length, round: digits[0].share + digits[5].share, digits }
  })
}

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 520, across = small ? 1 : rows.length, gap = 26, plot = small ? 104 : 250, line = plot + 82
  const f = frame(el, { height: line * Math.ceil(rows.length / across) + 4, margin: { top: 0, right: 4, bottom: 0, left: 4 } }), w = (f.w - gap * (across - 1)) / across
  const x = d3.scaleBand(d3.range(10), [0, w]).paddingInner(0.14), y = d3.scaleLinear([0, d3.max(rows, (d) => d3.max(d.digits, (q) => q.share))], [plot, 0]), round = (d) => d.digit % 5 === 0
  legend(f, [{ label: 'ends in 0 or 5', color: C.s2 }, { label: 'other last digits', color: C.muted }, { label: 'real counting, 10% each', color: C.ink2, shape: 'dash' }])

  const side = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(${(i % across) * (w + gap)},${Math.floor(i / across) * line + 58})`)
  side.append('text').attr('class', 'strong').attr('y', -42).style('font-size', '14px').text((d) => d.source)
  side.append('text').attr('class', 'soft').attr('y', -26).text((d) => `${fmt.pct(d.round)} of ${fmt.int(d.counts)} counts end in 0 or 5`)
  const marks = side.append('g').selectAll('path').data((d) => d.digits.map((q) => ({ ...q, source: d }))).join('path')
    .attr('d', (d) => bar(x(d.digit), y(d.share), x.bandwidth(), plot - y(d.share), 'up', 2)).attr('fill', (d) => (round(d) ? C.s2 : C.muted))
  side.append('line').attr('class', 'ref').attr('x2', w).attr('y1', y(EVEN)).attr('y2', y(EVEN))
  side.append('g').attr('text-anchor', 'middle').selectAll('text').data(x.domain()).join('text').attr('x', (d) => x(d) + x.bandwidth() / 2).attr('y', plot + 15).text((d) => d)
  side.append('g').attr('text-anchor', 'middle').selectAll('text').data((d) => d.digits.filter((q) => round(q))).join('text').attr('class', 'strong halo').attr('x', (d) => x(d.digit) + x.bandwidth() / 2).attr('y', (d) => y(d.share) - 5).text((d) => fmt.pct(d.share))
  tip(marks, (d) => ({ title: `${d.source.source}: counts that end in ${d.digit}`, rows: [['Share', fmt.pct1(d.share)], ['Counts', `${d.count} of ${d.source.counts}`]] }))
}

export function takeaway(rows) {
  const [exact, , loose] = d3.sort(rows, (d) => d.round), even = 2 * EVEN
  return `${loose.source} ${loose.round > 2 * even ? 'often estimates' : 'comes closest to estimating'}: ${fmt.pct(loose.round)} of its counts end in 0 or 5, where real counting gives about ${fmt.pct(even)}. ${exact.source} is at ${fmt.pct(exact.round)}${exact.round - even < 0.04 ? ', close to what real counting gives' : ', which is still more than chance'}.`
}
