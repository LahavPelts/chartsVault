import { d3, frame, xAxis, yAxis, rampLegend, diverge, inkOn, tip, C, fmt } from '../../../lib/vault.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2016-21',
  title: 'Which mix of boulders and crossings wins?',
  question: 'How often does an alliance win with each mix of boulders and crossings?',
  form: 'Win-rate heat map',
  family: 'relationship',
  data: 'matches.csv',
  scope: 'Five regional and district events 2016, 419 qualification matches',
  shape: '[{ crossings, boulders, alliances, winRate }] one row per combination',
  read: 'Find an alliance’s boulders along the bottom and its crossings on the left (each of the five defenses counts twice, so 10 is the most, and 8 are needed for a breach). Teal cells win more than half of their matches, orange cells win fewer. The small number is how many alliances are behind the cell. Cells with fewer than 5 alliances stay empty. A tie counts as half a win.',
  adapt: 'Use the two things your alliances argue about most. Change the bins in BOULDERS and CROSSINGS so that most cells have 5 or more rows.',
}

const EVENTS = ['2016ista', '2016wasno', '2016cama', '2016cada', '2016casj']
const BOULDERS = [[0, 0], [1, 1], [2, 2], [3, 3], [4, 5], [6, 7], [8, 99]]
const CROSSINGS = [[10, 10], [9, 9], [8, 8], [7, 7], [6, 6], [0, 5]]   // credited crossings, 10 is the most that count
const FEWEST = 5
const POINTS = { W: 1, T: 0.5, L: 0 }
const name = ([a, b]) => (a === b ? String(a) : b === 99 ? `${a}+` : `${a}-${b}`)

export function prepare({ matches }) {
  const played = matches.filter((m) => EVENTS.includes(m.event) && m.level === 'qm')
  return CROSSINGS.flatMap((c) => BOULDERS.map((b) => {
    const g = played.filter((m) => m.defenses >= c[0] && m.defenses <= c[1] && m.boulders >= b[0] && m.boulders <= b[1])
    return { crossings: name(c), boulders: name(b), alliances: g.length, winRate: g.length >= FEWEST ? mean(g.map((m) => POINTS[m.result])) : null }
  }))
}

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 500
  const f = frame(el, { height: 420, margin: { top: 22, left: 36, right: 4 } })
  const x = d3.scaleBand(rows.map((d) => d.boulders), [0, f.w]).padding(0.04), y = d3.scaleBand(rows.map((d) => d.crossings), [0, f.h]).padding(0.05)
  const color = diverge([0, 0.5, 1]), full = rows.filter((d) => d.winRate !== null)

  rampLegend(f, color, { label: 'Matches won', format: fmt.pct })
  xAxis(f, x, { label: 'Boulders scored by the alliance' }).select('.domain').remove()
  yAxis(f, y, { label: 'Crossings that scored' })
  f.g.append('g').selectAll('rect').data(rows.filter((d) => d.winRate === null)).join('rect')
    .attr('x', (d) => x(d.boulders) + 0.5).attr('y', (d) => y(d.crossings) + 0.5).attr('width', x.bandwidth() - 1).attr('height', y.bandwidth() - 1).attr('rx', 2).attr('fill', 'none').attr('stroke', C.grid)
  const cells = f.g.append('g').selectAll('g').data(full).join('g').attr('transform', (d) => `translate(${x(d.boulders)},${y(d.crossings)})`)
  cells.append('rect').attr('width', x.bandwidth()).attr('height', y.bandwidth()).attr('rx', 2).attr('fill', (d) => color(d.winRate))
  const text = (dy, size, weight, value) => cells.append('text').attr('text-anchor', 'middle').attr('x', x.bandwidth() / 2).attr('y', y.bandwidth() / 2 + dy)
    .style('font-size', `${size}px`).style('font-weight', weight).style('fill', (d) => inkOn(color(d.winRate))).text(value)
  text(1, small ? 12 : 15, 650, (d) => fmt.pct(d.winRate))
  text(16, small ? 10 : 11, 400, (d) => d.alliances)
  tip(cells, (d) => ({ title: `${d.crossings} crossings, ${d.boulders} boulder${d.boulders === '1' ? '' : 's'}`, rows: [['Matches won', fmt.pct(d.winRate), color(d.winRate)], ['Alliances', d.alliances]] }))
}

export function takeaway(rows) {
  const row = d3.greatest(d3.group(rows, (d) => d.crossings).values(), (g) => d3.sum(g, (d) => d.alliances)).filter((d) => d.winRate !== null)
  const a = row[0], b = row.at(-1), all = d3.sum(rows, (d) => d.alliances), share = d3.sum(row, (d) => d.alliances) / all, most = d3.greatest(rows, (d) => d.alliances)
  return `${fmt.pct(share)} of all alliances made exactly ${a.crossings} crossings, and boulders decided between them: with ${a.boulders} boulders they won ${fmt.pct(a.winRate)}, with ${b.boulders} boulders ${fmt.pct(b.winRate)}. The most common mix, ${most.crossings} crossings and ${most.boulders} boulders, won ${fmt.pct(most.winRate)}.`
}
