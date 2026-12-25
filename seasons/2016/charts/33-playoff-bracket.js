import { d3, frame, tip, C } from '../../../lib/vault.js'
import { groupBy, sortBy, matchOrder } from '../../../lib/data.js'

export const meta = {
  id: '2016-33',
  title: 'How did the seventh seed win the division?',
  question: 'Which alliances met in each playoff round, and who went through?',
  form: 'Playoff bracket',
  family: 'flow',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Newton division 2016, all playoff matches',
  shape: '[{ round, set, a, b, winner }] one row per pairing; a and b are { seed, captain, teams, scores, wins }',
  read: 'Read from left to right. Each box is a pairing of two alliances, and the first to win two matches goes on. The small number is the seed, the place of the alliance in the ranking; the large number is the captain’s team. On the right are the official scores of every match, or the number of matches won on a small screen. A score of 0 means the alliance was disqualified in that match.',
  adapt: 'Any event with eight alliances and best-of-three rounds works: change EVENT. For a double-elimination season add a lower row of boxes and new links in NEXT.',
}

const EVENT = '2016new'
const ROUNDS = { qf: 'Quarterfinals', sf: 'Semifinals', f: 'Final' }
const NEXT = { qf: 'sf', sf: 'f' }   // the winners of sets 1 and 2 meet in set 1 of the next round

