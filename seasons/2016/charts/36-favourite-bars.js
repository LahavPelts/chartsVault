import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { sortBy, matchOrder } from '../../../lib/data.js'

export const meta = {
  id: '2016-36',
  title: 'Did the favourites win on Einstein?',
  question: 'What chance did each alliance have before the match, and who really won?',
  form: 'Win-probability bar',
  family: 'prediction',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Einstein field 2016, the final playoff between the eight division winners',
  shape: '[{ match, round, red, blue, chance, winner, redScore, blueScore }] one row per match, in order',
  read: 'Each bar is one match and always adds up to 100%. The red part is the chance of the red alliance before the match, the blue part the chance of the blue one, as predicted from the teams’ earlier results. The part that crosses the middle line belongs to the favourite. Strong colour and a tick mark the alliance that really won, so a short strong part is a surprise. Names are the divisions the alliances came from. The last match ended level at 225 points, and a tie-break rule gave Carver the title.',
  adapt: 'Any prediction works: your own, or win_prob from the official file. Change EVENT. At a normal event the labels are captains instead of divisions, see nameOf in prepare().',
}

const EVENT = '2016cmp'
const ROUNDS = { qf: 'Quarterfinal', sf: 'Semifinal', f: 'Final' }

export function prepare({ matches, teams }) {
  const alliance = new Map(teams.filter((t) => t.event === EVENT).map((t) => [t.team, t.alliance]))
  const nameOf = (m) => alliance.get(m.team1)
  const blue = new Map(matches.filter((m) => m.event === EVENT && m.alliance === 'blue').map((m) => [m.match, m]))
  return sortBy(matches.filter((m) => m.event === EVENT && ROUNDS[m.level] && m.alliance === 'red'), (m) => matchOrder(m.match)).map((m) => {
    const b = blue.get(m.match)
    return { match: m.match, round: ROUNDS[m.level] + (m.level === 'f' ? '' : ` ${m.set}`), number: m.num, red: nameOf(m), blue: nameOf(b), chance: m.win_prob, winner: { W: 'red', L: 'blue', T: 'tie' }[m.result], redScore: m.score, blueScore: b.score }
  })
}

const percent = (d) => { const red = Math.round(100 * d.chance); return { red: `${red}%`, blue: `${100 - red}%` } }   // the two always add up to 100
const upset = (d) => d.winner !== 'tie' && (d.chance > 0.5) !== (d.winner === 'red')

export function draw(el, rows) {
  const small = el.clientWidth < 520, rh = 22, gap = small ? 20 : 12
  let at = 0
  const placed = rows.map((d, i) => { if (i && d.round !== rows[i - 1].round) at += gap; const y = at; at += rh; return { ...d, y, first: !i || d.round !== rows[i - 1].round } })
  const f = frame(el, { height: at + (small ? 38 : 26), margin: { top: small ? 34 : 22, right: small ? 70 : 82, bottom: 2, left: small ? 70 : 176 } })
  const x = d3.scaleLinear([0, 1], [0, f.w]), bh = rh - 5, won = (d) => (d.winner === 'red' ? 11 : f.w - 11)
  const fill = { red: (d) => (d.winner === 'red' ? C.red : C.redSoft), blue: (d) => (d.winner === 'blue' ? C.blue : C.blueSoft) }

  legend(f, [{ label: 'Red won', color: C.red }, { label: 'Blue won', color: C.blue }, { label: 'Red did not win', color: C.redSoft }, { label: 'Blue did not win', color: C.blueSoft }])
  f.g.append('g').selectAll('text').data(placed.filter((d) => d.first)).join('text').attr('class', 'soft').attr('x', 2 - f.margin.left).attr('y', (d) => d.y + (small ? -6 : 13)).text((d) => d.round)

  const g = f.g.append('g').selectAll('g').data(placed).join('g').attr('transform', (d) => `translate(0,${d.y})`)
  g.append('rect').attr('width', (d) => x(d.chance) - 1).attr('height', bh).attr('fill', fill.red)
  g.append('rect').attr('x', (d) => x(d.chance) + 1).attr('width', (d) => f.w - x(d.chance) - 1).attr('height', bh).attr('fill', fill.blue)
  const share = (red) => g.append('text').attr('text-anchor', red ? 'start' : 'end').attr('x', red ? 25 : f.w - 25).attr('y', bh / 2 + 4).style('fill', (d) => (d.winner === (red ? 'red' : 'blue') ? 'var(--on-dark)' : C.ink))
    .text((d) => (x(red ? d.chance : 1 - d.chance) > 50 ? percent(d)[red ? 'red' : 'blue'] : ''))
  share(true); share(false)
  f.g.append('line').attr('class', 'ref').attr('x1', x(0.5)).attr('x2', x(0.5)).attr('y1', -4).attr('y2', f.h).style('stroke', C.ink)
  f.g.append('text').attr('class', 'soft').attr('x', x(0.5)).attr('y', -9).attr('text-anchor', 'middle').text('50%')

  const name = (side) => g.append('text').attr('class', (d) => (d.winner === side ? 'strong' : 'soft')).attr('text-anchor', side === 'red' ? 'end' : 'start').attr('x', side === 'red' ? -8 : f.w + 8).attr('y', bh / 2 + 4).text((d) => d[side])
  name('red'); name('blue')
  const mark = g.filter((d) => d.winner !== 'tie').append('g').attr('transform', (d) => `translate(${won(d)},${bh / 2})`)
  mark.append('circle').attr('r', 7).attr('fill', C.surface)
  mark.append('path').attr('d', 'M-3.2,0.2L-0.8,2.7L3.4,-2.4').attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 2)
  const tie = g.filter((d) => d.winner === 'tie').selectAll('.tie').data([11, f.w - 11]).join('g').attr('transform', (px) => `translate(${px},${bh / 2})`)
  tie.append('circle').attr('r', 7).attr('fill', C.surface)
  tie.append('path').attr('d', 'M-3,-1.8h6M-3,1.8h6').attr('stroke', C.ink).attr('stroke-width', 1.5)
  tip(g, (d) => ({ title: `${d.round}, match ${d.number}`, rows: [[d.red, `${percent(d).red}, scored ${d.redScore}`, C.red], [d.blue, `${percent(d).blue}, scored ${d.blueScore}`, C.blue], ['Result', d.winner === 'tie' ? 'Tie' : upset(d) ? 'The favourite lost' : 'The favourite won']] }))
}

export function takeaway(rows) {
  const decided = rows.filter((d) => d.winner !== 'tie'), lost = decided.filter(upset), odds = (d) => (d.winner === 'red' ? d.chance : 1 - d.chance), shock = d3.least(lost, odds)
  const expected = d3.mean(decided, (d) => Math.max(d.chance, 1 - d.chance))
  return `Favourites won ${decided.length - lost.length} of ${decided.length} decided matches (${fmt.pct(1 - lost.length / decided.length)}); the predictions expected ${fmt.pct(expected)}.${shock ? ` The biggest surprise was ${shock[shock.winner]} winning ${shock[shock.winner + 'Score']} to ${shock[(shock.winner === 'red' ? 'blue' : 'red') + 'Score']} with a ${fmt.pct(odds(shock))} chance.` : ''}`
}
