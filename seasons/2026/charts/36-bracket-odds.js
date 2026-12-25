import { d3, frame, rampLegend, legend, seq, inkOn, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { logisticFit, random } from '../../../lib/stats.js'

export const meta = {
  id: '2026-36',
  title: 'How far can each alliance go?',
  question: 'Before the playoffs start, how likely is each alliance to survive each round?',
  form: 'Bracket odds grid',
  family: 'prediction',
  data: ['teams.csv', 'epa_history.csv', 'matches.csv'],
  scope: 'Hopper division 2026, 8 playoff alliances, 10,000 simulated brackets',
  shape: '[{ seed, captain, strength, chance: [top 6, top 4, top 3, final, title], reached }] one row per alliance; reached is the last column it really got to',
  read: 'All numbers are simulated. The strength of an alliance is the sum of its first three robots’ EPA after the last qualification match; EPA is the number of points a robot usually adds to its alliance’s score. How much a strength gap helps was learned from this division’s qualification matches. The computer then played the double-elimination bracket (out after two losses) 10,000 times. Each cell is the share of brackets in which the alliance got at least that far. The ring shows where it really ended; no ring means it went out before the top 6.',
  adapt: 'Change EVENT to any event since 2023 with eight alliances and an alliance number in teams.csv.',
}

const EVENT = '2026hop', RUNS = 10000, ROUNDS = ['Top 6', 'Top 4', 'Top 3', 'Final', 'Title']
// one line per match: number, the two sides (seed, W or L of an earlier match), and the place of the loser when it is out
const BRACKET = [
  [1, 1, 8], [2, 4, 5], [3, 2, 7], [4, 3, 6], [5, 'L1', 'L2', 7], [6, 'L3', 'L4', 7], [7, 'W1', 'W2'], [8, 'W3', 'W4'],
  [9, 'L7', 'W6', 5], [10, 'L8', 'W5', 5], [11, 'W7', 'W8'], [12, 'W10', 'W9', 4], [13, 'L11', 'W12', 3],
]
const column = (place) => [6, 4, 3, 2, 1].filter((p) => place <= p).length   // how many columns of the grid a final place reaches

export function prepare({ teams, epa_history, matches }) {
  const here = matches.filter((m) => m.event === EVENT), quals = [...groupBy(here.filter((m) => m.level === 'qm' && m.result !== 'T'), 'match').values()].flatMap(([a, b]) => [[a, b], [b, a]])
  const model = logisticFit(quals.map(([a, b]) => [(a.pred_score - b.pred_score) / 100]), quals.map(([a]) => +(a.result === 'W')))
  const last = new Map(sortBy(epa_history.filter((r) => r.event === EVENT && r.match.startsWith('qm')), 'seq').map((r) => [r.team, r.epa]))
  const picked = teams.filter((t) => t.event === EVENT && t.alliance), seedOf = new Map(picked.map((t) => [t.team, t.alliance]))
  const rows = d3.range(1, 9).map((seed) => { const own = picked.filter((t) => t.alliance === seed && t.pick <= 2); return { seed, captain: own.find((t) => t.captain === 1).team, strength: d3.sum(own, (t) => last.get(t.team)), chance: ROUNDS.map(() => 0) } })
  const beats = rows.map((a) => rows.map((b) => model.predict([(a.strength - b.strength) / 100])))

  const real = here.filter((m) => m.level !== 'qm' && m.result === 'W').map((m) => ({ ...m, seed: seedOf.get(m.team1) })), won = (set) => real.find((m) => m.level === 'sf' && m.set === set).seed
  const reached = play((id) => won(id), () => d3.mode(real.filter((m) => m.level === 'f'), (m) => m.seed))
  const roll = random(EVENT.length), win = (a, b) => (roll() < beats[a - 1][b - 1] ? a : b)
  for (let i = 0; i < RUNS; i++) {
    const place = play((id, a, b) => win(a, b), (a, b) => { let k = 0, wins = 0; while (wins < 2 && k - wins < 2) { wins += win(a, b) === a; k++ } return wins === 2 ? a : b })
    for (const d of rows) for (let c = 0; c < column(place.get(d.seed)); c++) d.chance[c] += 1 / RUNS
  }
  return rows.map((d) => ({ ...d, reached: column(reached.get(d.seed)) }))
}
/** Plays one bracket and returns seed -> final place. winner(id, a, b) decides a match, champion(a, b) the final. */
function play(winner, champion) {
  const out = {}, place = new Map(), who = (s) => (typeof s === 'number' ? s : out[s])
  for (const [id, p, q, lost] of BRACKET) {
    const a = who(p), b = who(q), w = winner(id, a, b), l = w === a ? b : a
    out['W' + id] = w; out['L' + id] = l
    if (lost) place.set(l, lost)
  }
  const top = champion(out.W11, out.W13)
  return place.set(top, 1).set(top === out.W11 ? out.W13 : out.W11, 2)
}

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 520, rh = 42, f = frame(el, { height: rows.length * rh + 40, margin: { top: 34, right: 4, bottom: 6, left: small ? 62 : 170 } })
  const x = d3.scaleBand(ROUNDS, [0, f.w]).paddingInner(0.03), y = d3.scaleBand(rows.map((d) => d.seed), [0, f.h]).paddingInner(0.08), color = seq([0, 1])
  rampLegend(f, color, { label: 'Simulated chance', format: fmt.pct })
  legend(f, [{ label: 'how far it really got', color: C.ink, shape: 'ring' }])

  f.g.append('g').attr('text-anchor', 'middle').selectAll('text').data(ROUNDS).join('text').attr('class', 'strong').attr('x', (d) => x(d) + x.bandwidth() / 2).attr('y', -10).style('font-size', '12px').text((d) => d)
  const name = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${-f.margin.left},${y(d.seed) + y.bandwidth() / 2})`)
  name.append('text').attr('class', 'strong').attr('x', 2).attr('y', small ? -2 : 5).style('font-size', '14px').text((d) => (small ? d.seed : `Alliance ${d.seed}`))
  name.append('text').attr('class', 'soft').attr('x', small ? 2 : 84).attr('y', small ? 12 : 5).text((d) => (small ? d.captain : `captain ${d.captain}`))
  const cells = rows.flatMap((d) => ROUNDS.map((round, i) => ({ ...d, round, value: d.chance[i], real: d.reached === i + 1 })))
  const marks = f.g.append('g').selectAll('rect').data(cells).join('rect').attr('x', (d) => x(d.round)).attr('y', (d) => y(d.seed)).attr('width', x.bandwidth()).attr('height', y.bandwidth()).attr('rx', 2).attr('fill', (d) => color(d.value))
  f.g.append('g').attr('text-anchor', 'middle').style('pointer-events', 'none').selectAll('text').data(cells).join('text').attr('x', (d) => x(d.round) + x.bandwidth() / 2).attr('y', (d) => y(d.seed) + y.bandwidth() / 2 + 5)
    .attr('class', (d) => (d.real ? 'strong' : null)).style('font-size', small ? '12px' : '14px').style('fill', (d) => inkOn(color(d.value))).text((d) => (d.value < 0.005 ? '<1%' : fmt.pct(d.value)))
  f.g.append('g').attr('fill', 'none').style('pointer-events', 'none').selectAll('rect').data(cells.filter((d) => d.real)).join('rect')
    .attr('x', (d) => x(d.round) + 1.5).attr('y', (d) => y(d.seed) + 1.5).attr('width', x.bandwidth() - 3).attr('height', y.bandwidth() - 3).attr('rx', 3).attr('stroke', C.ink).attr('stroke-width', 3)
  tip(marks, (d) => ({ title: `Alliance ${d.seed}: ${d.round.toLowerCase()}`, rows: [['Simulated chance', fmt.pct1(d.value)], ['Strength, 3 robots', `${fmt.int(d.strength)} points`], ['Really got to', d.reached ? ROUNDS[d.reached - 1].toLowerCase() : 'before the top 6']] }))
}

export function takeaway(rows) {
  const last = ROUNDS.length - 1, favourite = d3.greatest(rows, (d) => d.chance[last]), champion = rows.find((d) => d.reached === ROUNDS.length)
  const end = champion === favourite ? 'and it did win' : `but alliance ${champion.seed} took the title, a result the simulation gave ${fmt.pct(champion.chance[last])}`
  return `Alliance ${favourite.seed} was the favourite with a ${fmt.pct(favourite.chance[last])} chance of the title, ${end}. One bad match is not the end here: it reached the top 4 in ${fmt.pct(favourite.chance[1])} of simulated brackets.`
}
