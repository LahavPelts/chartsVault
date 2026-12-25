import { d3, frame, yAxis, legend, bar, tip, seq, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2020-27',
  title: 'Who brings the 50 power cells?',
  question: 'When an alliance reaches the 50-cell bonus, is it the work of one robot or of three?',
  form: 'Stack to a target',
  family: 'composition',
  data: 'scouting_6328_chezy2021.csv',
  scope: 'Chezy Champs, off-season event in October 2021, alliances with 45 power cells or more',
  shape: '[{ match, alliance, total, robots: [{ team, cells }] }] one row per alliance, robots and alliances sorted by cells',
  read: 'Each column is one alliance in one match. Its three robots are stacked, best scorer at the bottom, up to the dashed line at 50 cells, which gave a bonus ranking point at this event. Dashed outlines show what was missing. Counted by scouts, so a column close to the line may have been just on the other side.',
  adapt: 'Set TARGET to any bonus that needs a number of game pieces, and FROM to how close an alliance must be to appear.',
}

const TARGET = 50
const FROM = 45
const ORDER = ['Best scorer', 'Second robot', 'Third robot']

export function prepare({ scouting_6328_chezy2021 }) {
  const rows = [...groupBy(scouting_6328_chezy2021, (r) => `${r.match} ${r.alliance}`).values()].map((g) => ({
    match: g[0].match, alliance: g[0].alliance, total: d3.sum(g, (r) => r.cells), target: TARGET,
    robots: sortBy(g, 'cells', 'desc').map((r) => ({ team: r.team, cells: r.cells })),
  }))
  return sortBy(rows.filter((d) => d.total >= FROM), 'total', 'desc')
}

export function draw(el, rows) {
  const f = frame(el, { height: 420, margin: { top: 28, right: 6, bottom: 30 } }), target = rows[0].target, small = f.w < 500
  const shade = seq([0, 9]), color = (i) => shade([7.5, 4.5, 1.5][i])
  const x = d3.scaleBand(rows.map((d) => `${d.match} ${d.alliance}`), [0, f.w]).padding(0.2), y = d3.scaleLinear([0, d3.max(rows, (d) => d.total)], [f.h, 0]).nice()
  const left = (d) => x(`${d.match} ${d.alliance}`), w = x.bandwidth()

  legend(f, [...ORDER.map((label, i) => ({ label, color: color(i) })), { label: 'missing', color: C.ink2, shape: 'dash' }])
  yAxis(f, y, { label: 'Power cells in the match' })
  f.g.append('text').attr('class', 'axis-label').attr('x', f.w).attr('y', f.h + 20).attr('text-anchor', 'end').text(`${rows.length} alliances, most cells first`)
  f.g.append('line').attr('x2', f.w).attr('y1', f.h).attr('y2', f.h).attr('stroke', C.axis)

  const blocks = rows.flatMap((d) => { let at = 0; return d.robots.map((r, i) => { const b = { ...d, ...r, place: i, from: at }; at += r.cells; return b }) }).filter((b) => b.cells)
  const marks = f.g.append('g').selectAll('path').data(blocks).join('path').attr('fill', (b) => color(b.place))
    .attr('d', (b) => bar(left(b), y(b.from + b.cells), w, Math.max(1, y(0) - y(b.cells) - 1.5), 'up', b.from + b.cells === b.total ? 2 : 0))
  f.g.append('g').selectAll('rect').data(rows.filter((d) => d.total < target)).join('rect').attr('x', (d) => left(d) + 0.75).attr('width', w - 1.5)
    .attr('y', y(target)).attr('height', (d) => y(d.total) - y(target) - 1)
    .attr('fill', 'none').attr('stroke', C.ink2).attr('stroke-dasharray', '3 2')
  f.g.append('line').attr('class', 'ref').attr('x2', f.w).attr('y1', y(target)).attr('y2', y(target)).style('stroke', C.ink)
  f.g.append('text').attr('class', 'strong halo').attr('x', f.w).attr('y', y(target) - (small ? 34 : 22)).attr('text-anchor', 'end').style('font-size', '12px')
    .text(`${target} cells: bonus point`)
  tip(marks, (b) => ({ title: `${b.match}, ${b.alliance} alliance: ${b.total} cells`, rows: b.robots.map((r, i) => [`Team ${r.team}`, r.cells, color(i)]) }), { focus: true })
}

export function takeaway(rows) {
  const there = rows.filter((d) => d.total >= d.target), share = (i) => mean(there.map((d) => d.robots[i].cells / d.total))
  const two = there.filter((d) => d.robots[0].cells + d.robots[1].cells >= d.target).length, one = there.filter((d) => d.robots[0].cells >= d.target).length
  return `Two strong scorers are often enough: in ${two} of the ${there.length} alliances that reached ${there[0].target} cells, the best two robots did not need the third. ` +
    `The best robot brought ${fmt.pct(share(0))} of the cells on average, but it did the whole job alone ${one === 1 ? 'only once' : `${one} times`}.`
}
