import { d3, frame, xAxis, bar, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'

export const meta = {
  id: '2023-37',
  title: 'Which pieces do scouts miss?',
  question: 'How do we get from the pieces really on the grid to the pieces in our scouting?',
  form: 'Reconciliation waterfall',
  family: 'quality',
  data: ['scouting_wildstang.csv', 'grid_nodes_wildstang.csv'],
  scope: 'Midwest Regional 2023, 170 alliances with all three robots scouted, compared with the official grid',
  shape: '[{ kind, row, pieces, placed, value, from, to }] one row per step; value, from and to are per 100 official pieces',
  read: 'Start at the top with every 100 pieces that were really on the grid at the end of the match. Each orange step takes away pieces the scouts missed, the teal step adds pieces they wrote down but that were not there. What is left is the scouting. A piece written in the wrong row counts as missed in one row and extra in the other.',
  adapt: 'Compare any scouted count with an official one: change the levels in ROWS and how scouted() adds them up. Set EVENT to another event in the file.',
}

const EVENT = '2023ilch'
const ROWS = { low: 'bottom', mid: 'middle', high: 'top' }
// "floor" was this event's word for the bottom row
const scouted = (r, row) => d3.sum(['auto', 'tele'], (p) => (row === 'low' ? r[`${p}_low`] + r[`${p}_floor`] : r[`${p}_${row}_cones`] + r[`${p}_${row}_cubes`]))

export function prepare({ scouting_wildstang, grid_nodes_wildstang }) {
  const id = (r) => `${r.match} ${r.alliance}`
  const nodes = d3.rollup(grid_nodes_wildstang.filter((n) => n.event === EVENT && n.final_piece), (g) => g.length, id, (n) => n.row)
  const full = [...groupBy(scouting_wildstang.filter((r) => r.event === EVENT), id)].filter(([, g]) => g.length === 3)
  const pairs = full.flatMap(([key, g]) => Object.keys(ROWS).map((row) => ({ row, real: nodes.get(key)?.get(row) ?? 0, seen: d3.sum(g, (r) => scouted(r, row)) })))
  const all = d3.sum(pairs, (p) => p.real), of = (row) => pairs.filter((p) => p.row === row)
  const missed = Object.keys(ROWS).map((row) => ({ kind: 'missed', row, pieces: d3.sum(of(row), (p) => Math.max(0, p.real - p.seen)), placed: d3.sum(of(row), (p) => p.real) }))
  const steps = [...missed, { kind: 'extra', row: null, pieces: d3.sum(pairs, (p) => Math.max(0, p.seen - p.real)), placed: all }]
  let at = 100
  const moves = steps.map((s) => { const value = ((s.kind === 'extra' ? 1 : -1) * 100 * s.pieces) / all, from = at; at += value; return { ...s, value, from, to: at } })
  return [
    { kind: 'official', row: null, pieces: all, placed: all, value: 100, from: 0, to: 100 },
    ...moves,
    { kind: 'scouted', row: null, pieces: d3.sum(pairs, (p) => p.seen), placed: all, value: at, from: 0, to: at },
  ]
}

const name = (d) => ({ official: 'Really on the grid', missed: `Missed, ${ROWS[d.row]} row`, extra: 'Written down too often', scouted: 'In our scouting' }[d.kind])
const total = (d) => d.kind === 'official' || d.kind === 'scouted'

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 560, f = frame(el, { height: 66 * rows.length + 56, margin: { top: 4, left: 2, right: wide ? 44 : 38 } })
  const x = d3.scaleLinear([0, 100], [0, f.w]), step = f.h / rows.length, thick = 24, y = (i) => i * step + 26
  const color = (d) => (total(d) ? C.muted : d.kind === 'missed' ? C.s2 : C.s1)
  const note = (d) => (d.kind === 'missed' ? `${d.pieces} of the ${fmt.int(d.placed)} pieces there, ${fmt.pct(d.pieces / d.placed)}`
    : d.kind === 'extra' ? `${d.pieces} pieces that were not there` : `${fmt.int(d.pieces)} pieces`)

  xAxis(f, x, { label: 'Per 100 official pieces', grid: true, ticks: 5 })
  f.g.append('g').selectAll('line').data(d3.pairs(rows)).join('line').attr('x1', ([a]) => x(a.to)).attr('x2', ([a]) => x(a.to)).attr('y1', (d, i) => y(i) + thick)
    .attr('y2', (d, i) => y(i + 1)).attr('stroke', C.ink2)
  const marks = f.g.append('g').selectAll('path').data(rows).join('path')
    .attr('d', (d, i) => bar(x(Math.min(d.from, d.to)), y(i), Math.abs(x(d.to) - x(d.from)), thick, d.value < 0 ? 'left' : 'right')).attr('fill', color)
  const words = f.g.append('g').style('pointer-events', 'none').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(2,${y(i)})`)
  words.append('text').attr('class', 'strong halo').attr('y', -7).style('font-size', '13px').text(name)
  words.append('text').attr('class', (d) => (total(d) ? null : 'soft halo')).attr('x', (d) => (total(d) ? 8 : 0)).attr('y', 16).text(note)
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong').attr('x', (d) => x(Math.max(d.from, d.to)) + 6).attr('y', (d, i) => y(i) + 17)
    .style('font-size', '14px')
    .text((d) => (total(d) ? fmt.auto(d.to) : fmt.signed(d.value)))
  tip(marks, (d) => ({ title: name(d), rows: [['Pieces', fmt.int(d.pieces)], ['Per 100 official pieces', total(d) ? fmt.one(d.value) : fmt.signed(d.value)]] }))
}

export function takeaway(rows) {
  const missed = rows.filter((d) => d.kind === 'missed'), worst = d3.greatest(missed, (d) => d.pieces), all = d3.sum(missed, (d) => d.pieces), end = rows.at(-1)
  return `The scouting holds about ${fmt.int(end.to)} of every 100 pieces. ${fmt.pct(worst.pieces / all)} of the missed pieces belong to the ${ROWS[worst.row]} row, where scouts miss ${fmt.pct(worst.pieces / worst.placed)} of what is placed. Watching that row more closely fixes most of the gap.`
}
