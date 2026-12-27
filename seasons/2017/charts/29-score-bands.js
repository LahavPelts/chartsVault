import { d3, frame, xAxis, yAxis, crosshair, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2017-29',
  title: 'Did the best pull away from the rest?',
  question: 'As the season goes on, do the highest scores move away from the middle, or do the lowest fall behind?',
  form: 'Percentile bands over time',
  family: 'time',
  data: 'season_matches.csv',
  scope: 'All of 2017, every official qualification match, by week',
  shape: '[{ week, scores, p10, p25, p50, p75, p90 }] one row per week, in order',
  read: 'The line is the median: half of all alliance scores are above it. The inner band holds the middle half of the scores, the outer band the middle 80%. The two upright lines measure from the middle to the top 10% and to the lowest 10%. Weeks 7 and 8 are almost all championships, where only strong teams play; a few district championships already fall in weeks 5 and 6.',
  adapt: 'Any number with many values per week works. Change LEVELS for other bands, and CHAMPIONSHIPS to the week your championships start.',
}

const LEVELS = [10, 25, 50, 75, 90]
const CHAMPIONSHIPS = 7

export function prepare({ season_matches }) {
  const weeks = groupBy(season_matches.filter((m) => m.level === 'qm'), 'week')
  return sortBy([...weeks].map(([week, g]) => {
    const scores = g.flatMap((m) => [m.red, m.blue])
    return { week, scores: scores.length, ...Object.fromEntries(LEVELS.map((p) => [`p${p}`, quantile(scores, p / 100)])) }
  }), 'week')
}

export function draw(el, rows) {
  const f = frame(el, { height: 420, margin: { top: 26, right: 74 } })
  const x = d3.scaleLinear(d3.extent(rows, (d) => d.week), [0, f.w]), y = d3.scaleLinear([0, d3.max(rows, (d) => d.p90) * 1.05], [f.h, 0])
  const band = (lo, hi) => d3.area((d) => x(d.week), (d) => y(d[lo]), (d) => y(d[hi]))(rows)
  const start = x(CHAMPIONSHIPS - 0.5)

  f.g.append('path').attr('d', band('p10', 'p90')).attr('fill', 'var(--q2)')
  f.g.append('path').attr('d', band('p25', 'p75')).attr('fill', 'var(--q4)')
  f.g.append('path').attr('d', d3.line((d) => x(d.week), (d) => y(d.p50))(rows)).attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 2.5)
  xAxis(f, x, { label: 'Week of the season', values: rows.map((d) => d.week), format: fmt.int })
  yAxis(f, y, { label: 'Alliance score' })
  f.g.append('line').attr('x1', start).attr('x2', start).attr('y2', f.h).attr('stroke', C.axis)
  f.g.append('text').attr('class', 'soft halo').attr('x', start + 6).attr('y', f.h - 10).text('Championships')

  const last = rows.at(-1), names = { p90: 'top 10%', p75: 'top quarter', p50: 'median', p25: 'low quarter', p10: 'lowest 10%' }
  f.g.append('g').selectAll('text').data(Object.entries(names)).join('text').attr('class', ([k]) => (k === 'p50' ? 'strong' : 'soft'))
    .attr('x', f.w + 8).attr('y', ([k]) => y(last[k]) + 4).text(([, t]) => t)
  // the gaps the takeaway compares, above and below the median
  const gaps = f.g.append('g').selectAll('g').data([rows[0], lastNormal(rows)]).join('g').attr('transform', (d) => `translate(${x(d.week)},0)`)
  gaps.append('line').attr('y1', (d) => y(d.p90)).attr('y2', (d) => y(d.p10)).attr('stroke', C.ink2).attr('stroke-width', 1.5)
  gaps.append('circle').attr('cy', (d) => y(d.p50)).attr('r', 4).attr('fill', C.ink).attr('stroke', C.surface).attr('stroke-width', 1.5)
  const note = (at, text) => gaps.append('text').attr('class', 'halo').attr('x', (d, i) => (i ? -7 : 7)).attr('y', at).attr('text-anchor', (d, i) => (i ? 'end' : 'start')).text(text)
  note((d) => y(d.p90) - 6, (d) => `top 10%: ${fmt.signed(above(d), 0)}`)
  note((d) => y(d.p10) + 15, (d) => `lowest 10%: ${fmt.signed(-below(d), 0)}`)
  f.g.append('g').selectAll('text').data([rows[0], last]).join('text').attr('class', 'strong halo').attr('text-anchor', (d) => (d === last ? 'end' : 'start'))
    .attr('x', (d) => x(d.week) + (d === last ? -5 : 5)).attr('y', (d) => y(d.p50) - 8).text((d) => fmt.int(d.p50))
  crosshair(f, { xs: rows.map((d) => d.week), x, dots: (w, i) => [{ y: y(rows[i].p50), color: C.ink }] },
    (w, i) => ({ title: `Week ${w}`, rows: [...LEVELS].reverse().map((p) => [p === 50 ? 'Median' : `${p}% scored below`, fmt.int(rows[i][`p${p}`])]).concat([['Scores', fmt.int(rows[i].scores)]]) }))
}
const above = (d) => d.p90 - d.p50, below = (d) => d.p50 - d.p10
const lastNormal = (rows) => rows.filter((d) => d.week < CHAMPIONSHIPS).at(-1)

export function takeaway(rows) {
  const first = rows[0], last = lastNormal(rows)
  const verdict = above(last) > above(first) * 1.1 ? 'Yes' : 'No'
  const other = below(last) > below(first) * 1.1 ? 'The low end fell behind' : 'The low end kept up'
  return `${verdict}: from week ${first.week} to week ${last.week} the lead of the top 10% over the median went from ${fmt.int(above(first))} to ${fmt.int(above(last))} points, while the median itself rose from ${fmt.int(first.p50)} to ${fmt.int(last.p50)}. ${other}: the distance from the median down to the lowest 10% went from ${fmt.int(below(first))} to ${fmt.int(below(last))}.`
}
