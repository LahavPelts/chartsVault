import { d3, frame, xAxis, legend, tip, cat, C, fmt } from '../../../lib/vault.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2019-28',
  title: 'How much of each target is really used?',
  question: 'Of all the spots an alliance could fill, how many are full at the end of a match?',
  form: 'Capacity bars',
  family: 'composition',
  data: 'matches.csv',
  scope: 'Curie division 2019, 228 alliance scores from 114 qualification matches, with the Einstein field in Houston for comparison',
  shape: '[{ piece, target, spots, used, best }] one row per target and piece; best is the average on Einstein',
  read: 'Each small box is one spot, and a row has as many boxes as an alliance has spots. The coloured length is the average number that scored. The upright mark is the average on Einstein, the last stage of the championship. The rocket rows count both rockets together. On the cargo ship, the official count leaves out bays that were closed with a plain cover before the match, so eight scoring panels are often impossible. Some of its cargo was already inside before the match and scores once a panel closes the bay. Official scores.',
  adapt: 'List your targets in TARGETS as [piece, target, number of spots, column]. Works for any game with a limited number of places.',
}

const EVENT = '2019cur', LEVEL = 'qm', BEST = '2019cmptx'
const TARGETS = [
  ['Cargo', 'Cargo ship', 8, 'ship_cargo'], ['Cargo', 'Low rocket', 4, 'rocket_cargo_low'], ['Cargo', 'Middle rocket', 4, 'rocket_cargo_mid'], ['Cargo', 'High rocket', 4, 'rocket_cargo_high'],
  ['Hatch panels', 'Cargo ship', 8, 'ship_hatch'], ['Hatch panels', 'Low rocket', 4, 'rocket_hatch_low'], ['Hatch panels', 'Middle rocket', 4, 'rocket_hatch_mid'], ['Hatch panels', 'High rocket', 4, 'rocket_hatch_high'],
]

export function prepare({ matches }) {
  const usual = matches.filter((m) => m.event === EVENT && m.level === LEVEL && m.score > 0), top = matches.filter((m) => m.event === BEST && m.score > 0)
  return TARGETS.map(([piece, target, spots, column]) => ({ piece, target, spots, used: mean(usual.map((m) => m[column])), best: mean(top.map((m) => m[column])) }))
}

export function draw(el, rows) {
  const narrow = el.clientWidth < 500, pieces = [...new Set(rows.map((d) => d.piece))], color = cat(pieces), step = 38, head = 30, tall = 22
  const f = frame(el, { height: rows.length * step + pieces.length * head + 48, margin: { top: 0, left: narrow ? 86 : 100, right: narrow ? 40 : 60, bottom: 44 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.spots)], [0, f.w]), y = (d) => head * (pieces.indexOf(d.piece) + 1) + step * rows.indexOf(d) + 4
  legend(f, [...pieces.map((p) => ({ label: `${p} scored, average`, color: color(p) })), { label: 'Einstein average', color: C.ink, shape: 'line' }])
  xAxis(f, x, { label: 'Spots per alliance', values: d3.range(0, x.domain()[1] + 1, 2) })
  f.g.append('g').selectAll('text').data(pieces).join('text').attr('class', 'strong').attr('x', -f.margin.left + 2).attr('y', (p) => y(rows.find((d) => d.piece === p)) - 9).style('font-size', '13px').text((p) => p)

  const row = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(0,${y(d)})`)
  row.append('rect').attr('width', (d) => x(d.spots)).attr('height', tall).attr('rx', 2).attr('fill', C.faint).attr('stroke', C.muted)
  row.append('rect').attr('width', (d) => x(d.used)).attr('height', tall).attr('rx', 2).attr('fill', (d) => color(d.piece))
  row.append('g').selectAll('line').data((d) => d3.range(1, d.spots)).join('line').attr('x1', x).attr('x2', x).attr('y2', tall).attr('stroke', C.surface).attr('stroke-width', 2)
  row.append('line').attr('x1', (d) => x(d.best)).attr('x2', (d) => x(d.best)).attr('y1', -4).attr('y2', tall + 4).attr('stroke', C.ink).attr('stroke-width', 3)
  row.append('text').attr('x', -10).attr('y', tall / 2 + 4).attr('text-anchor', 'end').text((d) => d.target)
  row.append('text').attr('class', 'strong').attr('x', (d) => x(d.spots) + 8).attr('y', tall / 2 + 5).style('font-size', '13px').text((d) => fmt.pct(d.used / d.spots))
  tip(row, (d) => ({ title: `${d.piece}, ${d.target.toLowerCase()}`, rows: [['Scored', `${fmt.one(d.used)} of ${d.spots}`, color(d.piece)], ['Einstein', `${fmt.one(d.best)} of ${d.spots}`, C.ink]] }))
}

export function takeaway(rows) {
  const full = (d) => d.used / d.spots, most = d3.greatest(rows, full), least = d3.least(rows, full), all = d3.sum(rows, (d) => d.used) / d3.sum(rows, (d) => d.spots), best = d3.sum(rows, (d) => d.best) / d3.sum(rows, (d) => d.spots)
  const name = (d) => `${d.piece.toLowerCase()} in the ${d.target.toLowerCase()}`
  return `The spots for ${name(most)} are ${fmt.pct(full(most))} full, but for ${name(least)} only ${fmt.pct(full(least))}. Overall an alliance fills ${fmt.pct(all)} of its ${d3.sum(rows, (d) => d.spots)} spots, and even on Einstein only ${fmt.pct(best)}.`
}
