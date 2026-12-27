import { d3, frame, xAxis, yAxis, crosshair, endLabels, seq, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { mean, quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2020-23',
  title: 'How far apart are the best and worst scores?',
  question: 'How wide is the range of alliance scores, and does it change during the event?',
  form: 'Range band with average',
  family: 'time',
  data: 'matches.csv',
  scope: 'Israel district event 2, 2020, 59 qualification matches, official scores',
  shape: '[{ from, to, n, low, q1, average, q3, high }] one row per block of matches',
  read: 'The matches are put into blocks of five, which is ten alliance scores. The faint wide band goes from the lowest to the highest score of the block. The stronger band inside it holds the middle half: a quarter of the scores are above it and a quarter below. The line is the average.',
  adapt: 'Change EVENT, or BLOCK for wider or narrower steps. One team’s cells per match works too.',
}

const EVENT = '2020isde2'
const BLOCK = 5

export function prepare({ matches }) {
  const quals = matches.filter((m) => m.event === EVENT && m.level === 'qm')
  return [...groupBy(quals, (m) => Math.floor((m.num - 1) / BLOCK)).values()].map((g) => {
    const s = g.map((m) => m.score), [from, to] = d3.extent(g, (m) => m.num)
    return { from, to, n: s.length, low: d3.min(s), q1: quantile(s, 0.25), average: mean(s), q3: quantile(s, 0.75), high: d3.max(s) }
  }).sort((a, b) => a.from - b.from)
}

export function draw(el, rows) {
  const f = frame(el, { height: 420, margin: { top: 28, right: 92 } }), shade = seq([0, 9])
  const middle = (d) => (d.from + d.to) / 2, small = f.w < 400
  const x = d3.scaleLinear([middle(rows[0]), middle(rows.at(-1))], [0, f.w]), y = d3.scaleLinear([0, d3.max(rows, (d) => d.high)], [f.h, 0]).nice()
  const band = (lo, hi) => d3.area((d) => x(middle(d)), (d) => y(d[lo]), (d) => y(d[hi]))(rows)

  const names = new Map(rows.map((d) => [middle(d), `${d.from}-${d.to}`]))
  xAxis(f, x, { label: 'Qualification matches', values: rows.filter((d, i) => !small || i % 3 === 0).map(middle), format: (v) => names.get(v) })
  yAxis(f, y, { label: 'Alliance score' })
  f.g.append('path').attr('d', band('low', 'high')).attr('fill', shade(1.5))
  f.g.append('path').attr('d', band('q1', 'q3')).attr('fill', shade(3.5))
  f.g.append('path').attr('d', d3.line((d) => x(middle(d)), (d) => y(d.average))(rows)).attr('fill', 'none').attr('stroke', shade(8.5)).attr('stroke-width', 2.5)
  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(middle(d))).attr('cy', (d) => y(d.average)).attr('r', 4)
    .attr('fill', shade(8.5)).attr('stroke', C.surface).attr('stroke-width', 1.5)

  const end = rows.at(-1)
  const ends = [{ v: end.high, t: 'highest' }, { v: (end.average + end.q3) / 2, t: 'middle half' }, { v: end.average, t: 'average', strong: true }, { v: end.low, t: 'lowest' }]
  endLabels(f, ends, { y: (d) => y(d.v), text: (d) => d.t, color: C.axis, gap: 15 })
    .select('text').classed('strong', (d) => d.strong)
  crosshair(f, { xs: rows.map(middle), x, dots: (v, i) => [{ y: y(rows[i].average), color: shade(8.5) }] }, (v, i) => ({
    title: `Matches ${rows[i].from} to ${rows[i].to}`,
    rows: [
      ['Highest', rows[i].high], ['Middle half', `${fmt.int(rows[i].q1)} to ${fmt.int(rows[i].q3)}`], ['Average', fmt.int(rows[i].average), shade(8.5)],
      ['Lowest', rows[i].low], ['Scores', rows[i].n],
    ],
  }))
}

export function takeaway(rows) {
  const last = rows.at(-1), gap = (d) => d.high - d.low, wide = d3.greatest(rows, gap), earlier = d3.extent(rows.slice(0, -1), (d) => d.average)
  return `The best and the worst alliance of a block are ${fmt.int(mean(rows.map(gap)))} points apart on average, and ${gap(wide)} in matches ${wide.from} to ${wide.to}. ` +
    `The average score stays between ${fmt.int(earlier[0])} and ${fmt.int(earlier[1])} until the last block, where it is ${fmt.int(last.average)}.`
}
