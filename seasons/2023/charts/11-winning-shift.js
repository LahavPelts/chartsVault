import { d3, frame, xAxis, yAxis, tip, cat, C, fmt } from '../../../lib/vault.js'
import { random } from '../../../lib/stats.js'

export const meta = {
  id: '2023-11',
  title: 'Are winners better everywhere, or only at the top?',
  question: 'Do winning alliances stand out because of great matches, or because they have no bad ones?',
  form: 'Quantile shift plot',
  family: 'distribution',
  data: 'matches.csv',
  scope: 'FIRST Championship 2023, all 8 divisions, qualification matches with a winner',
  shape: '[{ decile, loser, winner, shift, low, high }] nine rows, from the weakest 10% to the strongest 10%',
  read: 'Teleop points only (the game after the first 15 seconds, without the endgame). Put all losing results in order and mark the points that cut them into ten equal parts: those nine marks are the deciles, and 50% is the middle one. Do the same for the winners. The top part joins mark with mark. The lower part shows how many points each mark moved. The thin line shows how sure we are: the computer picked matches again at random 500 times, and 95% of the results fell inside it.',
  adapt: 'Compare any two groups on one number: with and without a climb, week 1 and week 5. Change VALUE and the two groups in prepare().',
}

const DIVISIONS = ['arc', 'cur', 'dal', 'gal', 'hop', 'joh', 'mil', 'new'].map((d) => '2023' + d)
const VALUE = 'teleop'
const DECILES = d3.range(1, 10).map((i) => i / 10), DRAWS = 500

export function prepare({ matches }) {
  const played = [...d3.group(matches.filter((m) => DIVISIONS.includes(m.event) && m.level === 'qm' && m.result !== 'T'), (m) => `${m.event} ${m.match}`).values()]
  const marks = (games, result) => { const v = Float64Array.from(games, (g) => g.find((m) => m.result === result)[VALUE]).sort(); return DECILES.map((p) => d3.quantileSorted(v, p)) }
  const rng = random(23)
  const samples = d3.range(DRAWS).map(() => { const again = played.map(() => played[Math.floor(rng() * played.length)]), w = marks(again, 'W'), l = marks(again, 'L'); return w.map((v, i) => v - l[i]) })
  const w = marks(played, 'W'), l = marks(played, 'L')
  return DECILES.map((decile, i) => {
    const wobble = samples.map((s) => s[i])
    return { decile, loser: l[i], winner: w[i], shift: w[i] - l[i], low: d3.quantile(wobble, 0.025), high: d3.quantile(wobble, 0.975) }
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 500, margin: { top: 22, left: 66, right: 20, bottom: 56 } }), color = cat(['Winners', 'Losers'])
  const topHigh = 104, split = 192
  const x = d3.scaleLinear([d3.min(rows, (d) => d.loser), d3.max(rows, (d) => d.winner)], [0, f.w]).nice()

  // top: the nine marks of both groups on the same points axis
  xAxis(f, x, { at: topHigh + 14, label: 'Teleop points' })
  const rail = { winner: 14, loser: topHigh - 10 }
  for (const [key, name] of [['winner', 'Winners'], ['loser', 'Losers']]) {
    f.g.append('line').attr('x2', f.w).attr('y1', rail[key]).attr('y2', rail[key]).attr('stroke', C.grid)
    f.g.append('text').attr('class', 'strong').attr('x', -f.margin.left + 2).attr('y', rail[key] + 4).text(name)
  }
  const pair = f.g.append('g').selectAll('g').data(rows).join('g')
  pair.append('line').attr('x1', (d) => x(d.winner)).attr('y1', rail.winner).attr('x2', (d) => x(d.loser)).attr('y2', rail.loser).attr('stroke', C.muted).attr('stroke-width', (d) => (d.decile === 0.5 ? 3 : 1.5))
  for (const [key, name] of [['winner', 'Winners'], ['loser', 'Losers']])
    pair.append('circle').attr('cx', (d) => x(d[key])).attr('cy', rail[key]).attr('r', (d) => (d.decile === 0.5 ? 7 : 5)).attr('fill', color(name)).attr('stroke', C.surface).attr('stroke-width', 1.5)

  // below: how far each mark moved
  const g = f.g.append('g').attr('transform', `translate(0,${split})`), low = { ...f, g, h: f.h - split }
  const at = d3.scalePoint(rows.map((d) => d.decile), [0, f.w]).padding(0.5), y = d3.scaleLinear([Math.min(0, d3.min(rows, (d) => d.low)), d3.max(rows, (d) => d.high)], [low.h, 0]).nice()
  yAxis(low, y, { label: 'Points more for winners', ticks: 4 })
  xAxis(low, at, { label: 'Decile, from weak results to strong results', format: (p) => fmt.pct(p) })
  g.append('line').attr('x2', f.w).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', C.ink).attr('stroke-width', 1.5)
  g.append('text').attr('class', 'soft').attr('x', 6).attr('y', y(0) - 7).text('0 = no difference')
  g.append('path').attr('d', d3.line((d) => at(d.decile), (d) => y(d.shift))(rows)).attr('fill', 'none').attr('stroke', C.muted).attr('stroke-width', 2)
  const marks = g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${at(d.decile)},0)`)
  marks.append('line').attr('y1', (d) => y(d.low)).attr('y2', (d) => y(d.high)).attr('stroke', C.ink2).attr('stroke-width', 2)
  marks.append('circle').attr('cy', (d) => y(d.shift)).attr('r', 5).attr('fill', C.s3)
  marks.append('text').attr('class', 'strong halo').attr('text-anchor', 'middle').attr('y', (d) => y(d.high) - 7).text((d) => fmt.signed(d.shift, 0))
  for (const group of [pair, marks]) tip(group, (d) => ({ title: `${fmt.pct(d.decile)} mark`,
    rows: [['Winners', fmt.int(d.winner), color('Winners')], ['Losers', fmt.int(d.loser), color('Losers')], ['Difference', fmt.signed(d.shift, 0)], ['95% range', `${fmt.int(d.low)} to ${fmt.int(d.high)}`]] }))
}

export function takeaway(rows) {
  const weak = rows[0], strong = rows.at(-1), middle = rows[4], all = rows.every((d) => d.low > 0)
  const lead = all ? 'Winners are ahead at every level' : 'Winners are not ahead at every level'
  const why = weak.winner > middle.loser ? ` Even a weak winning result, ${fmt.int(weak.winner)} points, is better than the middle losing result, ${fmt.int(middle.loser)}.` : ''
  return `${lead}: by ${fmt.int(weak.shift)} teleop points among weak results and ${fmt.int(strong.shift)} among strong ones.${why}`
}