export function prepare({ matches, teams }) {
  const at = teams.filter((t) => t.event === EVENT && t.alliance), seedOf = new Map(at.map((t) => [t.team, t.alliance]))
  const captains = new Map(at.filter((t) => t.captain === 1).map((t) => [t.alliance, t.team]))
  const played = sortBy(matches.filter((m) => m.event === EVENT && ROUNDS[m.level]), (m) => matchOrder(m.match))
  return [...groupBy(played, (m) => m.level + m.set).values()].map((g) => {
    const side = (color) => {
      const own = g.filter((m) => m.alliance === color), teams = [...new Set(own.flatMap((m) => [m.team1, m.team2, m.team3]))], seed = seedOf.get(teams.find((t) => seedOf.has(t)))
      return { seed, captain: captains.get(seed), teams, scores: own.map((m) => m.score), wins: own.filter((m) => m.result === 'W').length }
    }
    const a = side('red'), b = side('blue')
    return { round: g[0].level, set: g[0].set, a, b, winner: a.wins > b.wins ? a.seed : b.seed }
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 30, right: 2, bottom: 6, left: 2 } })
  const small = f.w < 560, levels = Object.keys(ROUNDS), gap = small ? 18 : 40, bw = (f.w - 2 * gap) / 3, rh = small ? 26 : 30, final = rows.find((d) => d.round === 'f'), champion = final.winner
  const left = (d) => levels.indexOf(d.round) * (bw + gap), count = (d) => ({ qf: 4, sf: 2, f: 1 }[d.round]), top = (d) => (f.h / count(d)) * (d.set - 0.5) - rh
  const sides = rows.flatMap((d) => [d.a, d.b].map((s, i) => ({ ...s, i, d, won: s.seed === d.winner, best: s.seed === champion })))

  f.g.append('g').selectAll('text').data(levels).join('text').attr('class', 'soft').attr('x', (r, i) => i * (bw + gap)).attr('y', -14).style('font-size', '12px').text((r) => ROUNDS[r])

  const links = sides.filter((s) => s.won && NEXT[s.d.round]).map((s) => {
    const to = rows.find((q) => q.round === NEXT[s.d.round] && q.set === Math.ceil(s.d.set / 2)), row = to.a.seed === s.seed ? 0 : 1
    return { best: s.best, x0: left(s.d) + bw, y0: top(s.d) + (s.i + 0.5) * rh, x1: left(to), y1: top(to) + (row + 0.5) * rh }
  })
  f.g.append('g').attr('fill', 'none').selectAll('path').data(d3.sort(links, (l) => l.best)).join('path')
    .attr('d', (l) => `M${l.x0},${l.y0}H${(l.x0 + l.x1) / 2}V${l.y1}H${l.x1}`).attr('stroke', (l) => (l.best ? C.s1 : C.axis)).attr('stroke-width', (l) => (l.best ? 3 : 1.5))

  const box = f.g.append('g').selectAll('g').data(sides).join('g').attr('transform', (s) => `translate(${left(s.d)},${top(s.d) + s.i * rh})`)
  box.append('rect').attr('width', bw).attr('height', rh).attr('fill', (s) => (s.won ? C.surface : C.faint))
  box.append('rect').attr('width', small ? 18 : 24).attr('height', rh).attr('fill', (s) => (s.won && s.best ? C.s1 : s.won ? C.muted : C.faint))
  box.append('text').attr('x', small ? 9 : 12).attr('y', rh / 2 + 4).attr('text-anchor', 'middle').style('fill', (s) => (s.won && s.best ? 'var(--on-light)' : s.won ? C.ink : C.ink2)).text((s) => s.seed)
  box.append('text').attr('class', (s) => (s.won ? 'strong' : 'soft')).attr('x', small ? 23 : 33).attr('y', rh / 2 + 5).style('font-size', small ? '12px' : '14px').text((s) => s.captain)
  if (small) box.append('text').attr('class', (s) => (s.won ? 'strong' : 'soft')).attr('x', bw - 8).attr('y', rh / 2 + 4).attr('text-anchor', 'end').text((s) => s.wins)
  else box.selectAll('.score').data((s) => { const other = s.i ? s.d.a : s.d.b; return s.scores.map((v, i) => ({ v, won: v > other.scores[i], x: bw - 9 - (s.scores.length - 1 - i) * 31 })) }).join('text')
    .attr('class', (q) => (q.won ? 'strong' : 'soft')).attr('x', (q) => q.x).attr('y', rh / 2 + 4).attr('text-anchor', 'end').text((q) => q.v)
  f.g.append('g').style('pointer-events', 'none').selectAll('path').data(rows).join('path').attr('fill', 'none').attr('stroke', (d) => (d.winner === champion ? C.s1 : C.axis)).attr('stroke-width', (d) => (d.winner === champion ? 2 : 1))
    .attr('d', (d) => `M${left(d)},${top(d)}h${bw}v${2 * rh}h${-bw}z`)

  f.g.append('text').attr('class', 'strong').attr('x', left(final) + bw / 2).attr('y', top(final) + 2 * rh + 24).attr('text-anchor', 'middle').style('font-size', '13px').text(small ? 'Winner' : `Seed ${champion} wins the division`)
  f.g.append('text').attr('class', 'soft').attr('x', left(final) + bw / 2).attr('y', top(final) + 2 * rh + 41).attr('text-anchor', 'middle').text(small ? `seed ${champion}` : (final.a.seed === champion ? final.a : final.b).teams.join(', '))
  tip(box, (s) => ({ title: `Seed ${s.seed}: ${s.teams.join(', ')}`, rows: [['Matches won', s.wins], ['Scores', s.scores.join(', ')]] }))
}

export function takeaway(rows) {
  const champion = rows.find((d) => d.round === 'f').winner, path = rows.filter((d) => d.winner === champion), own = (d) => (d.a.seed === champion ? d.a : d.b), other = (d) => (d.a.seed === champion ? d.b : d.a)
  const wins = d3.sum(path, (d) => own(d).wins), losses = d3.sum(path, (d) => other(d).wins), upsets = rows.filter((d) => d.winner > Math.min(d.a.seed, d.b.seed)).length
  return `Seed ${champion}, led by ${own(path[0]).captain}, beat seeds ${new Intl.ListFormat('en').format(path.map((d) => String(other(d).seed)))} with ${wins} wins and ${losses || 'no'} ${losses === 1 ? 'loss' : 'losses'}. The better seed lost ${upsets} of the ${rows.length} pairings.`
}
