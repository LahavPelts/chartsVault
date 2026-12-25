import { d3, frame, legend, tip, C, inkOn } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { median } from '../../../lib/stats.js'

export const meta = {
  id: '2016-15',
  title: 'What score is usually enough to win?',
  question: 'Which scores happened at this event, and which of them won the match?',
  form: 'Stem-and-leaf plot',
  family: 'distribution',
  data: 'matches.csv',
  scope: 'Israel Regional 2016, 95 qualification matches',
  shape: '[{ score, result, match, alliance }] one row per alliance per match, lowest score first',
  read: 'Read the number on the left, then one small digit: 6 and 8 means 68 points. Every digit is one real official score, so a long row is a common score. Green squares are wins. Below the dashed line, at least 9 of 10 alliances won.',
  adapt: 'Works for any whole numbers from 10 to about 300. Set EVENT. The digits are sorted, so you can find the median by counting.',
}

const EVENT = '2016ista'
const SAFE = 0.9   // "usually enough" means that this share of alliances won
const RESULTS = { W: ['Won', C.s1], T: ['Tied', C.s4], L: ['Lost', C.faint] }

export function prepare({ matches }) {
  const rows = matches.filter((m) => m.event === EVENT && m.level === 'qm')
    .map((m) => ({ score: m.score, result: m.result, match: m.match, alliance: m.alliance }))
  return sortBy(rows, 'score')
}

const won = (rows) => rows.filter((d) => d.result === 'W').length
const from = (rows, score) => rows.filter((d) => d.score >= score)
const safeScore = (rows) => d3.range(20, 300, 10).find((s) => won(from(rows, s)) >= SAFE * from(rows, s).length)

// every ten is split in two rows, 0 to 4 and 5 to 9, so the rows stay short enough for a phone
const rowOf = (score) => Math.floor(score / 5)

export function draw(el, rows) {
  const lines = d3.range(rowOf(rows[0].score), rowOf(rows.at(-1).score) + 1), byLine = groupBy(rows, (d) => rowOf(d.score))
  const step = 17.5
  const f = frame(el, { height: lines.length * step + 34, margin: { top: 24, left: 36, right: 4, bottom: 10 } })
  const cell = Math.min(23, f.w / d3.max(byLine.values(), (g) => g.length))
  const y = (line) => lines.indexOf(line) * step
  const leaves = [...byLine.values()].flatMap((g) => g.map((d, i) => ({ ...d, i })))

  legend(f, Object.values(RESULTS).map(([label, color]) => ({ label, color })))
  const heads = f.g.append('g').selectAll('text').data([['Tens', -9, 'end'], ['Last digit of every score', 4, 'start']]).join('text')
  heads.attr('class', 'soft').attr('x', (d) => d[1]).attr('y', -9).attr('text-anchor', (d) => d[2]).text((d) => d[0])
  f.g.append('line').attr('x1', -3).attr('x2', -3).attr('y1', -4).attr('y2', f.h).attr('stroke', C.axis)
  f.g.append('g').selectAll('text').data(lines).join('text').attr('class', 'strong').attr('x', -10).attr('y', (d) => y(d) + 13)
    .attr('text-anchor', 'end').style('font-size', '12px').text((d) => (d % 2 && d !== lines[0] ? '' : Math.floor(d / 2)))

  const marks = f.g.append('g').selectAll('g').data(leaves).join('g').attr('transform', (d) => `translate(${d.i * cell + 2},${y(rowOf(d.score))})`)
  marks.append('rect').attr('width', cell - (cell > 14 ? 2 : 1)).attr('height', step - 2).attr('rx', 2).attr('fill', (d) => RESULTS[d.result][1])
  marks.append('text').attr('x', cell / 2 - 0.8).attr('y', 12).attr('text-anchor', 'middle').style('font-weight', 600)
    .style('font-variant-numeric', 'tabular-nums').style('fill', (d) => inkOn(RESULTS[d.result][1])).text((d) => d.score % 10)

  const safe = safeScore(rows), high = from(rows, safe), edge = y(rowOf(safe)) - 1
  f.g.append('line').attr('class', 'ref').attr('x2', f.w).attr('y1', edge).attr('y2', edge)
  f.g.append('text').attr('class', 'strong').attr('x', f.w).attr('y', edge - 6).attr('text-anchor', 'end').style('font-size', '12px').text(`${safe} or more: ${won(high)} of ${high.length} won`)
  tip(marks, (d) => ({ title: `${d.score} points`, rows: [['Match', d.match], ['Alliance', d.alliance], ['Result', RESULTS[d.result][0], RESULTS[d.result][1]]] }))
}

export function takeaway(rows) {
  const safe = safeScore(rows), middle = median(rows.map((d) => d.score)), high = from(rows, safe), low = rows.filter((d) => d.score < safe - 20)
  return `The middle score (median) was ${Math.round(middle)}. Alliances with ${safe} points or more won ${won(high)} of ${high.length}, but with fewer than ${safe - 20} they won only ${won(low)} of ${low.length}.`
}
