import { d3, frame, xAxis, yAxis, legend, bar, tip, inkOn, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2023-06',
  title: 'How many links are behind a big score?',
  question: 'How many links does an alliance usually make when it reaches 100, 150 or 200 points?',
  form: 'Stacked histogram',
  family: 'distribution',
  data: 'matches.csv',
  scope: 'FIRST Championship 2023, all 8 divisions, 1,035 qualification matches',
  shape: '[{ event, match, alliance, score, links }] one row per alliance and match',
  read: 'Each column counts the alliances that scored in a range of 10 points. Its blocks show how many links they made. A link is three filled places next to each other in one row, worth 5 points. The stronger the colour, the more links. All numbers are official.',
  adapt: 'Split any score histogram by one more fact: climbs, coral on the top level, auto wins. Three or four ordered groups in GROUPS are enough.',
}

const DIVISIONS = ['arc', 'cur', 'dal', 'gal', 'hop', 'joh', 'mil', 'new'].map((d) => '2023' + d)
const BIN = 10
const GROUPS = [   // drawn from the bottom up
  { label: '5 or more links', from: 5, to: 9, color: 'var(--q8)' },
  { label: '3 or 4 links', from: 3, to: 4, color: 'var(--q5)' },
  { label: '0 to 2 links', from: 0, to: 2, color: 'var(--q2)' },
]

export function prepare({ matches }) {
  return matches.filter((m) => DIVISIONS.includes(m.event) && m.level === 'qm' && m.links !== null)
    .map(({ event, match, alliance, score, links }) => ({ event, match, alliance, score, links }))
}

/** Score bins with the number of alliances in each link group. */
function columns(rows) {
  const start = Math.floor(d3.min(rows, (d) => d.score) / BIN) * BIN, end = (Math.floor(d3.max(rows, (d) => d.score) / BIN) + 1) * BIN
  return d3.bin().value((d) => d.score).domain([start, end]).thresholds(d3.range(start, end, BIN))(rows)
    .map((b) => ({ x0: b.x0, x1: b.x1, all: b.length, counts: GROUPS.map((g) => b.filter((d) => d.links >= g.from && d.links <= g.to).length) }))
}
/** The lowest score from which most alliances, bin after bin, are in the group with the most links. */
const turning = (bins) => bins.find((b, i) => bins.slice(i).every((q) => q.counts[0] >= q.all / 2)).x0

export function draw(el, rows) {
  const f = frame(el, { height: 420, margin: { top: 50, left: 44, right: 10 } }), bins = columns(rows), turn = turning(bins)
  const x = d3.scaleLinear([bins[0].x0, bins.at(-1).x1], [0, f.w]), y = d3.scaleLinear([0, d3.max(bins, (b) => b.all)], [f.h, 0]).nice()
  legend(f, GROUPS.toReversed())
  xAxis(f, x, { label: 'Alliance score' })
  yAxis(f, y, { label: 'Alliances' })

  const blocks = bins.flatMap((b) => {
    let at = 0
    const parts = GROUPS.map((g, i) => { const n = b.counts[i], p = { ...g, b, n, from: at }; at += n; return p }).filter((p) => p.n)
    return parts.map((p, i) => ({ ...p, last: i === parts.length - 1 }))
  })
  const marks = f.g.append('g').selectAll('path').data(blocks).join('path').attr('fill', (p) => p.color).attr('d', (p) => {
    const high = y(p.from) - y(p.from + p.n), gap = p.last || high < 4 ? 0 : 1.5
    return bar(x(p.b.x0) + 1, y(p.from + p.n) + gap, x(p.b.x1) - x(p.b.x0) - 2, high - gap, 'up', p.last ? 2 : 0)
  })
  f.g.append('path').attr('fill', 'none').attr('stroke', 'var(--ink)').attr('stroke-width', 1.5).attr('d', `M${x(turn)},${f.h}V-20h12`)
  f.g.append('text').attr('class', 'strong').attr('x', x(turn) + 17).attr('y', -16).style('font-size', '12px').text(`From ${turn} points`)
  f.g.append('text').attr('class', 'soft halo').attr('x', x(turn) + 17).attr('y', -2).text(f.w < 400 ? '5 or more links is normal' : 'most alliances have 5 or more links')
  if (f.w > 500) f.g.append('g').selectAll('text').data(blocks.filter((p) => y(0) - y(p.n) > 18)).join('text')
    .attr('x', (p) => x((p.b.x0 + p.b.x1) / 2)).attr('y', (p) => y(p.from + p.n / 2) + 4).attr('text-anchor', 'middle').style('fill', (p) => inkOn(p.color)).text((p) => p.n)
  tip(marks, (p) => ({ title: `${p.b.x0} to ${p.b.x1 - 1} points`, rows: GROUPS.map((g, i) => [g.label, fmt.pct(p.b.counts[i] / p.b.all), g.color]).concat([['Alliances', p.b.all]]) }))
}

export function takeaway(rows) {
  const turn = turning(columns(rows)), big = rows.filter((d) => d.score >= 150), less = big.filter((d) => d.links < 5).length
  return `From ${turn} points up, most alliances have at least 5 links. Of the ${fmt.int(big.length)} scores of 150 or more, only ${less} came with fewer than 5 links.`
}
