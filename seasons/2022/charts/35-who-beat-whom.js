import { d3, frame, legend, tip, C } from '../../../lib/vault.js'
import { groupBy, uniqueBy } from '../../../lib/data.js'

export const meta = {
  id: '2022-35',
  title: 'Did the world champions beat everyone?',
  question: 'Who beat whom when the six best alliances of 2022 played each other?',
  form: 'Directed win graph',
  family: 'flow',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Einstein 2022, the championship final stage: 15 round robin matches and 3 finals',
  shape: '[{ winner, loser, wins, scores, champion }] one row per arrow; scores lists the results, champion names the alliance that won the last match',
  read: 'Each circle is an alliance, named after the division it won. An arrow goes from the winner to the loser, and a thicker arrow means more wins. The numbers are wins : losses. '
    + 'First every alliance met every other one once (a round robin). Then the best two played finals until one had two wins. The circles run clockwise from the most wins to the fewest. Official results.',
  adapt: 'Works for any round robin, or for all matches between your closest rivals. Change EVENT.',
}

const EVENT = '2022cmptx'

export function prepare({ matches, teams }) {
  const alliance = new Map(teams.filter((t) => t.event === EVENT).map((t) => [t.team, t.alliance])), name = (r) => alliance.get(r.team1)
  const games = [...groupBy(matches.filter((r) => r.event === EVENT), 'match').values()].filter((g) => g.some((r) => r.result === 'W')).map((g) => {
    const win = g.find((r) => r.result === 'W'), lose = g.find((r) => r.result === 'L')
    return { winner: name(win), loser: name(lose), score: `${win.score} to ${lose.score}`, time: win.time }
  })
  const champion = d3.greatest(games, (d) => d.time).winner
  return [...groupBy(games, (d) => `${d.winner}>${d.loser}`).values()].map((g) => ({ winner: g[0].winner, loser: g[0].loser, wins: g.length, scores: g.map((d) => d.score).join(', '), champion }))
}

const wins = (rows, name) => d3.sum(rows.filter((d) => d.winner === name), (d) => d.wins)
const losses = (rows, name) => d3.sum(rows.filter((d) => d.loser === name), (d) => d.wins)

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 520, r = small ? 27 : 38, { champion } = rows[0]
  const f = frame(el, { height: small ? 350 : 500, margin: { top: 6, bottom: 8, left: 6, right: 6 } })
  const names = d3.sort(uniqueBy(rows.flatMap((d) => [d.winner, d.loser]).map((name) => ({ name })), 'name').map((d) => d.name), (n) => -wins(rows, n), (n) => losses(rows, n), (n) => n !== champion)
  const rx = Math.min(f.w / 2 - r, small ? 140 : 270), ry = f.h / 2 - r - 2
  const spot = new Map(names.map((n, i) => { const a = (2 * Math.PI * (i - 2)) / names.length; return [n, [f.w / 2 + rx * Math.cos(a), f.h / 2 + ry * Math.sin(a)]] }))
  const kind = (d) => (d.winner === champion ? 0 : d.loser === champion ? 1 : 2), color = [C.s1, C.s2, C.muted]
  legend(f, [{ label: `${champion} won`, color: color[0], shape: 'line' }, { label: `${champion} lost`, color: color[1], shape: 'line' }, { label: 'other matches', color: color[2], shape: 'line' }])

  // nearly straight lines, so that every arrow has its own place at a circle; more bent when a pair beat each other
  const arrow = (d) => {
    const both = rows.some((q) => q.winner === d.loser && q.loser === d.winner)
    const [ax, ay] = spot.get(d.winner), [bx, by] = spot.get(d.loser), L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, bend = L * (both ? 0.09 : 0.03)
    const mx = (ax + bx) / 2 - uy * bend, my = (ay + by) / 2 + ux * bend, w = 1 + 1.6 * d.wins, head = 6 + 2.2 * w
    const from = (x, y, tx, ty, dist) => { const q = Math.hypot(tx - x, ty - y); return [x + ((tx - x) / q) * dist, y + ((ty - y) / q) * dist] }
    const s = from(ax, ay, mx, my, r + 3), tipAt = from(bx, by, mx, my, r + 3), e = from(bx, by, mx, my, r + 3 + head), nx = (tipAt[1] - e[1]) / head, ny = (e[0] - tipAt[0]) / head
    const half = head * 0.5
    return { ...d, w, line: `M${s}Q${mx},${my} ${e}`, head: `M${tipAt}L${e[0] + nx * half},${e[1] + ny * half}L${e[0] - nx * half},${e[1] - ny * half}Z` }
  }
  const arrows = f.g.append('g').selectAll('g').data(d3.sort(rows.map(arrow), (d) => -kind(d))).join('g')
  arrows.append('path').attr('d', (d) => d.line).attr('fill', 'none').attr('stroke', C.surface).attr('stroke-width', (d) => d.w + 4)
  arrows.append('path').attr('d', (d) => d.line).attr('fill', 'none').attr('stroke', (d) => color[kind(d)]).attr('stroke-width', (d) => d.w)
  f.g.append('g').style('pointer-events', 'none').selectAll('path').data(arrows.data()).join('path').attr('d', (d) => d.head).attr('fill', (d) => color[kind(d)])   // on top, so no line covers an arrowhead
  tip(arrows, (d) => ({ title: `${d.winner} beat ${d.loser}`, rows: [['Matches won', d.wins], ['Scores', d.scores]] }))

  const node = f.g.append('g').selectAll('g').data(names).join('g').attr('transform', (n) => `translate(${spot.get(n)})`).attr('text-anchor', 'middle')
  node.append('circle').attr('r', r).attr('fill', C.surface).attr('stroke', (n) => (n === champion ? C.s1 : C.axis)).attr('stroke-width', (n) => (n === champion ? 3 : 1.5))
  node.append('text').attr('class', 'strong').attr('y', -1).style('font-size', small ? '11px' : '14px').text((n) => n)
  node.append('text').attr('class', 'soft').attr('y', small ? 12 : 15).style('font-size', small ? '10px' : '12px').text((n) => `${wins(rows, n)} : ${losses(rows, n)}`)
}

export function takeaway(rows) {
  const { champion } = rows[0], beat = rows.filter((d) => d.winner === champion).length, lost = rows.filter((d) => d.loser === champion), n = new Set(rows.flatMap((d) => [d.winner, d.loser])).size - 1
  const list = new Intl.ListFormat('en-GB').format(lost.map((d) => d.winner))
  if (!lost.length) return `Yes. ${champion} won all ${wins(rows, champion)} of its matches.`
  return `No. ${champion} became world champion with ${wins(rows, champion)} wins and ${losses(rows, champion)} losses. It beat ${beat} of the ${n} other alliances at least once, and it lost to ${list}.`
}
