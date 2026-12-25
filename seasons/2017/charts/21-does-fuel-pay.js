import { d3, frame, xAxis, yAxis, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { mean, meanInterval } from '../../../lib/stats.js'

export const meta = {
  id: '2017-21',
  title: 'Does fuel pay off?',
  question: 'Do alliances that build more steam pressure win by more?',
  form: 'Binned averages',
  family: 'relationship',
  data: 'matches.csv',
  scope: 'Four events in 2017 (Los Angeles, Carson, two in Israel), every qualification match, official scores',
  shape: '[{ bin, alliances, margin, low, high, fuel, wins }] one row per pressure group',
  read: 'Fuel shot into the boiler builds pressure, measured in kPa, and every kPa is one point. The dot is the average winning or losing margin of alliances in that group; the thin line is the 95% range, long when there are few alliances. The orange mark is what the fuel alone was worth.',
  adapt: 'Use any amount on the bottom axis: gears, cones, notes. Change EDGES so that every group keeps at least 20 alliances.',
}

const EDGES = [0, 1, 5, 10, 20, 40]    // each group runs up to the next number; 40 kPa was the ranking point

export function prepare({ matches }) {
  const quals = matches.filter((m) => m.level === 'qm'), group = (m) => d3.bisectRight(EDGES, m.kpa) - 1
  const name = (i) => (i === EDGES.length - 1 ? `${EDGES[i]}+` : EDGES[i + 1] - EDGES[i] === 1 ? `${EDGES[i]}` : `${EDGES[i]}–${EDGES[i + 1] - 1}`)
  return d3.sort([...groupBy(quals, group)], (d) => d[0]).map(([i, g]) => {
    const margin = meanInterval(g.map((m) => m.score - m.opp_score))
    return { bin: name(i), alliances: g.length, margin: margin.mean, low: margin.low, high: margin.high, fuel: mean(g.map((m) => m.kpa)), wins: mean(g.map((m) => +(m.result === 'W'))) }
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 430, margin: { top: 26, bottom: 64, right: 10 } })
  const x = d3.scaleBand(rows.map((d) => d.bin), [0, f.w]).padding(0.2), mid = (d) => x(d.bin) + x.bandwidth() / 2
  const y = d3.scaleLinear([Math.min(0, d3.min(rows, (d) => d.low)), d3.max(rows, (d) => d.high)], [f.h, 12]).nice()

  legend(f, [{ label: 'Average margin', color: C.s1, shape: 'dot' }, { label: '95% range', color: C.s1, shape: 'line' }, { label: 'Points from the fuel itself', color: C.s2, shape: 'line' }])
  yAxis(f, y, { label: 'Points ahead of the opponent', format: (v) => fmt.signed(v, 0) })
  f.g.append('line').attr('x2', f.w).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', C.ink2)
  const names = xAxis(f, x, { label: f.w < 500 ? 'Pressure (kPa), n = number of alliances' : 'Pressure built by the alliance (kPa)' })
  names.select('.domain').remove()
  names.select('.axis-label').attr('y', 52)
  names.selectAll('.tick').append('text').attr('class', 'soft').attr('y', 30).text((d, i) => (f.w < 500 ? `n ${rows[i].alliances}` : `${rows[i].alliances} alliances`))

  const g = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${mid(d)},0)`)
  g.append('line').attr('y1', (d) => y(d.low)).attr('y2', (d) => y(d.high)).attr('stroke', C.s1).attr('stroke-width', 2)
  g.append('rect').attr('x', -16).attr('width', 32).attr('height', 4).attr('y', (d) => y(d.fuel) - 2).attr('fill', C.s2).attr('stroke', C.surface)
  g.append('circle').attr('cy', (d) => y(d.margin)).attr('r', 7).attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 2)
  g.append('text').attr('class', 'strong halo').attr('x', 13).attr('y', (d) => y(d.margin) + (Math.abs(y(d.margin) - y(d.fuel)) < 12 ? (d.margin < d.fuel ? 16 : -8) : 5)).style('font-size', '13px').text((d) => fmt.signed(d.margin, 0))
  tip(g.append('rect').attr('x', -x.bandwidth() / 2).attr('width', x.bandwidth()).attr('height', f.h).attr('fill', 'transparent'), (d) => ({
    title: `${d.bin} kPa`,
    rows: [['Average margin', fmt.signed(d.margin, 0), C.s1], ['95% range', `${fmt.signed(d.low, 0)} to ${fmt.signed(d.high, 0)}`], ['Points from fuel', fmt.int(d.fuel), C.s2], ['Matches won', fmt.pct(d.wins)], ['Alliances', d.alliances]],
  }))
}

export function takeaway(rows) {
  const none = rows[0], most = rows.at(-1)
  return `Alliances with ${most.bin} kPa won ${fmt.pct(most.wins)} of their matches and finished ${fmt.int(Math.abs(most.margin))} points ${most.margin < 0 ? 'behind' : 'ahead'} on average. The fuel itself was worth ${fmt.int(most.fuel)} points. With no pressure at all the win rate was ${fmt.pct(none.wins)}.`
}
