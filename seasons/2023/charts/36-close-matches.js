import { d3, frame, yAxis, bar, tip, alliance, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2023-36',
  title: 'How many matches are really close?',
  question: 'By how many points are matches won, and how often would one more action have changed the winner?',
  form: 'Margin distribution',
  family: 'prediction',
  data: 'season_matches.csv',
  scope: 'All official events of 2023, every qualification match in the world',
  shape: '[{ winner, low, high, count }] one row per column; winner is red, blue or tie, low to high is the margin in points',
  read: 'The margin is the winner’s score minus the loser’s score. Matches won by blue stand on the left, matches won by red on the right, and ties in the middle. The closer to the middle, the closer the match. The last column on each side holds all larger margins.',
  adapt: 'Set CLOSE to what one last action is worth in your game. Filter season_matches by event to see only yours.',
}

const CLOSE = 10            // in 2023 one balanced robot at the end brought 10 points
const BIN = 10, LAST = 100  // margins above LAST share one column

export function prepare({ season_matches }) {
  const margins = season_matches.filter((m) => m.level === 'qm' && m.red > 0 && m.blue > 0).map((m) => m.red - m.blue)
  const side = (winner, sign) => d3.range(1, LAST + 2, BIN).map((low) => {
    const high = low > LAST ? Infinity : low + BIN - 1
    return { winner, low, high: low > LAST ? null : high, count: margins.filter((v) => v * sign >= low && v * sign <= high).length }
  })
  return [...side('blue', -1).reverse(), { winner: 'tie', low: 0, high: 0, count: margins.filter((v) => v === 0).length }, ...side('red', 1)]
}

const isClose = (d) => d.high !== null && d.high <= CLOSE
const closeShare = (rows) => d3.sum(rows.filter(isClose), (d) => d.count) / d3.sum(rows, (d) => d.count)

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 560, f = frame(el, { height: 370, margin: { top: 78, left: 44, right: 8, bottom: 46 } }), all = d3.sum(rows, (d) => d.count)
  const thin = 12, bw = (f.w - thin) / (rows.length - 1), n = (rows.length - 1) / 2, x = (d, i) => i * bw - (i > n ? bw - thin : 0), width = (d) => (d.winner === 'tie' ? thin : bw)
  const y = d3.scaleLinear([0, d3.max(rows, (d) => d.count / all)], [f.h, 0]).nice(), margin = (d) => (d.high === null ? `more than ${LAST}` : d.high ? `${d.low} to ${d.high}` : 'no')

  yAxis(f, y, { label: 'Share of matches', format: fmt.pct, values: y.ticks(5).slice(0, -1) })
  const marks = f.g.append('g').selectAll('path').data(rows).join('path')
    .attr('d', (d, i) => bar(x(d, i) + 1, y(d.count / all), width(d) - 2, f.h - y(d.count / all), 'up'))
    .attr('fill', (d) => (d.winner === 'tie' ? C.ink2 : alliance(d.winner))).attr('fill-opacity', (d) => (isClose(d) ? 1 : 0.45))
  // the axis is written at the edges of the columns, counting up from the middle to both sides
  const edges = d3.range(0, LAST + 1, wide ? 20 : 50).flatMap((v) => (v ? [[v, -1], [v, 1]] : [[0, 0]])), px = ([v, s]) => f.w / 2 + s * (thin / 2 + (v / BIN) * bw)
  const axis = f.g.append('g').attr('class', 'axis')
  axis.append('line').attr('x2', f.w).attr('y1', f.h).attr('y2', f.h).attr('stroke', C.axis)
  axis.selectAll('text').data(edges).join('text').attr('x', px).attr('y', f.h + 17).attr('text-anchor', 'middle').text(([v]) => v)
  axis.append('text').attr('class', 'axis-label').attr('x', f.w / 2).attr('y', f.h + 38).attr('text-anchor', 'middle').text('Points between winner and loser')

  const near = rows.map((d, i) => [d, i]).filter(([d]) => isClose(d)), from = x(...near[0]), [last, lastAt] = near.at(-1), to = x(last, lastAt) + width(last)
  f.g.append('path').attr('d', `M${from},-10v-8H${to}v8`).attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 1.5)
  f.g.append('text').attr('class', 'strong').attr('x', f.w / 2).attr('y', -44).attr('text-anchor', 'middle').style('font-size', '22px').text(fmt.pct(closeShare(rows)))
  f.g.append('text').attr('class', 'soft').attr('x', f.w / 2).attr('y', -26).attr('text-anchor', 'middle').text(`within ${CLOSE} points`)
  const wins = f.g.append('g').selectAll('g').data(['blue', 'red']).join('g').attr('transform', (d, i) => `translate(${i ? f.w - 4 : 4},-44)`)
    .attr('text-anchor', (d, i) => (i ? 'end' : 'start'))
  wins.append('rect').attr('x', (d, i) => (i ? -11 : 0)).attr('y', -10).attr('width', 11).attr('height', 11).attr('rx', 2).attr('fill', alliance)
  wins.append('text').attr('class', 'strong').attr('x', (d, i) => (i ? -17 : 17)).style('font-size', '13px').text((d) => `${d === 'red' ? 'Red' : 'Blue'} wins`)
  wins.append('text').attr('class', 'soft').attr('y', 17).text((d) => fmt.pct1(d3.sum(rows.filter((r) => r.winner === d), (r) => r.count) / all))
  tip(marks, (d) => ({
    title: d.winner === 'tie' ? 'Tie' : `${d.winner === 'red' ? 'Red' : 'Blue'} wins by ${margin(d)} points`,
    rows: [['Matches', fmt.int(d.count)], ['Share', fmt.pct1(d.count / all)]],
  }))
}

export function takeaway(rows) {
  const all = d3.sum(rows, (d) => d.count), wide = d3.sum(rows.filter((d) => d.low > 50), (d) => d.count) / all, share = (w) => d3.sum(rows.filter((d) => d.winner === w), (d) => d.count) / all
  const even = Math.abs(share('red') - share('blue')) < 0.02
  return `${fmt.pct(closeShare(rows))} of ${fmt.int(all)} matches end within ${CLOSE} points, about one balanced robot at the end of the match. Another ${fmt.pct(wide)} are one-sided, with more than 50 points between the alliances. ${even ? 'Red and blue win equally often' : 'One colour wins more often'}.`
}
