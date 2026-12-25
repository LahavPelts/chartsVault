import { d3, frame, xAxis, yAxis, bar, tip, diverge, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2023-35',
  title: 'How far off is the prediction, and which way?',
  question: 'Do predictions miss equally in both directions, or do they lean to one side?',
  form: 'Error histogram',
  family: 'prediction',
  data: 'matches.csv',
  scope: 'Israel district events 3 and 4, 2023 (weeks 2 and 3), every alliance in the qualification matches',
  shape: '[{ from, to, count, sum }] one row per bin; sum is the total of the errors inside it',
  read: 'The error is the real score minus the predicted score. Each column counts the alliances whose error falls in that range. A fair prediction makes a hill with its middle at zero. A hill that stands to one side means the prediction leans: here it is made from ratings (EPA, the points a robot is expected to add) from before the match, while the robots were still getting better.',
  adapt: 'Works for any forecast: put real minus predicted in error. Change EVENTS or BIN, the width of a column in points.',
}

const EVENTS = ['2023isde3', '2023isde4'], BIN = 10

export function prepare({ matches }) {
  const errors = matches.filter((m) => EVENTS.includes(m.event) && m.level === 'qm' && m.score > 0).map((m) => m.score - m.pred_score)
  const start = Math.floor(d3.min(errors) / BIN) * BIN, end = Math.floor(d3.max(errors) / BIN) * BIN
  return d3.range(start, end + BIN, BIN).map((from) => {
    const own = errors.filter((e) => e >= from && e < from + BIN)
    return { from, to: from + BIN, count: own.length, sum: d3.sum(own) }
  })
}

const summary = (rows) => {
  const all = d3.sum(rows, (d) => d.count), low = d3.sum(rows.filter((d) => d.from < 0), (d) => d.count)
  return { all, less: low / all, more: 1 - low / all, mean: d3.sum(rows, (d) => d.sum) / all }
}

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 560, f = frame(el, { height: 390, margin: { top: 74, left: 40, right: 14 } }), { less, more, mean } = summary(rows)
  const x = d3.scaleLinear([rows[0].from, rows.at(-1).to], [0, f.w]), y = d3.scaleLinear([0, d3.max(rows, (d) => d.count)], [f.h, 0]).nice(), side = diverge([-1, 0, 1])
  const sign = (v) => fmt.signed(v, 0)

  xAxis(f, x, { label: 'Real score minus predicted score', values: d3.ticks(rows[0].from, rows.at(-1).to, wide ? 9 : 5), format: sign })
  yAxis(f, y, { label: 'Alliances' })
  const marks = f.g.append('g').selectAll('path').data(rows.filter((d) => d.count)).join('path')
    .attr('d', (d) => bar(x(d.from) + 1, y(d.count), x(d.to) - x(d.from) - 2, f.h - y(d.count), 'up')).attr('fill', (d) => side(d.from < 0 ? -0.6 : 0.6))
  f.g.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', -58).attr('y2', f.h).attr('stroke', C.ink).attr('stroke-width', 1.5)
  f.g.append('line').attr('class', 'ref').attr('x1', x(mean)).attr('x2', x(mean)).attr('y1', -14).attr('y2', f.h)
  f.g.append('text').attr('class', 'halo').attr('x', x(mean) + 7).attr('y', -6).text(`average ${fmt.signed(mean, 0)}`)

  const words = [
    { at: -10, end: 'end', share: less, text: wide ? 'scored less than predicted' : 'less' },
    { at: 10, end: 'start', share: more, text: wide ? 'scored more than predicted' : 'more' },
  ]
  const word = f.g.append('g').selectAll('g').data(words).join('g')
    .attr('text-anchor', (d) => d.end).attr('transform', (d) => `translate(${x(0) + d.at},-42)`)
  word.append('text').attr('class', 'strong').style('font-size', '22px').text((d) => fmt.pct(d.share))
  word.append('text').attr('class', 'soft').attr('y', 16).text((d) => d.text)
  tip(marks, (d) => ({ title: `${sign(d.from)} to ${sign(d.to)} points`, rows: [['Alliances', d.count], ['Share', fmt.pct(d.count / summary(rows).all)]] }))
}

export function takeaway(rows) {
  const { all, less, more, mean } = summary(rows), up = mean > 0
  return `${fmt.pct(up ? more : less)} of the ${all} alliances scored ${up ? 'more' : 'less'} than predicted, by ${fmt.int(Math.abs(mean))} points on average over all of them. Add that before you trust such a forecast: a lean to one side is easy to correct, a wide hill is not.`
}
