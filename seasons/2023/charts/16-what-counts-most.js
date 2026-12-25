import { d3, frame, xAxis, yAxis, legend, roomFor, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { multiFit, solve, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2023-16',
  title: 'What is one more piece really worth?',
  question: 'How many points does an alliance pull ahead with one more piece on each row, and is that more than the rulebook pays?',
  form: 'Coefficient plot',
  family: 'relationship',
  data: 'matches.csv',
  scope: 'The 8 Championship divisions 2023, all qualification matches, official scores without fouls',
  shape: '[{ factor, rulebook, worth, low, high, matches }] one row per factor',
  read: 'The dot shows how many points an alliance pulls ahead when it has one more of this than the other alliance and everything else in the list is equal. The line through it is the 95% range: the true value is very likely inside. The ring is what the rulebook pays. A dot to the right of its ring means a hidden bonus. Foul points are left out.',
  adapt: 'List your own factors in FACTORS as [name, rulebook points, count]. Use 3 to 8 factors that do not simply repeat each other, and at least 80 matches.',
}

const inEvent = (r) => r.week === 8 && r.level === 'qm'
// auto_charge_points = 3 per robot that left the community + 8 (docked) or 12 (level); only one split fits each value
const charge = (r) => [12, 8, 0].find((c) => r.auto_charge_points >= c && (r.auto_charge_points - c) % 3 === 0 && r.auto_charge_points - c <= 9)
const FACTORS = [
  ['Level charge station in auto', 12, (r) => charge(r) / 12],   // a tilted one pays 8, so it counts as two thirds
  ['10 more endgame points', 10, (r) => r.endgame / 10],
  ['Robot leaving the community', 3, (r) => (r.auto_charge_points - charge(r)) / 3],
  ['Piece on the top row', 5, (r) => r.top_pieces],
  ['Piece on the middle row', 3, (r) => r.middle_pieces],
  ['Piece on the bottom row', 2, (r) => r.bottom_pieces],
  ['Placing a piece already in auto', 1, (r) => r.auto_pieces],
]

export function prepare({ matches }) {
  const games = [...groupBy(matches.filter((r) => inEvent(r) && r.score > 0), (r) => r.event + r.match).values()].filter((g) => g.length === 2)
  const X = games.map(([a, b]) => FACTORS.map(([, , count]) => count(a) - count(b))), y = games.map(([a, b]) => a.score - a.foul - (b.score - b.foul))
  const fit = multiFit(X, y), Z = X.map((r) => [1, ...r]), k = Z[0].length
  const noise = sum(y.map((v, i) => (v - fit.predict(X[i])) ** 2)) / (y.length - k)
  const square = d3.range(k).map((a) => d3.range(k).map((b) => sum(Z.map((r) => r[a] * r[b]))))
  return FACTORS.map(([factor, rulebook], i) => {
    const error = 1.96 * Math.sqrt(noise * solve(square, d3.range(k).map((j) => +(j === i + 1)))[i + 1]), worth = fit.coef[i + 1]
    return { factor, rulebook, worth, low: worth - error, high: worth + error, matches: games.length }
  }).sort((a, b) => b.worth - a.worth)
}

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 500, names = (d) => d.factor
  const f = frame(el, { height: small ? 440 : 380, margin: { top: 8, left: small ? 12 : roomFor(rows.map(names)) + 6, right: 44 } })
  const x = d3.scaleLinear([Math.min(0, d3.min(rows, (d) => d.low)), d3.max(rows, (d) => Math.max(d.high, d.rulebook)) + 0.5], [0, f.w])
  const y = d3.scaleBand(rows.map(names), [0, f.h]), mid = (d) => y(d.factor) + y.bandwidth() * (small ? 0.68 : 0.5)

  legend(f, [{ label: 'Measured, with 95% range', color: C.s1, shape: 'dot' }, { label: 'Rulebook', color: C.ink2, shape: 'ring' }])
  xAxis(f, x, { label: 'Points an alliance pulls ahead, without fouls', grid: true })
  if (small) f.g.append('g').selectAll('text').data(rows).join('text').attr('y', (d) => mid(d) - 16).text(names)
  else yAxis(f, y)

  const row = f.g.append('g').selectAll('g').data(rows).join('g')
  row.append('rect').attr('y', (d) => y(d.factor)).attr('width', f.w).attr('height', y.bandwidth()).attr('fill', 'transparent')
  row.append('line').attr('x1', (d) => x(d.rulebook)).attr('x2', (d) => x(d.worth)).attr('y1', mid).attr('y2', mid).attr('stroke', C.axis)
  row.append('line').attr('x1', (d) => x(d.low)).attr('x2', (d) => x(d.high)).attr('y1', mid).attr('y2', mid).attr('stroke', C.s1).attr('stroke-width', 5)
    .attr('stroke-linecap', 'round').attr('opacity', 0.4)
  row.append('circle').attr('cx', (d) => x(d.rulebook)).attr('cy', mid).attr('r', 8).attr('fill', C.surface).attr('stroke', C.ink2).attr('stroke-width', 2)
  row.append('circle').attr('cx', (d) => x(d.worth)).attr('cy', mid).attr('r', 5).attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 1)
  row.append('text').attr('class', 'strong').attr('x', f.w + 8).attr('y', (d) => mid(d) + 4).text((d) => fmt.one(d.worth))
  tip(row, (d) => ({
    title: d.factor,
    rows: [['Measured', fmt.one(d.worth), C.s1], ['95% range', `${fmt.one(d.low)} to ${fmt.one(d.high)}`], ['Rulebook', d.rulebook, C.ink2], ['Matches', fmt.int(d.matches)]],
  }))
}

export function takeaway(rows) {
  const pieces = rows.filter((d) => /row/.test(d.factor)), best = pieces[0], extra = d3.mean(pieces, (d) => d.worth - d.rulebook)
  return `One more ${best.factor.replace('Piece', 'piece')} comes with ${fmt.one(best.worth)} points, not the ${best.rulebook} in the rulebook. On every row a piece is worth about ${fmt.one(extra)} points extra, because three neighbours make a link.`
}
