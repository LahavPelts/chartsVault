import { d3, frame, xAxis, legend, tip, seq, roomFor, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { median, quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2022-10',
  title: 'What scores should you expect at each event?',
  question: 'Which scores are normal at an event, and which ones would be a surprise?',
  form: 'Nested interval bars',
  family: 'distribution',
  data: 'matches.csv',
  scope: 'Nine events of 2022, every alliance score in qualification and playoffs',
  shape: '[{ event, scores, median, ranges: [{ share, low, high }] }] one row per event, highest median first',
  read: 'The thickest bar holds the middle half of all scores at the event. The middle bar holds 8 of 10 scores and the thin bar 95 of 100, so anything outside it is a surprise. '
    + 'The dot and the number are the median: half of the scores are higher. These are official scores. Einstein is the final event of the season and has only 36 scores, so its bars are less certain.',
  adapt: 'Change EVENTS to the events you care about. Works for any number with many values per group, such as one robot’s points.',
}

const EVENTS = {
  '2022cmptx': 'Einstein', '2022new': 'Newton division', '2022hop': 'Hopper division', '2022iscmp': 'Israel championship', '2022gacmp': 'Peachtree championship',
  '2022ilch': 'Midwest Regional', '2022ilpe': 'Central Illinois', '2022gacar': 'Carrollton district', '2022gadal': 'Dalton district',
}
const SHARES = [0.95, 0.8, 0.5]

export function prepare({ matches }) {
  const rows = [...groupBy(matches.filter((m) => m.event in EVENTS && m.score > 0), 'event')].map(([event, g]) => {
    const scores = g.map((m) => m.score)
    return { event: EVENTS[event], scores: scores.length, median: median(scores), ranges: SHARES.map((share) => ({ share, low: quantile(scores, (1 - share) / 2), high: quantile(scores, (1 + share) / 2) })) }
  })
  return sortBy(rows, 'median', 'desc')
}

export function draw(el, rows) {
  const f = frame(el, { height: 26 + rows.length * 42 + 42, margin: { top: 26, left: roomFor(rows.map((d) => d.event), { size: 12 }) + 4, right: 46 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.ranges[0].high)], [0, f.w]).nice(), y = d3.scalePoint(rows.map((d) => d.event), [0, f.h]).padding(0.5)
  const ramp = seq([0, 1]), looks = [{ color: ramp(0.25), thick: 7 }, { color: ramp(0.5), thick: 15 }, { color: ramp(0.8), thick: 24 }], names = ['95 of 100 scores', '8 of 10 scores', 'Half of all scores']

  legend(f, names.map((label, i) => ({ label, color: looks[i].color })))
  xAxis(f, x, { label: 'Alliance score', grid: true })
  f.g.append('g').selectAll('text').data(rows).join('text').attr('x', -10).attr('y', (d) => y(d.event) + 4).attr('text-anchor', 'end').style('font-size', '12px').text((d) => d.event)
  const event = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(0,${y(d.event)})`)
  event.append('rect').attr('y', -20).attr('width', f.w).attr('height', 40).attr('fill', 'transparent')
  event.append('g').selectAll('rect').data((d) => d.ranges).join('rect').attr('x', (r) => x(r.low)).attr('width', (r) => x(r.high) - x(r.low))
    .attr('y', (r, i) => -looks[i].thick / 2).attr('height', (r, i) => looks[i].thick).attr('rx', 3).attr('fill', (r, i) => looks[i].color)
  event.append('circle').attr('cx', (d) => x(d.median)).attr('r', 5).attr('fill', C.surface)

  f.g.append('text').attr('class', 'soft').attr('x', f.w + 42).attr('y', -10).attr('text-anchor', 'end').text('Median')
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong').attr('x', f.w + 42).attr('y', (d) => y(d.event) + 5).attr('text-anchor', 'end').style('font-size', '13px').text((d) => fmt.int(d.median))
  tip(event, (d) => ({ title: d.event, rows: [...d.ranges.map((r, i) => [names[i], `${fmt.int(r.low)} to ${fmt.int(r.high)}`, looks[i].color]).reverse(), ['Median', fmt.int(d.median)], ['Scores', d.scores]] }))
}

export function takeaway(rows) {
  const half = (d) => d.ranges.at(-1), busy = rows.filter((d) => d.scores >= 100), high = busy[0], low = busy.at(-1)
  const apart = half(high).low > low.ranges[0].high
  return `Half of the scores in the ${high.event} are between ${fmt.int(half(high).low)} and ${fmt.int(half(high).high)}. In the ${low.event}, 95 of 100 scores are between ${fmt.int(low.ranges[0].low)} and ${fmt.int(low.ranges[0].high)}`
    + (apart ? `, so a normal ${high.event} score would be a big surprise there.` : '.')
}
