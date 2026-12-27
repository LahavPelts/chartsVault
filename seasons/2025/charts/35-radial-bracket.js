import { d3, frame, legend, tip, C, inkOn } from '../../../lib/vault.js'
import { groupBy, sortBy, matchOrder } from '../../../lib/data.js'

export const meta = {
  id: '2025-35',
  title: 'How did the champions win the title?',
  question: 'Which way did each alliance take from the first round to the final?',
  form: 'Radial bracket',
  family: 'flow',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Israel district championship 2025, all 16 playoff matches, official scores',
  shape: '[{ match, round, seed, teams, scores, against, won }] two rows per pairing, one for each alliance',
  read: 'Playoffs start on the outer ring (R1, round 1) and end in the middle. A circle is one alliance in one pairing; the number is its rank in the alliance draft. Filled circles won that pairing. An alliance is out after two losses: the first loss sends it from the upper half to the lower half. The winners of both halves meet in the final, where two wins are needed. Follow the thick lines to see the two finalists.',
  adapt: 'Most events since 2023 use this bracket with eight alliances: change EVENT. For another bracket, rewrite TREE and ROUND.',
}

const EVENT = '2025iscmp'
// who meets in each match: a number is the winner of that match, L7 is the loser of match 7, and matches 1 to 4 start the event
const TREE = { final: [11, 13], 11: [7, 8], 7: [1, 2], 8: [3, 4], 13: ['L11', 12], 12: [10, 9], 10: ['L7', 5], 9: ['L8', 6], 5: ['L1', 'L2'], 6: ['L3', 'L4'] }
const ROUND = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 2, 6: 2, 7: 2, 8: 2, 9: 3, 10: 3, 11: 4, 12: 4, 13: 5, final: 6 }
const RADIUS = [0, 1, 0.82, 0.65, 0.49, 0.345, 0.21]      // share of the full circle, round 1 outside

export function prepare({ matches, teams }) {
  const seeds = new Map(teams.filter((t) => t.event === EVENT && t.alliance).map((t) => [t.team, +String(t.alliance).replace(/\D/g, '')]))
  const played = sortBy(matches.filter((m) => m.event === EVENT && ['sf', 'f'].includes(m.level)), (m) => matchOrder(m.match))
  return [...groupBy(played, (m) => (m.level === 'f' ? 'final' : m.set))].flatMap(([match, g]) => {
    const sides = ['red', 'blue'].map((color) => {
      const own = g.filter((m) => m.alliance === color), teams = [own[0].team1, own[0].team2, own[0].team3]
      return { match, round: ROUND[match], seed: seeds.get(teams.find((t) => seeds.has(t))), teams, scores: own.map((m) => m.score), wins: own.filter((m) => m.result === 'W').length }
    })
    return sides.map(({ wins, ...s }, i) => ({ ...s, against: sides[1 - i].seed, won: wins > sides[1 - i].wins }))
  })
}

const winner = (rows, match) => rows.find((d) => d.match === match && d.won), loser = (rows, match) => rows.find((d) => d.match === match && !d.won)

