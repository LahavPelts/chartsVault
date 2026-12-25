import { d3, frame, tip, spread, C, fmt } from '../../../lib/vault.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2018-03',
  title: 'The scale, not the switch, separates winners from losers',
  question: 'How much of the match does the winning alliance own the scale, and how much its own switch?',
  form: 'Nested squares',
  family: 'composition',
  data: 'matches.csv',
  scope: 'Israel district championship 2018, all matches with a winner, official data',
  shape: '[{ place, match, winner, loser }] average seconds, one row per place',
  read: 'The area of a square is time. All three squares start in the same corner, so compare each coloured square with the big one: that is the share of the match. A Boost is a power-up that doubles points for 10 seconds, and the official data counts those seconds twice. So the numbers can be up to 10 seconds too high.',
  adapt: 'Works for one whole and a few parts of very different size. List your own places in PLACES.',
}

const EVENT = '2018iscmp'
const PLACES = {
  'The scale': ['auto_scale_secs', 'teleop_scale_secs'],
  'Their own switch': ['auto_switch_secs', 'teleop_switch_secs'],
}

export function prepare({ matches }, season) {
  const match = season.timing.totalSec
  const played = matches.filter((m) => m.event === EVENT && m.teleop_scale_secs !== null)
  // boosted seconds can push one alliance past the length of the match, so each total is capped there
  const average = (result, columns) => mean(played.filter((m) => m.result === result).map((m) => Math.min(match, d3.sum(columns, (c) => m[c]))))
  return Object.entries(PLACES).map(([place, columns]) => ({ place, match, winner: average('W', columns), loser: average('L', columns) }))
}

export function draw(el, rows) {
  const W = el.clientWidth || 720, stacked = W < 560, labelRoom = 88, gap = 24
  const cell = stacked ? W : (W - gap * (rows.length - 1)) / rows.length, side = Math.min(cell - labelRoom, 300), rowH = side + 46
  const f = frame(el, { height: stacked ? rowH * rows.length + 6 : rowH, margin: { top: 28, right: 0, bottom: 4, left: 0 } })
  const length = d3.scaleSqrt([0, rows[0].match], [0, side])   // area, not side, carries the number
  const LEVELS = [['match', 'Whole match', C.faint, C.axis], ['winner', 'Winners', C.s1, C.surface], ['loser', 'Losers', C.s4, C.surface]]

  const panels = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => (stacked ? `translate(1,${i * rowH})` : `translate(${i * (cell + gap) + 1},0)`))
  panels.append('text').attr('class', 'strong').attr('y', -11).style('font-size', '13px').text((d) => d.place)
  const squares = panels.selectAll('rect').data((d) => LEVELS.map(([key, name, fill, stroke]) => ({ ...d, name, fill, stroke, seconds: d[key], size: length(d[key]) }))).join('rect')
    .attr('y', (d) => side - d.size).attr('width', (d) => d.size).attr('height', (d) => d.size).attr('rx', 2)
    .attr('fill', (d) => d.fill).attr('stroke', (d) => d.stroke).attr('stroke-width', 1.5)
  tip(squares, (d) => ({ title: `${d.place}: ${d.name.toLowerCase()}`, rows: [['Seconds', fmt.one(d.seconds), d.fill], ['Share of the match', fmt.pct(d.seconds / d.match)]] }))

  // each name sits beside the top edge of its square; edges that are close together get their names pushed apart
  const names = panels.selectAll('g').data((d) => spread(LEVELS.map(([key, name]) => ({ name, seconds: d[key], size: length(d[key]) })), { pos: (q) => side - q.size, gap: 34, min: 8, max: side - 22 })).join('g').style('pointer-events', 'none')
  names.append('path').attr('fill', 'none').attr('stroke', C.ink2).attr('d', (d) => `M${d.size - 6},${side - d.size}H${side + 3}L${side + 11},${d.at}`)
  names.append('text').attr('class', 'soft').attr('x', side + 15).attr('y', (d) => d.at + 2).text((d) => d.name)
  names.append('text').attr('class', 'strong').attr('x', side + 15).attr('y', (d) => d.at + 17).style('font-size', '14px').text((d) => `${fmt.int(d.seconds)} s`)
}

export function takeaway(rows) {
  const [scale, own] = rows
  return `Winners hold the scale for ${fmt.int(scale.winner)} of ${scale.match} seconds, ${fmt.one(scale.winner / scale.loser)} times as long as losers (${fmt.int(scale.loser)}). On their own switch the gap is much smaller: ${fmt.int(own.winner)} seconds against ${fmt.int(own.loser)}.`
}
