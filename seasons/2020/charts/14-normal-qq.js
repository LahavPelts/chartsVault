import { d3, frame, xAxis, yAxis, legend, nearest, C, fmt } from '../../../lib/vault.js'
import { sortBy } from '../../../lib/data.js'
import { normalInv, normalPdf, quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2020-14',
  title: 'Are prediction errors bell-shaped?',
  question: 'When a score prediction is wrong, are the misses normal ones, or are there more big surprises than expected?',
  form: 'Normal Q-Q plot',
  family: 'distribution',
  data: 'matches.csv',
  scope: 'Israel district events 1 and 2, 2020, both alliances in all 147 matches',
  shape: '[{ match, event, error, expected, low, high, z }] one row per alliance and match, from worst surprise to best',
  read: 'Each dot is one alliance in one match. Up and down is the error: the official score minus the score that was predicted from the robots’ ratings. Left to right is the error it would have if errors followed the bell curve (normal distribution). On the line, reality and bell curve agree. The band shows how far a dot can stray by luck: about 1 in 20 leaves it even when the bell curve is right. Orange dots are outside it.',
  adapt: 'Works for any list of numbers you want to test. Change error in prepare().',
}

const EVENTS = { '2020isde1': 'Israel event 1', '2020isde2': 'Israel event 2' }

export function prepare({ matches }) {
  const errors = sortBy(matches.filter((m) => EVENTS[m.event] && m.pred_score !== null)
    .map((m) => ({ match: m.match, event: EVENTS[m.event], score: m.score, predicted: m.pred_score, error: m.score - m.pred_score })), 'error')
  // the line goes through the two quartiles, so a few big surprises cannot bend it
  const n = errors.length, q1 = quantile(errors.map((d) => d.error), 0.25), q3 = quantile(errors.map((d) => d.error), 0.75)
  const slope = (q3 - q1) / (2 * normalInv(0.75)), centre = (q1 + q3) / 2
  return errors.map((d, i) => {
    const p = (i + 0.5) / n, z = normalInv(p), expected = centre + slope * z, reach = 1.96 * (slope / normalPdf(z)) * Math.sqrt(p * (1 - p) / n)
    return { ...d, z, expected, low: expected - reach, high: expected + reach }
  })
}
const outside = (d) => d.error < d.low || d.error > d.high

export function draw(el, rows) {
  const f = frame(el, { height: 480, margin: { top: 26, left: 44, right: 14 } }), r = f.w < 450 ? 3 : 4
  const x = d3.scaleLinear(d3.extent(rows, (d) => d.expected), [r + 4, f.w - r - 4]), y = d3.scaleLinear(d3.extent(rows.flatMap((d) => [d.error, d.low, d.high])), [f.h, 0]).nice()
  const signed = (v) => fmt.signed(v, 0)

  legend(f, [{ label: 'Fits the bell curve', color: C.s1, shape: 'dot' }, { label: 'Outside the band', color: C.s2, shape: 'dot' }, { label: 'Range of normal luck (95%)', color: C.grid }])
  xAxis(f, x, { label: 'Error the bell curve expects, in points', format: signed })
  yAxis(f, y, { label: 'Real error, in points', format: signed })
  f.g.append('path').attr('fill', C.grid).attr('d', d3.area((d) => x(d.expected), (d) => y(d.low), (d) => y(d.high))(rows))
  f.g.append('line').attr('class', 'ref').attr('x1', x(rows[0].expected)).attr('y1', y(rows[0].expected)).attr('x2', x(rows.at(-1).expected)).attr('y2', y(rows.at(-1).expected))
  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.expected)).attr('cy', (d) => y(d.error)).attr('r', r)
    .attr('fill', (d) => (outside(d) ? C.s2 : C.s1))
  nearest(f, rows, { x: (d) => x(d.expected), y: (d) => y(d.error), r }, (d) => ({ title: `${d.event}, ${d.match}`, rows: [['Score', d.score], ['Predicted', fmt.int(d.predicted)], ['Error', signed(d.error), outside(d) ? C.s2 : C.s1], ['Bell curve expects', signed(d.expected)]] }))
}

export function takeaway(rows) {
  const best = rows.at(-1), out = rows.filter(outside), high = out.filter((d) => d.error > 0).length
  if (out.length <= 0.05 * rows.length) return `Yes: only ${out.length} of ${rows.length} errors leave the band, no more than luck explains.`
  return `Not quite: ${out.length} of ${rows.length} errors leave the band, and luck explains only about ${fmt.int(0.05 * rows.length)}. ${high === out.length ? 'All of them are' : `${high} of them are`} alliances that scored more than the curve allows. The biggest surprise was ${fmt.int(best.error)} points above the prediction, where the curve expects ${fmt.int(best.expected)}.`
}
