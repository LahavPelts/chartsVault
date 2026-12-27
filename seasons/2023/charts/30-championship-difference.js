import { d3, frame, rampLegend, tip, diverge, inkOn, C, fmt } from '../../../lib/vault.js'
import { uniqueBy } from '../../../lib/data.js'

export const meta = {
  id: '2023-30',
  title: 'Where does championship fill more of the grid?',
  question: 'Which places on the grid does a championship alliance fill that a regional alliance leaves empty?',
  form: 'Difference map',
  family: 'field',
  data: 'grid_nodes_wildstang.csv',
  scope: 'Archimedes division (258 alliance grids) against two regionals, Midwest and Seven Rivers (350 grids), 2023, qualification matches, official data',
  shape: '[{ row, column, piece, regional, championship, change }] one row per node, shares from 0 to 1',
  read: 'This is the grid as you see it when you stand on the field and face it. A node is one place for a cone or a cube. The small numbers say in how many of 100 grids the node was full at the end of the match, first at the regionals, then at championship. The large number is the change: stronger blue means a bigger rise, pink would mean a fall. All numbers are rounded, so a change can look one off.',
  adapt: 'Compare any two groups of matches: early and late, winners and losers. Change BEFORE and AFTER. For another game replace ROWS and the columns with its scoring places.',
}

const BEFORE = ['2023ilch', '2023wila'], AFTER = ['2023arc']
const ROWS = { high: 'Top', mid: 'Middle', low: 'Bottom' }
const COLUMNS = d3.range(1, 10), CUBE_COLUMNS = [2, 5, 8]
const LIMIT = 0.4   // a change this large gets the strongest colour

export function prepare({ grid_nodes_wildstang: nodes }) {
  // the championship file has no playoffs, so the regionals are cut to qualification matches too
  const share = (events) => {
    const own = nodes.filter((n) => events.includes(n.event) && n.match.startsWith('qm')), grids = uniqueBy(own, (n) => `${n.event} ${n.match} ${n.alliance}`).length
    const full = d3.rollup(own.filter((n) => n.final_piece), (g) => g.length / grids, (n) => n.row, (n) => n.column)
    return (row, column) => full.get(row)?.get(column) ?? 0
  }
  const before = share(BEFORE), after = share(AFTER)
  return Object.keys(ROWS).flatMap((row) => COLUMNS.map((column) => {
    const regional = before(row, column), championship = after(row, column)
    return { row, column, piece: row === 'low' ? 'any piece' : CUBE_COLUMNS.includes(column) ? 'cube' : 'cone', regional, championship, change: championship - regional }
  }))
}

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 560, left = wide ? 58 : 46
  const f = frame(el, { height: wide ? 330 : 246, margin: { top: 28, right: 2, bottom: 40, left } })
  const gap = wide ? 14 : 7, cell = (f.w - 2 * gap) / 9, tall = f.h / 3, paint = diverge([-LIMIT, 0, LIMIT])
  const x = (d) => (d.column - 1) * cell + Math.floor((d.column - 1) / 3) * gap, y = (d) => Object.keys(ROWS).indexOf(d.row) * tall
  const points = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(100 * v))}`

  rampLegend(f, paint, { label: 'Full grids in 100, change', format: points })
  const marks = f.g.append('g').selectAll('rect').data(rows).join('rect')
    .attr('x', (d) => x(d) + 1).attr('y', (d) => y(d) + 1).attr('width', cell - 2).attr('height', tall - 2).attr('rx', 3).attr('fill', (d) => paint(d.change))
  const words = f.g.append('g').style('pointer-events', 'none').attr('text-anchor', 'middle').selectAll('g').data(rows).join('g')
    .attr('transform', (d) => `translate(${x(d) + cell / 2},${y(d) + tall / 2})`).style('--on', (d) => inkOn(paint(d.change)))
  words.append('text').attr('class', 'strong').attr('y', wide ? 1 : 5).style('font-size', wide ? '19px' : '12px').style('fill', 'var(--on)').text((d) => points(d.change))
  if (wide) words.append('text').attr('y', 21).style('fill', 'var(--on)').text((d) => `${Math.round(100 * d.regional)} → ${Math.round(100 * d.championship)}`)

  f.g.append('g').selectAll('text').data(Object.entries(ROWS)).join('text').attr('class', 'strong').attr('x', -left).attr('y', ([row]) => y({ row }) + tall / 2 + 4)
    .style('font-size', '12px').text(([, name]) => name)
  // cones go on poles, drawn as a triangle; cubes go on shelves, drawn as a square
  const top = f.g.append('g').selectAll('g').data(rows.slice(0, 9)).join('g').attr('transform', (d) => `translate(${x(d) + cell / 2},-14)`)
  top.append('path').attr('transform', wide ? 'translate(-18,0)' : null).attr('fill', C.ink2).attr('d', (d) => (d.piece === 'cube' ? 'M-5,-5h10v10h-10z' : 'M0,-6L6,5H-6z'))
  if (wide) top.append('text').attr('class', 'soft').attr('x', -7).attr('y', 4).text((d) => d.piece)
  const under = f.g.append('g').selectAll('g').data(['outer grid', wide ? 'co-op grid (shared bonus)' : 'co-op grid', 'outer grid']).join('g')
    .attr('transform', (d, i) => `translate(${i * (3 * cell + gap)},${f.h + 8})`)
  under.append('path').attr('d', `M1,0v5H${3 * cell - 1}v-5`).attr('fill', 'none').attr('stroke', C.axis)
  under.append('text').attr('class', 'soft').attr('x', 1.5 * cell).attr('y', 21).attr('text-anchor', 'middle').text((d) => d)
  tip(marks, (d) => ({
    title: `${ROWS[d.row]} row, column ${d.column} (${d.piece})`,
    rows: [['Full at regionals', fmt.pct(d.regional)], ['Full at championship', fmt.pct(d.championship)], ['Change', `${points(d.change)} in 100 grids`]],
  }))
}

export function takeaway(rows) {
  const lines = d3.groups(rows, (d) => d.row).map(([row, g]) => ({ row, before: d3.mean(g, (d) => d.regional), after: d3.mean(g, (d) => d.championship) }))
    .sort((a, b) => b.after - b.before - (a.after - a.before))
  const [most] = lines, least = lines.at(-1), fell = rows.filter((d) => d.change < 0).length
  return `The ${ROWS[most.row].toLowerCase()} row changes most: its nodes are full in ${fmt.pct(most.before)} of regional grids and ${fmt.pct(most.after)} at championship. The ${ROWS[least.row].toLowerCase()} row gains least, and ${fell ? `${fell} of ${rows.length} nodes are used less` : 'no node is used less'}.`
}
