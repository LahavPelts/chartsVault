import { d3, frame, xAxis, yAxis, legend, crosshair, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { correlation, normalInv } from '../../../lib/stats.js'

export const meta = {
  id: '2023-22',
  title: 'When does the score prediction become useful?',
  question: 'Does the prediction made before each match sort high and low scores better as an event goes on?',
  form: 'Rolling correlation',
  family: 'time',
  data: 'matches.csv',
  scope: 'Midwest Regional 2023, 85 qualification matches, against 9 other events of the same length or longer',
  shape: '[{ event, main, points: [{ match, r, low, high }] }] one row per event, one point per window of 20 matches',
  read: 'Each point looks at the last 20 matches and asks: when the prediction was high, was the score high too? r = 1 means always, 0 means the prediction is worthless. The shaded area is the 95% range: with only 20 matches, small ups and downs are luck. Thin grey lines are other events. Predictions come from robot ratings by Statbotics.',
  adapt: 'Works for any prediction with a real result beside it, also your own scouting forecast. Change EVENT and WINDOW.',
}

const EVENT = '2023ilch'
const NAME = 'Midwest Regional'
const WINDOW = 20

export function prepare({ matches }) {
  const events = [...groupBy(matches.filter((r) => r.level === 'qm' && r.score > 0), 'event')].map(([event, list]) => {
    const last = d3.max(list, (r) => r.num)
    return { event, main: event === EVENT, last, points: d3.range(WINDOW, last + 1).map((match) => window(list, match)) }
  })
  const length = events.find((d) => d.main).last
  return events.filter((d) => d.last >= length).map(({ event, main, points }) => ({ event, main, points: points.filter((p) => p.match <= length) }))
    .sort((a, b) => b.main - a.main)
}
function window(list, match) {
  const g = list.filter((r) => r.num > match - WINDOW && r.num <= match), r = correlation(g.map((d) => d.pred_score), g.map((d) => d.score))
  const e = normalInv(0.975) / Math.sqrt(g.length - 3)   // Fisher's method for the range of a correlation
  return { match, r, low: Math.tanh(Math.atanh(r) - e), high: Math.tanh(Math.atanh(r) + e) }
}
const others = (rows) => rows[0].points.map((p, i) => ({ match: p.match, r: d3.mean(rows.slice(1), (d) => d.points[i].r) }))

export function draw(el, rows) {
  const f = frame(el, { height: 400, margin: { top: 26 } })
  const main = rows[0].points, average = others(rows)
  const x = d3.scaleLinear(d3.extent(main, (p) => p.match), [0, f.w]), y = d3.scaleLinear([Math.min(0.2, d3.min(main, (p) => p.low)), 1.04], [f.h, 0])
  const line = d3.line((p) => x(p.match), (p) => y(p.r)), area = d3.area((p) => x(p.match), (p) => y(p.low), (p) => y(p.high))

  legend(f, [
    { label: NAME, color: C.s1, shape: 'line' },
    { label: '95% range', color: 'var(--q2)' },
    { label: `Average of ${rows.length - 1} other events`, color: C.ink2, shape: 'dash' },
    { label: 'Each of them', color: C.muted, shape: 'line' },
  ])
  xAxis(f, x, { label: `Last match of the ${WINDOW}-match window`, format: d3.format('d') })
  yAxis(f, y, { label: 'Prediction against real score (r)', format: d3.format('.1f') })
  f.g.append('path').attr('d', area(main)).attr('fill', 'var(--q2)').attr('opacity', 0.6)
  f.g.append('g').attr('fill', 'none').selectAll('path').data(rows.slice(1)).join('path').attr('d', (d) => line(d.points)).attr('stroke', C.muted)
    .attr('stroke-width', 1).attr('opacity', 0.7)
  f.g.append('path').attr('class', 'ref').attr('d', line(average))
  f.g.append('path').attr('fill', 'none').attr('d', line(main)).attr('stroke', C.s1).attr('stroke-width', 2.5).attr('stroke-linejoin', 'round')
  crosshair(f, { xs: main.map((p) => p.match), x, dots: (m, i) => [{ y: y(main[i].r), color: C.s1 }, { y: y(average[i].r), color: C.ink2 }] }, (m, i) => ({
    title: `Matches ${m - WINDOW + 1} to ${m}`,
    rows: [[NAME, fmt.two(main[i].r), C.s1], ['95% range', `${fmt.two(main[i].low)} to ${fmt.two(main[i].high)}`], ['Other events', fmt.two(average[i].r), C.ink2]],
  }))
}

export function takeaway(rows) {
  const p = rows[0].points, avg = others(rows), first = p[0], last = p.at(-1)
  const change = last.r - first.r > 0.1 ? `rose from ${fmt.two(first.r)} to ${fmt.two(last.r)}` : `went from ${fmt.two(first.r)} to ${fmt.two(last.r)}`
  return `At ${NAME} the link between prediction and score ${change}. That is not a rule: the average of the ${rows.length - 1} other events was already ${fmt.two(avg[0].r)} after ${WINDOW} matches and ${fmt.two(avg.at(-1).r)} at the end.`
}