/** Adds an angle to every circle: 0 is the top, the upper bracket fills the upper half. */
function arrange(rows) {
  const angles = new Map(), steps = { 11: d3.range(-80, 81, 160 / 7), 13: d3.range(102, 259, 26) }
  const set = (match, leaves) => {
    const from = TREE[match]?.map((c) => (String(c)[0] === 'L' ? loser(rows, +c.slice(1)) : winner(rows, c)).seed)
    const pair = d3.sort(rows.filter((d) => d.match === match), (d) => from?.indexOf(d.seed) ?? 0)
    pair.forEach((d, i) => angles.set(d, typeof TREE[match]?.[i] === 'number' ? set(TREE[match][i], leaves) : leaves.shift()))
    return (angles.get(pair[0]) + angles.get(pair[1])) / 2
  }
  for (const [match, seedAngles] of Object.entries(steps)) angles.set(rows.find((d) => d.match === 'final' && d.seed === winner(rows, +match).seed), set(+match, seedAngles))
  return rows.map((d) => ({ ...d, angle: angles.get(d) }))
}

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 620, W = el.clientWidth || 720, R = Math.min(228, W / 2 - 14), size = 2 * R + 28
  const f = frame(el, { height: wide ? size + 6 : size + 178, margin: { top: 14, left: 14, right: 14, bottom: 0 } }), r = wide ? 12 : 9.5
  const slots = arrange(rows), champion = winner(rows, 'final'), second = loser(rows, 'final'), color = (seed) => (seed === champion.seed ? C.s1 : seed === second.seed ? C.s2 : C.muted)
  const at = (angle, radius) => { const a = ((angle - 90) * Math.PI) / 180; return [R + radius * Math.cos(a), R + radius * Math.sin(a)] }, far = (d) => RADIUS[d.round] * R
  const star = (d) => d.seed === champion.seed || d.seed === second.seed

  legend(f, [{ label: 'Champions', color: C.s1 }, { label: 'Second place', color: C.s2 }, { label: 'Won', color: C.ink2, shape: 'dot' }, { label: 'Lost', color: C.ink2, shape: 'ring' }])
  f.g.append('g').attr('fill', 'none').attr('stroke', C.grid).selectAll('circle').data(RADIUS.slice(1, 6)).join('circle').attr('cx', R).attr('cy', R).attr('r', (q) => q * R)
  // both lines of a pairing turn along the ring until they meet, then enter the winner's next circle; the finalists also get a line for the drop to the lower half
  const route = ({ d, next, drop }) => {
    const r0 = far(d), r1 = far(next), turn = d3.interpolateNumber(d.angle, next.angle), steps = d3.range(0, 1.001, 0.05)
    return d3.line()([at(d.angle, r0), ...steps.map((t) => at(turn(t), drop ? r0 + (r1 - r0) * t : (r0 + r1) / 2)), at(next.angle, r1)])
  }
  const after = (d) => d3.least(slots.filter((q) => q.seed === d.seed && q.round > d.round), (q) => q.round)
  const links = slots.filter((d) => d.match !== 'final').flatMap((d) => [{ d, next: after(d.won ? d : winner(slots, d.match)), bold: d.won && star(d) }, ...(!d.won && star(d) ? [{ d, next: after(d), drop: true, bold: true }] : [])])
  f.g.append('g').attr('fill', 'none').attr('stroke-linejoin', 'round').selectAll('path').data(d3.sort(links, (l) => l.bold)).join('path')
    .attr('d', route).attr('stroke', (l) => (l.bold ? color(l.d.seed) : C.muted)).attr('stroke-width', (l) => (l.bold ? 4 : 1.5))
  f.g.append('path').attr('d', d3.line()([at(slots.find((d) => d.match === 'final' && d.won).angle, far({ round: 6 })), [R, R]])).attr('stroke', C.s1).attr('stroke-width', 4)
  f.g.append('g').selectAll('text').data(RADIUS.slice(1, 6)).join('text').attr('class', 'soft halo').attr('text-anchor', 'middle').attr('x', (q) => R - q * R)
    .attr('y', R + 4).text((q, i) => `R${i + 1}`)

  const dot = f.g.append('g').selectAll('g').data(slots).join('g').attr('transform', (d) => `translate(${at(d.angle, far(d))})`)
  dot.append('circle').attr('r', r).attr('fill', (d) => (d.won ? color(d.seed) : C.surface)).attr('stroke', (d) => color(d.seed)).attr('stroke-width', 2)
  dot.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', 4).style('fill', (d) => (d.won && star(d) ? inkOn(color(d.seed)) : null)).text((d) => d.seed)
  const cup = f.g.append('g').attr('transform', `translate(${R},${R})`)
  cup.append('circle').attr('r', R * 0.1).attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 2)
  cup.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', 6).style('font-size', '18px').style('fill', 'var(--on-hi)').text(champion.seed)
  const halves = f.g.append('g').selectAll('text').data(wide ? [['Upper half:', 'no loss yet', 0], ['Lower half:', 'one loss', 2 * R - 14]] : []).join('text')
    .attr('class', 'soft').attr('x', -12)
  halves.selectAll('tspan').data((d) => [[d[0], d[2]], [d[1], d[2] + 15]]).join('tspan').attr('x', -12).attr('y', (d) => d[1]).text((d) => d[0])

  const last = (seed) => d3.greatest(rows.filter((d) => d.seed === seed), (d) => d.round), end = (d) => (d.round === 6 ? (d.won ? 'won the final' : 'lost the final') : `out in round ${d.round}`)
  const list = f.g.append('g').attr('transform', wide ? `translate(${2 * R + 46},22)` : `translate(0,${size + 8})`).selectAll('g')
    .data(d3.sort(new Set(rows.map((d) => d.seed))).map(last)).join('g')
    .attr('transform', (d, i) => (wide ? `translate(0,${i * 56})` : `translate(${(i % 2) * (f.w / 2)},${Math.floor(i / 2) * 40})`))
  list.append('circle').attr('cx', 10).attr('r', 10).attr('fill', (d) => (star(d) ? color(d.seed) : C.faint))
  list.append('text').attr('class', 'strong').attr('x', 10).attr('y', 4).attr('text-anchor', 'middle')
    .style('fill', (d) => (star(d) ? inkOn(color(d.seed)) : null)).text((d) => d.seed)
  list.append('text').attr('x', 27).attr('y', -1).style('font-size', wide ? '13px' : '11px').attr('class', (d) => (star(d) ? 'strong' : '')).text((d) => d.teams.join(', '))
  list.append('text').attr('class', 'soft').attr('x', 27).attr('y', 14).text(end)
  tip(dot, (d) => ({ title: `Alliance ${d.seed}: ${d.teams.join(', ')}`,
    rows: [[d.match === 'final' ? 'Final scores' : `Score in match ${d.match}`, d.scores.join(', ')], ['Against', `alliance ${d.against}`], ['Result', d.won ? 'won' : 'lost']] }))
}

export function takeaway(rows) {
  const champion = winner(rows, 'final'), second = loser(rows, 'final'), lost = champion.scores.filter((s, i) => s < second.scores[i]).length
  const path = (seed) => rows.filter((d) => d.seed === seed && d.match !== 'final'), clean = path(champion.seed).every((d) => d.won), below = path(second.seed).some((d) => !d.won)
  const names = new Intl.ListFormat('en').format(champion.teams.map(String))
  return `Alliance ${champion.seed} (${names}) ${clean ? 'won every match before the final' : 'came back from a loss'} and lost ${lost === 0 ? 'none' : lost === 1 ? 'one' : lost} of the ${champion.scores.length} final matches. ${below ? `Alliance ${second.seed} had to fight back through the lower half to meet it.` : ''}`.trim()
}
