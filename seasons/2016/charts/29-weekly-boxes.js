import { d3, frame, xAxis, yAxis, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { boxStats } from '../../../lib/stats.js'

export const meta = {
  id: '2016-29',
  title: 'Did scores rise every week?',
  question: 'How did the spread of alliance scores change from the first week of the season to the Championship?',
  form: 'Box plots over time',
  family: 'time',
  data: 'season_matches.csv',
  scope: 'Every official event of 2016, all qualification matches (scores of 0, given to disqualified alliances, are left out)',
  shape: '[{ week, label, n, q1, median, q3, low, high, outliers }] one row per week',
  read: 'Each box holds the middle half of that week’s alliance scores. The line across it is the median: half of the scores are above it. The thin whiskers reach the last normal scores and dots are unusual ones. Teal weeks are regional and district events. In the orange weeks only teams that had qualified could play: the district championships in week 7, then the Championship. Week 0 is a single event.',
  adapt: 'Works for any score with a week or a date. Keep to one level of play: playoff scores include extra bonus points in most seasons.',
}

const LEVEL = 'qm'
const NAMES = { 8: 'Champs' }   // weeks with a better name than their number
const QUALIFIED = [7, 8]        // weeks when only teams that qualified could play

export function prepare({ season_matches }) {
  const weeks = groupBy(season_matches.filter((m) => m.level === LEVEL), 'week')
  return sortBy([...weeks].map(([week, g]) => ({ week, label: NAMES[week] ?? `Week ${week}`, ...boxStats(g.flatMap((m) => [m.red, m.blue]).filter((score) => score > 0)) })), 'week')
}

const biggestStep = (rows) => d3.greatest(d3.range(1, rows.length), (i) => rows[i].median - rows[i - 1].median)

export function draw(el, rows) {
  const small = el.clientWidth < 520, f = frame(el, { height: 440, margin: { top: 26, left: 40, right: 8, bottom: small ? 42 : 30 } })
  const x = d3.scaleBand(rows.map((d) => d.week), [0, f.w]).paddingInner(0.42).paddingOuter(0.2), y = d3.scaleLinear([0, d3.max(rows, (d) => d.max)], [f.h, 0]).nice()
  const mid = (d) => x(d.week) + x.bandwidth() / 2, fill = (d) => (QUALIFIED.includes(d.week) ? C.s2 : C.s1)

  legend(f, [{ label: 'Regional and district events', color: C.s1 }, { label: 'Only qualified teams', color: C.s2 }])
  xAxis(f, x, { format: (w, i) => (small && !NAMES[w] ? w : rows[i].label), label: small ? 'Week of the season' : '' })
  yAxis(f, y, { label: 'Alliance score' })

  const g = f.g.append('g').selectAll('g').data(rows).join('g')
  g.selectAll('circle').data((d) => d.outliers.map((v) => ({ v, x: mid(d), color: fill(d) }))).join('circle')
    .attr('cx', (d) => d.x).attr('cy', (d) => y(d.v)).attr('r', small ? 1.5 : 2.2).attr('fill', (d) => d.color).attr('fill-opacity', 0.35)
  g.append('path').attr('stroke', C.ink2).attr('fill', 'none')
    .attr('d', (d) => `M${mid(d)},${y(d.high)}V${y(d.q3)}M${mid(d)},${y(d.q1)}V${y(d.low)}M${mid(d) - 6},${y(d.high)}h12M${mid(d) - 6},${y(d.low)}h12`)
  g.append('rect').attr('x', (d) => x(d.week)).attr('y', (d) => y(d.q3)).attr('width', x.bandwidth()).attr('height', (d) => y(d.q1) - y(d.q3))
    .attr('rx', 2).attr('fill', fill).attr('fill-opacity', 0.45).attr('stroke', fill)
  f.g.append('path').attr('fill', 'none').attr('stroke', C.ink2).attr('d', d3.line(mid, (d) => y(d.median))(rows))
  g.append('line').attr('x1', (d) => x(d.week)).attr('x2', (d) => x(d.week) + x.bandwidth()).attr('y1', (d) => y(d.median)).attr('y2', (d) => y(d.median)).attr('stroke', C.ink).attr('stroke-width', 2.5)
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(rows).join('text').attr('class', 'strong').attr('text-anchor', 'middle')
    .attr('x', mid).attr('y', (d) => y(d.median) + 15).text((d) => fmt.auto(d.median))
  tip(g, (d) => ({ title: d.label, rows: [['Median score', fmt.auto(d.median)], ['Middle half', `${fmt.int(d.q1)} to ${fmt.int(d.q3)}`], ['Highest', d.max], ['Scores counted', fmt.int(d.n)]] }))
}

export function takeaway(rows) {
  const i = biggestStep(rows), steps = d3.pairs(rows, (a, b) => b.median - a.median), falls = steps.filter((s) => s < 0)
  const times = falls.length === 1 ? 'once' : falls.length === 2 ? 'twice' : `${falls.length} times`
  const start = falls.length ? `Not quite: the median fell ${times}, by ${fmt.auto(-d3.min(falls))} points at most.` : 'Yes, the median never fell.'
  const why = QUALIFIED.includes(rows[i].week) && !QUALIFIED.includes(rows[i - 1].week) ? ', when only qualified teams could play' : ''
  return `${start} The big jump is from ${fmt.auto(rows[i - 1].median)} to ${fmt.auto(rows[i].median)} in week ${rows[i].week}${why}. No other week added more than ${fmt.auto(d3.max(steps.filter((_, j) => j !== i - 1)))}.`
}
