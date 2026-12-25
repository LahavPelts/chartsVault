import { d3, frame, yAxis, refLine, legend, tip, C, fmt } from '../../../lib/vault.js'
import { sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2025-23',
  title: 'How dangerous was the way to the title?',
  question: 'Before each match of the winning captain, how likely was a win, and what happened then?',
  form: 'Win-probability path',
  family: 'time',
  data: 'matches.csv',
  scope: 'Team 1690 at the Israel district championship 2025, all 16 matches',
  shape: '[{ match, chance, result, score, opp, playoff }] one row per match, in the order played',
  read: 'Each dot is one match. Its height is the chance to win, predicted before the match from the ratings of all six robots. Full dots were won, rings were lost. A ring high up is a surprise, a ring low down was expected.',
  adapt: 'Set EVENT and TEAM to follow any robot. With your own prediction model, put its number in chance.',
}

const EVENT = '2025iscmp', TEAM = 1690
const nameOf = (m) => (m.level === 'qm' ? `Match ${m.num}` : m.level === 'f' ? `Final ${m.num}` : `Playoff match ${m.set}`)

export function prepare({ matches }) {
  const own = matches.filter((m) => m.event === EVENT && [m.team1, m.team2, m.team3].includes(TEAM))
  return sortBy(own, 'time').map((m) => ({
    match: nameOf(m), short: m.level === 'qm' ? String(m.num) : m.level === 'f' ? `F${m.num}` : `P${m.set}`,
    chance: m.win_prob, result: m.result, score: m.score, opp: m.opp_score, playoff: m.level !== 'qm',
  }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 400, margin: { top: 28, left: 46, right: 16, bottom: 44 } }), narrow = f.w < 500
  const x = d3.scalePoint(d3.range(rows.length), [0, f.w]).padding(0.5), y = d3.scaleLinear([0, 1], [f.h, 0]), px = (d, i) => x(i), py = (d) => y(d.chance),
    won = (d) => d.result === 'W'
  legend(f, [{ label: 'Won', color: C.s1, shape: 'dot' }, { label: 'Lost or tied', color: C.s2, shape: 'ring' }])

  const cut = rows.findIndex((d) => d.playoff), start = x(cut) - x.step() / 2
  f.g.append('rect').attr('x', start).attr('width', f.w - start).attr('height', f.h).attr('fill', C.faint)
  f.g.append('text').attr('class', 'strong').attr('x', 2).attr('y', -10).text(narrow ? 'Qualification' : 'Qualification matches')
  f.g.append('text').attr('class', 'strong').attr('x', start + 2).attr('y', -10).text('Playoffs')
  yAxis(f, y, { format: fmt.pct, values: [0, 0.25, 0.5, 0.75, 1] })
  refLine(f, { y: 0.5, scale: y, label: 'coin flip', anchor: 'start', dy: 14 })
  f.g.append('g').selectAll('text').data(rows).join('text').attr('x', px).attr('y', f.h + 18).attr('text-anchor', 'middle').attr('class', 'soft')
    .style('font-size', narrow ? '10px' : '11px').text((d) => d.short)
  f.g.append('text').attr('class', 'axis-label').attr('x', f.w).attr('y', f.h + 36).attr('text-anchor', 'end').text('Match number (P = playoff, F = final)')

  f.g.append('path').attr('d', d3.line(px, py)(rows)).attr('fill', 'none').attr('stroke', C.ink2).attr('stroke-width', 2).attr('stroke-linejoin', 'round')
  const dots = f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', px).attr('cy', py).attr('r', narrow ? 5 : 7)
    .attr('fill', (d) => (won(d) ? C.s1 : C.surface)).attr('stroke', (d) => (won(d) ? C.surface : C.s2)).attr('stroke-width', (d) => (won(d) ? 2 : 3))
  tip(dots, (d) => ({ title: d.match, rows: [['Chance to win', fmt.pct(d.chance)], ['Result', `${{ W: 'won', L: 'lost', T: 'tie' }[d.result]} ${d.score} to ${d.opp}`]] }))

  const low = d3.leastIndex(rows, (a, b) => a.chance - b.chance), d = rows[low], flip = x(low) > f.w * 0.6
  const note = f.g.append('text').attr('x', x(low) + (flip ? -14 : 14)).attr('y', y(d.chance) - 1).attr('text-anchor', flip ? 'end' : 'start')
  note.append('tspan').attr('class', 'strong').style('font-weight', 650)
    .text(narrow ? `${fmt.pct(d.chance)} chance` : `Most dangerous: ${d.match.toLowerCase()}, ${fmt.pct(d.chance)} chance`)
  note.append('tspan').attr('x', x(low) + (flip ? -14 : 14)).attr('dy', 15).text(`${{ W: 'won', L: 'lost', T: 'tied' }[d.result]} ${d.score} to ${d.opp}`)
}

export function takeaway(rows) {
  const won = rows.filter((d) => d.result === 'W').length, expected = d3.sum(rows, (d) => d.chance), low = d3.least(rows, (d) => d.chance),
    below = rows.filter((d) => d.chance < 0.5).length, upset = rows.filter((d) => d.result === 'L' && d.chance > 0.5).length
  return `${TEAM} won ${won} of ${rows.length} matches; the predictions added up to ${fmt.one(expected)} wins. The chance was below half ${below === 1 ? 'only once' : `${below} times`}, and lowest in ${low.match.toLowerCase()}: ${fmt.pct(low.chance)}. ${upset} ${upset === 1 ? 'loss was' : 'losses were'} a surprise.`
}
