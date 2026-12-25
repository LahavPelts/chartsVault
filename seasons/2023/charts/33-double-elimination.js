import { d3, frame, tip, C } from '../../../lib/vault.js'
import { groupBy, sortBy, matchOrder } from '../../../lib/data.js'

export const meta = {
  id: '2023-33',
  title: 'How does an alliance come back from a loss?',
  question: 'Which way did the finalist take after losing a match and dropping to the lower bracket?',
  form: 'Double-elimination bracket',
  family: 'flow',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Israel district championship 2023, all playoff matches, official scores',
  shape: '[{ id, a, b, winner }] one row per pairing; a and b are { seed, captain, teams, scores }, id 1 to 13 or "final"',
  read: 'Since 2023 an alliance is out after two losses, not one. Everybody starts in the upper bracket. The first loss sends an alliance to the lower bracket, and the winner of the lower bracket meets the winner of the upper one in the final (first to win two matches). In each box: alliance number, captain’s team, score. The coloured path is the finalist that came from below. For the other alliances the drop to the lower bracket is not drawn.',
  adapt: 'The same eight-alliance bracket is used at most events since 2023: change EVENT. Set FOLLOW to an alliance number to colour its path instead.',
}

const EVENT = '2023iscmp', FOLLOW = null   // null follows the alliance that won the lower bracket
// match number: [column, height from 0 (top) to 1 (bottom), where the winner goes, where the loser goes]
const BRACKET = {
  1: [0, 0.05, 7, 5], 2: [0, 0.19, 7, 5], 3: [0, 0.33, 8, 6], 4: [0, 0.47, 8, 6],
  7: [1, 0.12, 11, 9], 8: [1, 0.4, 11, 10], 11: [3, 0.26, 'final', 13],
  5: [1, 0.72, 10], 6: [1, 0.93, 9], 10: [2, 0.72, 12], 9: [2, 0.93, 12], 12: [3, 0.825, 13], 13: [4, 0.825, 'final'], final: [5, 0.54],
}
const COLUMNS = ['Round 1', 'Round 2', 'Round 3', 'Round 4', 'Round 5', 'Final']

export function prepare({ matches, teams }) {
  const picked = teams.filter((t) => t.event === EVENT && t.alliance), number = (name) => +String(name).replace(/\D/g, '')
  const seedOf = new Map(picked.map((t) => [t.team, number(t.alliance)])), captains = new Map(picked.filter((t) => t.captain === 1).map((t) => [number(t.alliance), t.team]))
  const played = sortBy(matches.filter((m) => m.event === EVENT && ['sf', 'f'].includes(m.level)), (m) => matchOrder(m.match))
  return [...groupBy(played, (m) => (m.level === 'f' ? 'final' : m.set))].map(([id, g]) => {
    const side = (color) => {
      const own = g.filter((m) => m.alliance === color), teams = [own[0].team1, own[0].team2, own[0].team3], seed = seedOf.get(teams.find((t) => seedOf.has(t)))
      return { seed, captain: captains.get(seed), teams, scores: own.map((m) => m.score), wins: own.filter((m) => m.result === 'W').length }
    }
    const a = side('red'), b = side('blue')
    return { id, a, b, winner: a.wins > b.wins ? a.seed : b.seed }
  })
}

