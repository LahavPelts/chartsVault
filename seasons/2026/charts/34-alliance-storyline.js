import { d3, frame, legend, tip, C, alliance } from '../../../lib/vault.js'
import { groupBy, sortBy, matchOrder } from '../../../lib/data.js'

export const meta = {
  id: '2026-34',
  title: 'Who already knew each other before the final?',
  question: 'When did the robots of the two finalist alliances play together or against each other before the playoffs?',
  form: 'Storyline chart',
  family: 'flow',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Archimedes division 2026, the two alliances of the final, every match in which two or more of their robots met',
  shape: '[{ match, playoff, sides: [{ color, teams, score, result }], order: [[team, ...], ...] }] one row per match in playing order; order is the groups from top to bottom',
  read: 'One line per robot, time runs to the right. Lines that run close together inside a red or blue shape are partners in that match. Two shapes in one column mean these robots played against each other. Only matches with at least two of these robots are drawn. After the dashed line the alliances are fixed; each has four robots, and three of them play.',
  adapt: 'Change EVENT and FINALISTS (alliance numbers, winner first). Six to ten lines is the most a reader can follow.',
}

const EVENT = '2026arc', FINALISTS = [1, 2]

export function prepare({ matches, teams }) {
  const squads = FINALISTS.map((n) => sortBy(teams.filter((t) => t.event === EVENT && t.alliance === n), 'pick').map((t) => t.team)), base = [...squads[0].toReversed(), ...squads[1]]
  const games = [...groupBy(sortBy(matches.filter((m) => m.event === EVENT && m.score >= 0), (m) => matchOrder(m.match)), 'match').values()]
  return games.map((g) => {
    const playoff = g[0].level !== 'qm', sides = g.map((m) => ({ color: m.alliance, teams: base.filter((t) => [m.team1, m.team2, m.team3].includes(t)), score: m.score, result: m.result })).filter((s) => s.teams.length)
    const together = playoff ? squads.map((s) => base.filter((t) => s.includes(t))) : sides.map((s) => s.teams), groups = [...together, ...base.filter((t) => !together.flat().includes(t)).map((t) => [t])]
    return { match: g[0].match, playoff, sides, order: d3.sort(groups, (q) => d3.mean(q, (t) => base.indexOf(t))) }
  }).filter((d) => d3.sum(d.sides, (s) => s.teams.length) > 1).map((d) => ({ ...d, squads }))
}

export function draw(el, rows) {
  const { squads } = rows[0], small = (el.clientWidth || 720) < 520, f = frame(el, { height: 420, margin: { top: 30, right: 46, bottom: 40, left: 46 } }), split = rows.findIndex((d) => d.playoff)
  const step = f.w / rows.length, x = (i) => (i + 0.5 + (i >= split ? 0.35 : -0.35)) * step, tight = 15, all = squads.flat()
  // partners sit close together; the rest of the height is shared by the gaps between groups
  const at = rows.map((d) => { const gap = (f.h - 20 - (all.length - d.order.length) * tight) / Math.max(1, d.order.length - 1), y = new Map(); let p = 10; for (const g of d.order) { g.forEach((t, i) => y.set(t, p + i * tight)); p += (g.length - 1) * tight + (d.playoff ? 110 : gap) } return y })
  const shift = rows.map((d, i) => (f.h - 20 - (d3.max(at[i].values()) - 10)) / 2), y = (t, i) => at[i].get(t) + shift[i]
  legend(f, [{ label: `Alliance ${FINALISTS[0]}, winner`, color: C.s1, shape: 'line' }, { label: `Alliance ${FINALISTS[1]}, finalist`, color: C.s2, shape: 'line' }, { label: 'played on red', color: C.red, shape: 'ring' }, { label: 'played on blue', color: C.blue, shape: 'ring' }])

  const line = x((split - 0.5)), color = (t) => (squads[0].includes(t) ? C.s1 : C.s2)
  f.g.append('line').attr('class', 'ref').attr('x1', line).attr('x2', line).attr('y1', -4).attr('y2', f.h)
  for (const [px, anchor, text] of [[line - 8, 'end', 'Qualification'], [line + 8, 'start', 'Playoffs']]) f.g.append('text').attr('class', 'strong').attr('x', px).attr('y', -14).attr('text-anchor', anchor).text(text)
  const pills = rows.flatMap((d, i) => d.sides.map((s) => ({ ...s, i, match: d.match, top: y(s.teams[0], i), end: y(s.teams.at(-1), i) })))
  const w = Math.min(20, step * 0.8), marks = f.g.append('g').selectAll('rect').data(pills).join('rect').attr('x', (p) => x(p.i) - w / 2).attr('width', w).attr('y', (p) => p.top - 9).attr('height', (p) => p.end - p.top + 18).attr('rx', w / 2)
    .attr('fill', (p) => (p.color === 'red' ? C.redSoft : C.blueSoft)).attr('stroke', (p) => alliance(p.color)).attr('stroke-width', 1.2)
  const path = d3.line((d) => d[0], (d) => d[1]).curve(d3.curveBumpX), ends = (t) => [[-2, y(t, 0)], ...rows.map((d, i) => [x(i), y(t, i)]), [f.w + 2, y(t, rows.length - 1)]]
  f.g.append('g').attr('fill', 'none').style('pointer-events', 'none').selectAll('path').data(all).join('path').attr('d', (t) => path(ends(t))).attr('stroke', color).attr('stroke-width', 2.4)
  const dots = pills.flatMap((p) => p.teams.map((t) => ({ t, i: p.i })))
  f.g.append('g').style('pointer-events', 'none').selectAll('circle').data(dots).join('circle').attr('cx', (d) => x(d.i)).attr('cy', (d) => y(d.t, d.i)).attr('r', small ? 3 : 4).attr('fill', (d) => color(d.t)).attr('stroke', C.surface).attr('stroke-width', 1.2)
  for (const [px, anchor, i] of [[-6, 'end', 0], [f.w + 7, 'start', rows.length - 1]]) f.g.append('g').attr('text-anchor', anchor).selectAll('text').data(all).join('text').attr('class', 'strong').attr('x', px).attr('y', (t) => y(t, i) + 4).text((t) => t)
  f.g.append('g').attr('text-anchor', 'end').selectAll('text').data(rows).join('text').attr('class', 'soft').attr('transform', (d, i) => `translate(${x(i) + 4},${f.h + 8})rotate(-60)`).text((d) => (d.playoff ? d.match.replace(/^sf(\d+)m1$/, 'sf$1').replace('f1m', 'final ') : d.match))
  tip(marks, (p) => ({ title: `${p.match}, ${p.color} alliance`, rows: [['Robots shown', p.teams.join(', ')], ['Score', p.score], ['Result', { W: 'won', L: 'lost', T: 'tie' }[p.result]]] }))
}

export function takeaway(rows) {
  const { squads } = rows[0], quals = rows.filter((d) => !d.playoff), n = (k, kind = '') => `${k} ${kind}${k === 1 ? 'match' : 'matches'}`
  const partners = squads.map((s) => quals.filter((d) => d.sides.some((q) => q.teams.filter((t) => s.includes(t)).length > 1)).length)
  const mixed = quals.filter((d) => d.sides.some((q) => squads.every((s) => q.teams.some((t) => s.includes(t))))).length
  return `Robots of the winning alliance had already been partners in ${n(partners[0], 'qualification ')}, those of the other finalist in ${n(partners[1])}. In ${n(mixed)}, later opponents in the final still played on the same side.`
}
