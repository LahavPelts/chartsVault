import { d3, frame, xAxis, yAxis, legend, bar, tip, C, fmt } from '../../../lib/vault.js'
import { quantile, median, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2026-07',
  title: 'How many doublings from low to high scores?',
  question: 'How wide is the range of alliance scores when we count in doublings and not in points?',
  form: 'Histogram on a log scale',
  family: 'distribution',
  data: 'season_matches.csv',
  scope: 'All events of 2026, every alliance score from 8 points up',
  shape: '[{ from, to, count, inside, low, middle, high, all }] one row per bar; low and high hold the middle 80% of scores',
  read: 'Each number on the axis is twice the one before it. This is a log scale. The bars get wider in points as you go right, but each one covers the same growth: three bars make one doubling. On a normal axis these scores would pile up on the left with a long tail to the right. Here the longer tail is on the low side. The two upright lines mark the middle 80%: one score in ten is below the left line and one in ten is above the right one. A few scores under 8 points do not fit on the axis.',
  adapt: 'Good for numbers that grow by multiplying: scores over a season, views, prices. Change PER_DOUBLE for finer or wider bars.',
}

const PER_DOUBLE = 3, START = 8

export function prepare({ season_matches }) {
  const scores = season_matches.flatMap((m) => [m.red, m.blue]).filter((v) => v >= START), top = d3.max(scores)
  const edges = d3.range(0, Math.floor(PER_DOUBLE * Math.log2(top / START)) + 2).map((i) => START * 2 ** (i / PER_DOUBLE))
  const low = quantile(scores, 0.1), middle = median(scores), high = quantile(scores, 0.9)
  return edges.slice(0, -1).map((from, i) => {
    const to = edges[i + 1], centre = Math.sqrt(from * to)
    return { from, to, count: scores.filter((v) => v >= from && v < to).length, inside: centre >= low && centre <= high, low, middle, high, all: scores.length }
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 400, margin: { top: 40, right: 16 } }), [{ low, high, all }] = rows
  const x = d3.scaleLog([rows[0].from, rows.at(-1).to], [0, f.w]).base(2), y = d3.scaleLinear([0, d3.max(rows, (d) => d.count) / all], [f.h, 0]).nice()

  legend(f, [{ label: 'Middle 80% of scores', color: C.s1 }, { label: 'Lowest and highest tenth', color: C.muted }])
  xAxis(f, x, { label: 'Alliance score, each step doubles', values: d3.range(12).map((p) => START * 2 ** p).filter((v) => v <= rows.at(-1).to * 1.001), format: fmt.int })
  yAxis(f, y, { label: 'Share of scores', format: fmt.pct, ticks: 5 }).select('.axis-label').attr('y', -24)
  const marks = f.g.append('g').selectAll('path').data(rows).join('path').attr('fill', (d) => (d.inside ? C.s1 : C.muted))
    .attr('d', (d) => bar(x(d.from) + 1, y(d.count / all), x(d.to) - x(d.from) - 2, f.h - y(d.count / all), 'up'))

  // a bracket above the bars: its length in steps is the answer
  const lines = f.g.append('g').attr('stroke', C.ink).attr('stroke-width', 1.5)
  for (const v of [low, high]) lines.append('line').attr('x1', x(v)).attr('x2', x(v)).attr('y1', -10).attr('y2', f.h)
  lines.append('line').attr('x1', x(low)).attr('x2', x(high)).attr('y1', -10).attr('y2', -10)
  f.g.append('text').attr('class', 'strong').attr('x', (x(low) + x(high)) / 2).attr('y', -17).attr('text-anchor', 'middle').style('font-size', '13px').text(`${fmt.one(Math.log2(high / low))} doublings`)
  f.g.append('text').attr('class', 'halo strong').attr('x', x(low) - 6).attr('y', 6).attr('text-anchor', 'end').text(fmt.int(low))
  f.g.append('text').attr('class', 'halo strong').attr('x', x(high) + 6).attr('y', 6).text(fmt.int(high))
  tip(marks, (d) => ({ title: `${Math.ceil(d.from)} to ${Math.ceil(d.to) - 1} points`, rows: [['Scores', fmt.int(d.count)], ['Share', fmt.pct1(d.count / all)]] }))
}

export function takeaway(rows) {
  const [{ low, middle, high, all }] = rows, above = sum(rows.filter((d) => d.from >= 256).map((d) => d.count)) / all
  return `Eight of ten scores lie between ${fmt.int(low)} and ${fmt.int(high)}: ${fmt.one(Math.log2(high / low))} doublings from a weak score to a strong one. The middle score is ${fmt.int(middle)}, and ${fmt.pct(above)} of scores reach 256 or more.`
}