const followed = (rows) => FOLLOW ?? rows.find((d) => d.id === 13).winner

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 560, f = frame(el, { height: 456, margin: { top: 34, right: 2, bottom: 12, left: 2 } })
  const gap = wide ? 24 : 9, last = wide ? 44 : 12, bw = (f.w - 5 * gap - last) / 6, rh = 20, tag = wide ? 18 : 14, hero = followed(rows), at = new Map(rows.map((d) => [d.id, d]))
  const width = (d) => bw + (d.id === 'final' ? last : 0), left = (d) => BRACKET[d.id][0] * (bw + gap), top = (d) => BRACKET[d.id][1] * f.h - rh
  const sides = rows.flatMap((d) => [d.a, d.b].map((s, i) => ({ ...s, i, d, won: s.seed === d.winner, hero: s.seed === hero })))

  const head = f.g.append('g').selectAll('text').data(COLUMNS).join('text').attr('class', 'soft').attr('x', (c, i) => i * (bw + gap)).attr('y', -18)
  head.text((c) => (wide ? c : c.replace('Round ', 'R')))
  const zone = f.g.append('g').selectAll('g').data([['Upper bracket: no loss yet', 0], [wide ? 'Lower bracket: one more loss and you are out' : 'Lower bracket: one loss left', 0.6]]).join('g')
  zone.append('text').attr('class', 'strong').attr('x', 2 * (bw + gap)).attr('y', (d) => d[1] * f.h + 4).text((d) => d[0])
  f.g.append('line').attr('x2', 5 * (bw + gap) - gap).attr('y1', 0.565 * f.h).attr('y2', 0.565 * f.h).attr('stroke', C.grid)

  const links = sides.flatMap((s) => {
    const next = at.get(BRACKET[s.d.id][s.won ? 2 : 3])
    if (!next || (!s.won && !s.hero)) return []   // drops to the lower bracket are only drawn for the coloured alliance
    const x0 = left(s.d) + width(s.d), turn = x0 + gap * (s.won ? 0.55 : 0.25)
    return [{ hero: s.hero, d: `M${x0},${top(s.d) + (s.i + 0.5) * rh}H${turn}V${top(next) + ((next.a.seed === s.seed ? 0 : 1) + 0.5) * rh}H${left(next)}` }]
  })
  f.g.append('g').attr('fill', 'none').selectAll('path').data(d3.sort(links, (l) => l.hero)).join('path').attr('d', (l) => l.d)
    .attr('stroke', (l) => (l.hero ? C.s1 : C.axis)).attr('stroke-width', (l) => (l.hero ? 3 : 1.2))

  const row = f.g.append('g').selectAll('g').data(sides).join('g').attr('transform', (s) => `translate(${left(s.d)},${top(s.d) + s.i * rh})`)
  row.append('rect').attr('width', (s) => width(s.d)).attr('height', rh).attr('fill', (s) => (s.won ? C.surface : C.faint))
  row.append('rect').attr('width', tag).attr('height', rh).attr('fill', (s) => (s.hero ? C.s1 : s.won ? C.muted : C.faint))
  row.append('text').attr('x', tag / 2).attr('y', 14).attr('text-anchor', 'middle').style('fill', (s) => (s.hero ? 'var(--on-light)' : null)).text((s) => s.seed)
  if (wide) row.append('text').attr('class', (s) => (s.won ? 'strong' : 'soft')).attr('x', tag + 5).attr('y', 14).text((s) => s.captain)
  row.append('text').attr('class', (s) => (s.won ? 'strong' : 'soft')).attr('x', (s) => width(s.d) - 4).attr('y', 14).attr('text-anchor', 'end')
    .text((s) => (wide || s.d.id !== 'final' ? s.scores.join(', ') : `${s.wins} won`))
  f.g.append('g').style('pointer-events', 'none').attr('fill', 'none').selectAll('path').data(rows).join('path')
    .attr('d', (d) => `M${left(d)},${top(d)}h${width(d)}v${2 * rh}h${-width(d)}z`)
    .attr('stroke', (d) => (d.a.seed === hero || d.b.seed === hero ? C.s1 : C.axis)).attr('stroke-width', (d) => (d.a.seed === hero || d.b.seed === hero ? 1.8 : 1))
  tip(row, (s) => ({
    title: `Alliance ${s.seed}: ${s.teams.join(', ')}`,
    rows: [[s.d.id === 'final' ? 'Final scores' : `Score in match ${s.d.id}`, s.scores.join(', ')], ['Result', s.won ? 'won' : 'lost']],
  }))
}

export function takeaway(rows) {
  const hero = followed(rows), path = rows.filter((d) => d.a.seed === hero || d.b.seed === hero).map((d) => {
    const [own, other] = d.a.seed === hero ? [d.a, d.b] : [d.b, d.a]
    return { id: d.id, won: d.winner === hero, own, other }
  })
  const lost = path.find((d) => !d.won), lower = path.filter((d) => d.won && d.id !== 'final' && BRACKET[d.id][3] === undefined).length, final = path.find((d) => d.id === 'final')
  const by = (d) => d.other.scores.map((v, i) => v - d.own.scores[i])
  if (!lost || !lower) return `Alliance ${hero} never had to win in the lower bracket.`
  const end = !final ? 'and then went out' : final.won ? 'and then won the final' : `and then lost the final by ${new Intl.ListFormat('en').format(by(final).map(String))} points`
  return `Alliance ${hero}, led by ${lost.own.captain}, lost in ${COLUMNS[BRACKET[lost.id][0]].toLowerCase()} by ${by(lost)[0]} ${by(lost)[0] === 1 ? 'point' : 'points'}. It then won ${lower} ${lower === 1 ? 'match' : 'matches'} in the lower bracket, where one more loss would have ended its day, ${end}.`
}
