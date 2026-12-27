import { d3, frame, xAxis, yAxis, legend, bar, tip, cat, C, fmt, cased } from '../../../lib/vault.js'
import { median } from '../../../lib/stats.js'

export const meta = {
  id: '2017-13',
  title: 'How do winning and losing scores differ?',
  question: 'What score did you need to win a qualification match in 2017?',
  form: 'Back-to-back histogram',
  family: 'distribution',
  data: 'season_matches.csv',
  scope: 'Every qualification match of 2017 in the world, 12,468 matches without the ties',
  shape: '[{ low, high, winners, losers, winRate, middleWin, middleLoss }] one row per step of 25 points',
  read: 'Scores go up the page in steps of 25 points. Bars to the right count winning scores, bars to the left losing scores, on the same scale. Compare both sides of one row: where the right bar is longer, that score won more often than it lost. The dashed lines are the middle scores. Scores are official and include fouls.',
  adapt: 'Works for any two groups with one number each. Keep the same scale on both sides, or the picture lies.',
}

const STEP = 25

export function prepare({ season_matches }) {
  const played = season_matches.filter((m) => m.level === 'qm' && m.red !== m.blue)
  const wins = played.map((m) => Math.max(m.red, m.blue)), losses = played.map((m) => Math.min(m.red, m.blue))
  const middleWin = median(wins), middleLoss = median(losses)
  return d3.range(0, d3.max(wins) + 1, STEP).map((low) => {
    const [winners, losers] = [wins, losses].map((a) => a.filter((v) => v >= low && v < low + STEP).length)
    return { low, high: low + STEP, winners, losers, winRate: winners + losers ? winners / (winners + losers) : null, middleWin, middleLoss }
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 500, margin: { top: 24, left: 44, right: 14 } }), color = cat(['winners', 'losers'])
  const most = d3.max(rows, (d) => Math.max(d.winners, d.losers)), x = d3.scaleLinear([-most, most], [0, f.w]).nice()
  const y = d3.scaleLinear([0, rows.at(-1).high], [f.h, 0]), h = y(0) - y(STEP) - 2

  const { middleWin, middleLoss } = rows[0]
  legend(f, [{ label: 'Losing alliances (left)', color: color('losers') }, { label: 'Winning alliances (right)', color: color('winners') }, { label: `Middle score: ${fmt.int(middleLoss)} and ${fmt.int(middleWin)}`, color: C.ink, shape: 'dash' }])
  xAxis(f, x, { label: 'Number of alliances', grid: true, format: (v) => fmt.int(Math.abs(v)) })
  yAxis(f, y, { label: 'Score', values: d3.range(0, rows.at(-1).high + 1, 50), grid: false })

  const sides = rows.flatMap((d) => [{ ...d, side: 'winners', end: 'right' }, { ...d, side: 'losers', end: 'left' }]).filter((d) => d[d.side])
  const long = (d) => x(d[d.side]) - x(0)
  const marks = f.g.append('g').selectAll('path').data(sides).join('path')
    .attr('d', (d) => bar(d.side === 'winners' ? x(0) + 1 : x(0) - 1 - long(d), y(d.high) + 1, long(d), h, d.end)).attr('fill', (d) => color(d.side))

  cased(f.g.append('g').selectAll('line').data([[middleWin, x(0), f.w], [middleLoss, 0, x(0)]]).join('line').attr('class', 'ref').style('stroke', C.ink)
    .attr('x1', (d) => d[1]).attr('x2', (d) => d[2]).attr('y1', (d) => y(d[0])).attr('y2', (d) => y(d[0])))
  f.g.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y2', f.h).attr('stroke', C.axis)
  tip(marks, (d) => ({ title: `${d.low} to ${d.high - 1} points`, rows: [['Won with it', fmt.int(d.winners), color('winners')], ['Lost with it', fmt.int(d.losers), color('losers')], ['Chance to win', fmt.pct(d.winRate)]] }))
}

export function takeaway(rows) {
  const { middleWin, middleLoss } = rows[0], turn = rows.find((d) => d.winRate >= 0.5), safe = rows.find((d) => d.winRate >= 0.9)
  return `The middle winning score was ${fmt.int(middleWin)}, the middle losing score ${fmt.int(middleLoss)}. From about ${turn.low} points a score won more often than it lost, and from ${safe.low} points it won at least 9 times in 10.`
}
