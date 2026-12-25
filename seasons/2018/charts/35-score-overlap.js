import { d3, frame, xAxis, legend, crosshair, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { multiFit, normalCdf, normalPdf, sd, winChance } from '../../../lib/stats.js'

export const meta = {
  id: '2018-35',
  title: 'How likely was this upset?',
  question: 'Before the final started, how often would the weaker side win?',
  form: 'Overlapping forecasts',
  family: 'prediction',
  data: 'matches.csv',
  scope: 'First match of the Auburn district final 2018, spread from about 1,000 other matches in the file',
  shape: '[{ alliance, teams, expected, spread, chance, score }] one row per alliance',
  read: 'Each hill shows which scores were likely, judged by the robots’ earlier matches. A wide hill means we cannot be sure. Where the hills overlap, both alliances could have scored the same; the size of that area is not the chance to win. The dots are the real scores. The written chance is an estimate from how far score gaps landed from their forecast in the other matches.',
  adapt: 'Set EVENT and MATCH, or give draw() two expected scores and their spread for a match you have not played yet.',
}

const EVENT = '2018waahs', MATCH = 'f1m1'

export function prepare({ matches }) {
  const games = [...groupBy(matches.filter((r) => r.teleop !== null), (r) => r.event + r.match).values()].filter((g) => g.length === 2)
  const isFinal = (r) => r.event === EVENT && r.level === 'f'
  const past = games.filter(([a]) => !isFinal(a)).flatMap(([a, b]) => [{ x: [a.pred_score, b.pred_score], y: a.score }, { x: [b.pred_score, a.pred_score], y: b.score }])
  // how real scores followed the ratings of both sides, and how far they usually landed from that line
  const fit = multiFit(past.map((d) => d.x), past.map((d) => d.y)), miss = past.map((d) => d.y - fit.predict(d.x)), spread = sd(miss)
  // seconds one side owns the scale are lost to the other, so the gap between two scores is measured directly instead of adding two separate spreads
  const gapSpread = sd(miss.map((v, i) => v - miss[i % 2 ? i - 1 : i + 1]))
  const match = games.find(([a]) => a.event === EVENT && a.match === MATCH)
  const rows = match.map((r, i) => ({ alliance: r.alliance, teams: [r.team1, r.team2, r.team3], expected: fit.predict([r.pred_score, match[1 - i].pred_score]), spread, score: r.score }))
  return rows.map((d, i) => ({ ...d, chance: normalCdf(d.expected - rows[1 - i].expected, 0, gapSpread) }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 380, margin: { top: 62, left: 14, right: 14, bottom: 60 } }), small = f.w < 500
  const x = d3.scaleLinear([Math.max(0, d3.min(rows, (d) => d.expected - 2.9 * d.spread)), d3.max(rows, (d) => d.expected + 2.9 * d.spread)], [0, f.w])
  const xs = d3.range(Math.ceil(x.domain()[0]), x.domain()[1], 2), y = d3.scaleLinear([0, d3.max(rows, (d) => normalPdf(0, 0, d.spread))], [f.h, 0])
  const height = (d, v) => normalPdf(v, d.expected, d.spread), color = (d) => (d.alliance === 'red' ? C.red : C.blue)
  const area = (top) => d3.area((v) => x(v), f.h, (v) => y(top(v)))(xs)

  legend(f, [{ label: 'red alliance', color: C.red }, { label: 'blue alliance', color: C.blue }, { label: 'scores both could reach', color: C.muted }, { label: 'real score', color: C.ink, shape: 'ring' }])
  f.g.append('path').attr('d', area((v) => d3.min(rows, (d) => height(d, v)))).attr('fill', C.muted).attr('fill-opacity', 0.55)
  const hills = f.g.append('g').selectAll('g').data(rows).join('g')
  hills.append('path').attr('d', (d) => area((v) => height(d, v))).attr('fill', color).attr('fill-opacity', 0.1)
  hills.append('path').attr('d', (d) => d3.line((v) => x(v), (v) => y(height(d, v)))(xs)).attr('fill', 'none').attr('stroke', color).attr('stroke-width', 2.5)
  hills.append('line').attr('x1', (d) => x(d.expected)).attr('x2', (d) => x(d.expected)).attr('y1', 0).attr('y2', f.h).attr('stroke', color).attr('stroke-width', 1)

  // each name leans away from the other hill
  const left = d3.least(rows, (d) => d.expected), anchor = (d) => (d === left ? 'end' : 'start'), lx = (d) => x(d.expected) + (d === left ? 10 : -10)
  const name = f.g.append('g').selectAll('g').data(rows).join('g').attr('text-anchor', anchor).attr('transform', (d) => `translate(${lx(d)},-46)`)
  name.append('text').attr('class', 'strong').style('font-size', small ? '15px' : '20px').attr('y', 4).text((d) => `${fmt.pct(d.chance)} to win`)
  name.append('text').attr('class', 'soft').attr('y', 21).text((d) => (small ? `about ${fmt.int(d.expected)} points` : `${d.teams.join(', ')}: about ${fmt.int(d.expected)} points`))

  xAxis(f, x, { label: 'Match score, fouls included' })
  const real = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${x(d.score)},${f.h})`)
  real.append('circle').attr('r', 7).attr('fill', color).attr('stroke', C.ink).attr('stroke-width', 2)
  real.append('text').attr('class', 'halo strong').attr('text-anchor', 'middle').attr('y', -13).style('font-size', '13px').text((d) => d.score)
  crosshair(f, { xs, x, dots: (v) => rows.map((d) => ({ y: y(height(d, v)), color: color(d) })) },
    (v) => ({ title: `${v} points or more`, rows: rows.map((d) => [`${d.alliance === 'red' ? 'Red' : 'Blue'} alliance`, fmt.pct(winChance(d.expected, d.spread, v, 0)), color(d)]) }))
}

export function takeaway(rows) {
  const winner = d3.greatest(rows, (d) => d.score), other = rows.find((d) => d !== winner), upset = winner.expected < other.expected
  const name = winner.alliance === 'red' ? 'Red' : 'Blue'
  return `${name} had ${fmt.pct(winner.chance)} to win, ${upset ? `about 1 in ${Math.round(1 / winner.chance)}, and still took the match` : 'and took the match as expected,'} ${winner.score} to ${other.score}. About two in three scores land within ${fmt.int(winner.spread)} points of their forecast, and the two sides were only ${fmt.int(Math.abs(winner.expected - other.expected))} points apart.`
}
