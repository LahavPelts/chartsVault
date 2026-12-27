import { d3, frame, xAxis, yAxis, legend, tip, C, fmt } from '../../../lib/vault.js'
import { rateInterval, mean, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2022-36',
  title: 'Does a 70% chance mean 70%?',
  question: 'When a prediction gives an alliance a certain chance, does it really win that often?',
  form: 'Calibration curve',
  family: 'prediction',
  data: 'season_matches.csv',
  scope: 'All of 2022 worldwide, 14,451 matches with a winner',
  shape: '[{ from, to, said, won, low, high, matches }] one row per group of matches with a similar predicted chance',
  read: 'Before every match, Statbotics (a public rating website) gives red a chance to win. Here all matches with a similar chance are put together in ten groups. Each dot shows how often red really won in that group. '
    + 'On the dashed line the prediction is exactly right. The thin line through a dot is its 95% range: with so many matches it is short. The bars below show how many matches are in each group. Ties are left out.',
  adapt: 'Use it to test your own predictions: you need the chance you gave and who won. With fewer than 200 matches, set BINS to 5.',
}

const BINS = 10

export function prepare({ season_matches }) {
  const played = season_matches.filter((m) => m.red_win_prob !== null && m.red !== m.blue)
  return d3.range(BINS).map((i) => {
    const g = played.filter((m) => Math.min(BINS - 1, Math.floor(m.red_win_prob * BINS)) === i), { rate, low, high } = rateInterval(sum(g.map((m) => +(m.red > m.blue))), g.length)
    return { from: i / BINS, to: (i + 1) / BINS, said: mean(g.map((m) => m.red_win_prob)), won: rate, low, high, matches: g.length }
  }).filter((d) => d.matches)
}

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 520, under = 62
  const f = frame(el, { height: small ? 430 : 540, margin: { top: 24, bottom: 44, left: 46, right: 16 } }), h = f.h - under - 26
  const x = d3.scaleLinear([0, 1], [0, f.w]), y = d3.scaleLinear([0, 1], [h, 0]), n = d3.scaleLinear([0, d3.max(rows, (d) => d.matches)], [0, under])
  legend(f, [{ label: 'what really happened', color: C.red, shape: 'dot' }, { label: 'prediction exactly right', color: C.ink2, shape: 'dash' }])
  xAxis(f, x, { label: 'Chance given to red before the match', format: fmt.pct, values: d3.range(0, 1.01, small ? 0.25 : 0.1) })
  yAxis(f, y, { label: 'How often red really won', format: fmt.pct, values: d3.range(0, 1.01, 0.2) })
  f.g.append('line').attr('class', 'ref').attr('x1', x(0)).attr('y1', y(0)).attr('x2', x(1)).attr('y2', y(1))

  const label = (d) => `${fmt.pct(d.from)} to ${fmt.pct(d.to)}`
  const content = (d) => ({ title: `Chance of ${label(d)}`, rows: [['Predicted on average', fmt.pct1(d.said)], ['Really won', fmt.pct1(d.won), C.red], ['95% range', `${fmt.pct1(d.low)} to ${fmt.pct1(d.high)}`], ['Matches', fmt.int(d.matches)]] })
  const bars = f.g.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.from) + 1).attr('width', (d) => x(d.to) - x(d.from) - 2)
    .attr('y', (d) => f.h - n(d.matches)).attr('height', (d) => n(d.matches)).attr('fill', C.muted)
  tip(bars, content)
  f.g.append('text').attr('class', 'soft').attr('y', f.h - under - 8).text('Matches in each group')
  if (!small) f.g.append('g').attr('text-anchor', 'middle').selectAll('text').data(rows).join('text').attr('x', (d) => x((d.from + d.to) / 2)).attr('y', f.h - 6).style('fill', C.ink).text((d) => fmt.int(d.matches))

  f.g.append('path').attr('d', d3.line((d) => x(d.said), (d) => y(d.won))(rows)).attr('fill', 'none').attr('stroke', C.red).attr('stroke-width', 2)
  f.g.append('g').selectAll('line').data(rows).join('line').attr('x1', (d) => x(d.said)).attr('x2', (d) => x(d.said)).attr('y1', (d) => y(d.low)).attr('y2', (d) => y(d.high)).attr('stroke', C.ink).attr('stroke-width', 1.5)
  const dots = f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.said)).attr('cy', (d) => y(d.won)).attr('r', small ? 4 : 5).attr('fill', C.red).attr('stroke', C.surface).attr('stroke-width', 1.5)
  tip(dots, content)
  const over = (d) => d.won > d.said   // numbers go on the side away from the dashed line
  if (!small) f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong halo').attr('x', (d) => x(d.said) + (over(d) ? -11 : 11)).attr('y', (d) => y(d.won) + (over(d) ? -7 : 13)).attr('text-anchor', (d) => (over(d) ? 'end' : 'start')).text((d) => fmt.pct(d.won))
}

export function takeaway(rows) {
  const near = d3.least(rows, (d) => Math.abs((d.from + d.to) / 2 - 0.75)), off = d3.greatest(rows, (d) => Math.abs(d.won - d.said)), gap = 100 * mean(rows.map((d) => Math.abs(d.won - d.said)))
  return `Almost. When red got a chance of about ${fmt.pct(near.said)}, it won ${fmt.pct(near.won)} of the time. On average the groups are ${fmt.one(gap)} percentage points off, and never more than ${fmt.one(100 * Math.abs(off.won - off.said))}. ${rows.at(-1).won > rows.at(-1).said ? 'Clear favourites win a little more often than predicted.' : ''}`.trim()
}
