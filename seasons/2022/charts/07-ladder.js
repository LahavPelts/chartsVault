import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { rank, sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2022-07',
  title: 'Is a higher seed really a stronger robot?',
  question: 'Do the places after qualification match the real strength of the robots, and whom do captains pick?',
  form: 'Ladder chart',
  family: 'ranking',
  data: 'teams.csv',
  scope: 'Israel district championship 2022, the 8 captains and 8 first picks out of 40 robots',
  shape: '[{ team, role, seed, place, epa }] one row per robot; team is empty when the rating is far below the seed',
  read: 'The left rail is the place after qualification (the seed), the right rail is the place when all robots are sorted by their rating at the end of the event. Each rung is one robot. '
    + 'A rung that climbs to the right is a robot stronger than its seed. The rating is EPA, the points a robot adds to its alliance in one match. A seed also depends on luck: easy opponents and strong partners help.',
  adapt: 'Any two rankings of the same robots work: seed and pick order, OPR and scouting. Change seed and place in prepare().',
}

const EVENT = '2022iscmp'
const ROLES = { 0: 'Captain', 1: 'First pick' }

export function prepare({ teams }) {
  const all = rank(teams.filter((t) => t.event === EVENT), 'epa', { name: 'place' })
  return sortBy(all.filter((t) => t.pick in ROLES), 'rank').map((t) => ({ team: t.place <= t.rank + 1 ? t.team : null, role: ROLES[t.pick], seed: t.rank, place: t.place, epa: t.epa }))
}

export function draw(el, rows) {
  const last = d3.max(rows, (d) => Math.max(d.seed, d.place)), small = (el.clientWidth || 720) < 520, side = small ? 74 : 150
  const f = frame(el, { height: last * 21 + 60, margin: { top: 44, left: side, right: side, bottom: 10 } })
  const y = d3.scaleLinear([1, last], [0, f.h]), color = (d) => (d.role === ROLES[1] ? C.s1 : C.muted), rails = [['seed', 0, -1], ['place', f.w, 1]]

  legend(f, [{ label: 'First pick', color: C.s1, shape: 'line' }, { label: 'Captain', color: C.muted, shape: 'line' }])
  for (const [key, x, way] of rails) {
    const g = f.g.append('g').attr('transform', `translate(${x},0)`)
    g.append('line').attr('y1', -8).attr('y2', f.h + 8).attr('stroke', C.axis).attr('stroke-width', 3)
    g.append('g').selectAll('line').data(d3.range(1, last + 1)).join('line').attr('x2', way * 6).attr('y1', y).attr('y2', y).attr('stroke', C.axis)
    g.append('g').selectAll('text').data(d3.range(1, last + 1)).join('text').attr('class', (n) => (rows.some((d) => d[key] === n) ? '' : 'soft'))
      .attr('x', way * 11).attr('y', (n) => y(n) + 4).attr('text-anchor', way < 0 ? 'end' : 'start').text((n) => n)
    g.append('g').selectAll('text').data(rows.filter((d) => d.team)).join('text').attr('class', 'strong').attr('x', way * 32).attr('y', (d) => y(d[key]) + 4)
      .attr('text-anchor', way < 0 ? 'end' : 'start').style('font-size', '12px').text((d) => d.team)
    g.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', -24).style('font-size', '13px').text(key === 'seed' ? 'Seed' : 'Place by rating')
  }
  const rungs = f.g.append('g').selectAll('g').data(d3.sort(rows, (d) => (d.role === ROLES[1] ? 1 : 0))).join('g')
  const line = (g) => g.append('line').attr('x1', 0).attr('x2', f.w).attr('y1', (d) => y(d.seed)).attr('y2', (d) => y(d.place))
  line(rungs).attr('stroke', 'transparent').attr('stroke-width', 14)
  line(rungs).attr('stroke', color).attr('stroke-width', (d) => (d.role === ROLES[1] ? 3.5 : 2.5))
  for (const [key, x] of rails) rungs.append('circle').attr('cx', x).attr('cy', (d) => y(d[key])).attr('r', 5).attr('fill', color).attr('stroke', C.surface).attr('stroke-width', 1.5)
  tip(rungs, (d) => ({ title: d.team ? `Team ${d.team}` : `A ${d.role.toLowerCase()}`, rows: [['Role', d.role], ['Seed', fmt.nth(d.seed)], ['Place by rating', fmt.nth(d.place)], ['Points added per match (EPA)', fmt.one(d.epa)]] }))
}

export function takeaway(rows) {
  const up = (role) => rows.filter((d) => d.role === role && d.place < d.seed).length, count = (role) => rows.filter((d) => d.role === role).length
  const best = d3.greatest(rows.filter((d) => d.team), (d) => d.seed - d.place)
  return `Captains look past the seed: ${up('First pick')} of the ${count('First pick')} first picks are rated higher than their seed, but only ${up('Captain')} of the ${count('Captain')} captains. ${best.team} was seeded ${fmt.nth(best.seed)} and is ${fmt.nth(best.place)} by rating.`
}
