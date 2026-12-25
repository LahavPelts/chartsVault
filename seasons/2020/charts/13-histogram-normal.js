import { d3, frame, xAxis, yAxis, legend, tip, bar, seq, C, fmt } from '../../../lib/vault.js'
import { mean, normalCdf, sd } from '../../../lib/stats.js'

export const meta = {
  id: '2020-13',
  title: 'Do scores follow the bell curve?',
  question: 'Can we describe all scores with just an average and a spread, or does that hide something?',
  form: 'Histogram with normal curve',
  family: 'distribution',
  data: 'season_matches.csv',
  scope: 'The whole 2020 season (it stopped after two weeks), 52 events, all qualification scores',
  shape: '[{ from, to, count, expected }] one row per step of 10 points. expected = what the bell curve predicts',
  read: 'Each bar counts the alliance scores in a step of 10 points, from official results. The line is the bell curve (normal distribution) with the same average and the same spread. Many formulas assume this curve. Where the bars and the line differ, those formulas can mislead you.',
  adapt: 'Works for any season file. Change STEP if your game has bigger scores.',
}

const STEP = 10

export function prepare({ season_matches }) {
  const scores = season_matches.filter((m) => m.level === 'qm').flatMap((m) => [m.red, m.blue]).filter((s) => s !== null)
  const m = mean(scores), s = sd(scores)
  return d3.range(0, d3.max(scores) + 1, STEP).map((from) => ({
    from, to: from + STEP, count: scores.filter((v) => v >= from && v < from + STEP).length,
    expected: scores.length * (normalCdf(from + STEP, m, s) - normalCdf(from, m, s)),
    average: m, spread: s, total: scores.length,
  }))
}

export function draw(el, rows) {
  const { average, spread, total } = rows[0], narrow = el.clientWidth < 500, left = -50
  const f = frame(el, { height: 410, margin: { top: 24, left: 40, right: 8 } })
  const x = d3.scaleLinear([left, rows.at(-1).to], [0, f.w]), y = d3.scaleLinear([0, 1.1 * d3.max(rows, (d) => Math.max(d.count, d.expected))], [f.h, 0])
  const curve = (v) => total * (normalCdf(v + STEP / 2, average, spread) - normalCdf(v - STEP / 2, average, spread))

  legend(f, [{ label: 'Real scores', color: seq([0, 1])(0.4) }, { label: 'Bell curve with the same average and spread', color: C.s2, shape: 'line' }])
  xAxis(f, x, { label: 'Points scored by an alliance', values: d3.range(-50, rows.at(-1).to + 1, 50) })
  yAxis(f, y, { label: 'Number of scores' })
  const marks = f.g.append('g').selectAll('path').data(rows).join('path').attr('fill', seq([0, 1])(0.4))
    .attr('d', (d) => bar(x(d.from) + 1, y(d.count), x(d.to) - x(d.from) - 2, f.h - y(d.count), 'up'))
  f.g.append('path').attr('fill', 'none').attr('stroke', C.s2).attr('stroke-width', 2.5).style('pointer-events', 'none').attr('d', d3.line(x, (v) => y(curve(v)))(d3.range(left, rows.at(-1).to + 1, 2)))
  tip(marks, (d) => ({ title: `${d.from} to ${d.to - 1} points`, rows: [['Real scores', fmt.int(d.count), seq([0, 1])(0.4)], ['Bell curve', fmt.int(d.expected), C.s2]] }))

  const most = d3.greatest(rows, (d) => d.count - d.expected), tail = highTail(rows)
  const notes = [
    { x: -4, y: curve(-12), tx: -46, ty: narrow ? 0.8 : 0.44, lines: ['Below zero', `Curve: ${fmt.int(total * normalCdf(0, average, spread))}, real: 0`] },
    { x: most.from + 2, y: most.count, tx: -46, ty: 0.86, lines: [`${fmt.int(most.count - most.expected)} more than expected`, `at ${most.from} to ${most.to - 1} points`] },
    { x: tail.from + 5, y: rows.find((d) => d.from === tail.from).count, tx: tail.from - (narrow ? 66 : 25), ty: narrow ? 0.66 : 0.42, lines: [`${tail.from} points or more`, `Curve: ${fmt.int(tail.expected)}, real: ${tail.count}`] },
  ]
  const top = (n) => y(n.ty * y.domain()[1]), g = f.g.append('g').style('pointer-events', 'none').selectAll('g').data(narrow ? [notes[0], notes[2]] : notes).join('g')
  g.append('path').attr('fill', 'none').attr('stroke', C.ink2).attr('d', (n) => (n === notes[1] ? `M${x(n.tx) + 128},${top(n) - 4}L${x(n.x) - 2},${y(n.y) + 6}` : `M${x(n.x)},${top(n) + 20}V${y(n.y) - 6}`))
  const words = g.append('text').attr('class', 'halo').attr('x', (n) => x(n.tx)).attr('y', top)
  words.append('tspan').style('font-weight', 650).text((n) => n.lines[0])
  words.append('tspan').attr('x', (n) => x(n.tx)).attr('dy', 14).style('fill', C.ink2).text((n) => n.lines[1])
}

/** Scores more than 2.8 spreads above the average, rounded to a full step. */
function highTail(rows) {
  const { average, spread, total } = rows[0], from = Math.round((average + 2.8 * spread) / STEP) * STEP
  return { from, count: d3.sum(rows.filter((d) => d.from >= from), (d) => d.count), expected: total * (1 - normalCdf(from, average, spread)) }
}

export function takeaway(rows) {
  const tail = highTail(rows), { average, spread, total } = rows[0]
  return `Almost, but not at the ends. Scores of ${tail.from} or more happened ${tail.count} times, and the bell curve expects only ${fmt.int(tail.expected)}. It also expects ${fmt.int(total * normalCdf(0, average, spread))} scores below zero, which is impossible.`
}
