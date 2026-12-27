import { d3, frame, xAxis, yAxis, refLine, bar, tip, C, fmt, cased } from '../../../lib/vault.js'
import { median, quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2016-13',
  title: 'What is a normal score?',
  question: 'Which scores are usual at the Championship, and which are special?',
  form: 'Histogram',
  family: 'distribution',
  data: 'season_matches.csv',
  scope: 'FIRST Championship 2016, all 8 divisions, 1,000 qualification matches',
  shape: '[{ event, match, alliance, score }] one row per alliance and match',
  read: 'Each column counts the alliances that scored in a range of 10 points. Tall columns are usual scores. The median is the middle score: half of all alliances scored more, half scored less. Playoffs are left out because they give extra bonus points.',
  adapt: 'Works for any long list of numbers. Try two or three values for BIN: too small looks noisy, too large hides the shape.',
}

const WEEK = 8   // the Championship
const BIN = 10

export function prepare({ season_matches }) {
  return season_matches.filter((m) => m.week === WEEK && m.level === 'qm')
    .flatMap((m) => ['red', 'blue'].map((alliance) => ({ event: m.event, match: m.match, alliance, score: m[alliance] })))
}

export function draw(el, rows) {
  const f = frame(el, { height: 380, margin: { top: 46, left: 44, right: 10 } }), scores = rows.map((d) => d.score)
  const start = Math.floor(d3.min(scores) / BIN) * BIN, end = (Math.floor(d3.max(scores) / BIN) + 1) * BIN
  const bins = d3.bin().domain([start, end]).thresholds(d3.range(start, end, BIN))(scores)
  const x = d3.scaleLinear([start, end], [0, f.w]), y = d3.scaleLinear([0, 1.03 * d3.max(bins, (b) => b.length)], [f.h, 0])
  const middle = median(scores), low = quantile(scores, 0.25), high = quantile(scores, 0.75)

  xAxis(f, x, { label: 'Alliance score', ticks: f.w > 500 ? 10 : 5 })
  yAxis(f, y, { label: 'Number of scores' })
  const marks = f.g.append('g').selectAll('path').data(bins).join('path')
    .attr('d', (b) => bar(x(b.x0) + 1, y(b.length), x(b.x1) - x(b.x0) - 2, f.h - y(b.length), 'up', 2)).attr('fill', C.s1)
  cased(refLine(f, { x: middle, scale: x }).select('line').attr('y1', -14).style('stroke', C.ink).style('stroke-width', 2))
  f.g.append('path').attr('fill', 'none').attr('stroke', C.ink2).attr('stroke-width', 1.5).attr('d', `M${x(low)},-7v-7H${x(high)}v7`)
  f.g.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('x', x(middle)).attr('y', -21).style('font-size', '13px').text(`median ${fmt.int(middle)}`)
  f.g.append('text').attr('x', x(high) + 8).attr('y', -9).text(`half of all scores: ${fmt.int(low)} to ${fmt.int(high)}`)
  tip(marks, (b) => ({ title: `${b.x0} to ${b.x1 - 1} points`, rows: [['Scores', fmt.int(b.length)], ['Share', fmt.pct1(b.length / rows.length)]] }))
}

export function takeaway(rows) {
  const scores = rows.map((d) => d.score), special = quantile(scores, 0.95)
  return `Half of all alliances scored between ${fmt.int(quantile(scores, 0.25))} and ${fmt.int(quantile(scores, 0.75))} points, with a median of ${fmt.int(median(scores))}. Only 1 in 20 reached ${fmt.int(special)}, so a score like that is special even at the Championship.`
}
