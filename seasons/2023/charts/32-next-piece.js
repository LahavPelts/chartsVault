import { d3, frame, rampLegend, tip, seq, inkOn, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2023-32',
  title: 'After a high cone, what comes next?',
  question: 'When a robot has just placed a piece, what kind of piece does it place next?',
  form: 'Transition matrix',
  family: 'flow',
  data: 'cycles_wildstang.csv',
  scope: 'Midwest and Seven Rivers regionals 2023, pieces scouted in teleop in 175 qualification matches',
  shape: '[{ from, to, count, total, share }] one row per cell; the shares of one row of the table add up to 1',
  read: 'Choose a row: that is the piece a robot just placed. The numbers beside it say what the same robot placed next, in percent, and each row adds up to 100. High, middle and low are the three rows of the grid. Outlined cells mean it repeated the same job, and the largest number of each row is bold. Pieces that scouts marked as dropped or thrown are left out.',
  adapt: 'Any list of actions in order works: name each action in STATES and return it from state().',
}

const STATES = ['High cone', 'High cube', 'Middle cone', 'Middle cube', 'Low cone', 'Low cube']
const ROW = { high: 'High', mid: 'Middle', low: 'Low', floor: 'Low' }   // one event wrote bottom-row pieces as "floor"
const state = (r) => (ROW[r.row] && r.piece ? `${ROW[r.row]} ${r.piece}` : null)

export function prepare({ cycles_wildstang }) {
  const placed = cycles_wildstang.filter((r) => r.phase === 'teleop' && r.dropped !== 1 && state(r))
  const pairs = [...groupBy(placed, (r) => `${r.event} ${r.match} ${r.team}`).values()].flatMap((g) => d3.pairs(sortBy(g, 'cycle'), (a, b) => [state(a), state(b)]))
  const count = d3.rollup(pairs, (g) => g.length, (p) => p[0], (p) => p[1])
  return STATES.flatMap((from) => {
    const total = d3.sum(count.get(from)?.values() ?? [])
    return STATES.map((to) => { const n = count.get(from)?.get(to) ?? 0; return { from, to, count: n, total, share: total ? n / total : 0 } })
  })
}

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 560, left = wide ? 122 : 76
  const f = frame(el, { height: wide ? 390 : 330, margin: { top: 58, right: 2, bottom: 4, left } })
  const x = d3.scaleBand(STATES, [0, f.w]), y = d3.scaleBand(STATES, [0, f.h]), paint = seq([0, 0.8])
  const best = new Set(d3.groups(rows, (d) => d.from).map(([, g]) => d3.greatest(g, (d) => d.share)))

  rampLegend(f, paint, { label: 'Share of next pieces', format: fmt.pct })
  const marks = f.g.append('g').selectAll('rect').data(rows).join('rect')
    .attr('x', (d) => x(d.to) + 1.5).attr('y', (d) => y(d.from) + 1.5).attr('width', x.bandwidth() - 3).attr('height', y.bandwidth() - 3).attr('rx', 3)
    .attr('fill', (d) => paint(d.share)).attr('stroke', (d) => (d.from === d.to ? C.ink : null)).attr('stroke-width', 1.5)
  f.g.append('g').style('pointer-events', 'none').attr('text-anchor', 'middle').selectAll('text').data(rows).join('text')
    .attr('class', (d) => (best.has(d) ? 'strong' : null))
    .attr('x', (d) => x(d.to) + x.bandwidth() / 2).attr('y', (d) => y(d.from) + y.bandwidth() / 2 + 5)
    .style('font-size', (d) => (best.has(d) ? (wide ? '17px' : '14px') : wide ? '13px' : '11px')).style('fill', (d) => inkOn(paint(d.share))).text((d) => fmt.pct(d.share))

  const name = f.g.append('g').selectAll('g').data(STATES).join('g').attr('transform', (s) => `translate(${-left},${y(s) + y.bandwidth() / 2})`)
  name.append('text').attr('class', 'strong').attr('y', 0).style('font-size', wide ? '13px' : '11px').text((s) => s)
  name.append('text').attr('class', 'soft').attr('y', 15).text((s) => `${fmt.int(rows.find((d) => d.from === s).total)} times`)
  const head = f.g.append('g').attr('text-anchor', 'middle').selectAll('g').data(STATES).join('g').attr('transform', (s) => `translate(${x(s) + x.bandwidth() / 2},-24)`)
  head.selectAll('text').data((s) => s.split(' ')).join('text').attr('y', (d, i) => i * 14).text((d) => d)
  f.g.append('text').attr('class', 'soft').attr('x', -left).attr('y', -10).style('font-size', '12px').text('Just placed')
  f.g.append('text').attr('class', 'soft').attr('x', 2).attr('y', -46).style('font-size', '12px').text('Placed next →')
  tip(marks, (d) => ({ title: `${d.from}, then ${d.to.toLowerCase()}`, rows: [['Times', d.count], [`Of all pieces after a ${d.from.toLowerCase()}`, fmt.pct(d.share)]] }))
}

export function takeaway(rows) {
  const same = rows.filter((d) => d.from === d.to), high = same.find((d) => d.from === 'High cone'), habit = d3.greatest(same, (d) => d.share)
  const second = d3.greatest(rows.filter((d) => d.from === high.from && d.to !== high.to), (d) => d.share)
  return `After a high cone, ${fmt.pct(high.share)} of the next pieces are high cones too, and ${fmt.pct(second.share)} are ${second.to.toLowerCase()}s. The strongest habit is the ${habit.from.toLowerCase()}: ${fmt.pct(habit.share)} are followed by another one.`
}
