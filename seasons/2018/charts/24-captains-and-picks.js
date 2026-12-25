import { d3, frame, xAxis, yAxis, swarm, labelPoints, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { median } from '../../../lib/stats.js'

export const meta = {
  id: '2018-24',
  title: 'How strong are captains, picks and the rest?',
  question: 'Do captains choose the strongest robots, and how big is the step from first to second pick?',
  form: 'Grouped beeswarm',
  family: 'distribution',
  data: 'teams.csv',
  scope: 'Mount Vernon district event 2018, all 39 robots',
  shape: '[{ team, name, role, rating }] one row per robot',
  read: 'Each dot is a robot, higher is stronger. The black line is the median of the group: half of the dots are above it, half below. The rating (EPA) is the points a robot adds per match, from official results after the event.',
  adapt: 'Change EVENT, or change ROLES to compare other groups, such as rookies and veterans.',
}

const EVENT = '2018wamou'
const ROLES = [[0, 'Captains'], [1, 'First picks'], [2, 'Second picks'], [null, 'Not picked']]   // [value in the pick column, name]

export function prepare({ teams }) {
  const names = new Map(ROLES)
  return teams.filter((t) => t.event === EVENT).map((t) => ({ team: t.team, name: t.name, role: names.get(t.pick), rating: t.epa }))
}

export function draw(el, rows) {
  const roles = ROLES.map(([, name]) => name), groups = groupBy(rows, 'role'), small = el.clientWidth < 500
  const f = frame(el, { height: 440, margin: { top: 26, left: 40, right: 12, bottom: 46 } })
  const x = d3.scaleBand(roles, [0, f.w]).padding(0.08), y = d3.scaleLinear([d3.min(rows, (d) => d.rating) - 5, d3.max(rows, (d) => d.rating) + 5], [f.h, 0]), r = small ? 5 : 8
  const middle = (role) => x(role) + x.bandwidth() / 2

  yAxis(f, y, { label: 'Points a robot adds per match (EPA)' })
  xAxis(f, x)
  f.g.append('g').selectAll('text').data(roles).join('text').attr('class', 'soft').attr('x', middle).attr('y', f.h + 34).attr('text-anchor', 'middle').text((role) => `${groups.get(role).length} robots`)

  const dots = roles.flatMap((role) => swarm(groups.get(role), { pos: (d) => y(d.rating), r }))
  const px = (d) => middle(d.role) + d.offset, py = (d) => y(d.rating)
  const marks = f.g.append('g').selectAll('circle').data(dots).join('circle').attr('cx', px).attr('cy', py).attr('r', r)
    .attr('fill', (d) => (d.role === roles.at(-1) ? C.muted : C.s1)).attr('stroke', C.surface).attr('stroke-width', 1.5)

  const lines = roles.map((role) => ({ role, value: median(groups.get(role).map((d) => d.rating)) }))
  const half = x.bandwidth() * (small ? 0.31 : 0.34)
  f.g.append('g').attr('stroke', C.ink).attr('stroke-width', 2.5).style('pointer-events', 'none').selectAll('line').data(lines).join('line')
    .attr('x1', (d) => middle(d.role) - half).attr('x2', (d) => middle(d.role) + half).attr('y1', (d) => y(d.value)).attr('y2', (d) => y(d.value))
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(lines).join('text').attr('class', 'strong halo').attr('x', (d) => middle(d.role) + half + 4).attr('y', (d) => y(d.value) + 4)
    .text((d) => fmt.int(d.value))
  labelPoints(f, roles.slice(0, -1).map((role) => d3.greatest(dots.filter((d) => d.role === role), (d) => d.rating)), { x: px, y: py, r, text: (d) => d.team, avoid: dots })
  tip(marks, (d) => ({ title: `${d.team} ${d.name}`, rows: [['Role', d.role], ['Points per match', fmt.one(d.rating)]] }))
}

export function takeaway(rows) {
  const mid = (role) => median(rows.filter((d) => d.role === role).map((d) => d.rating)), [captain, first, second, rest] = ROLES.map(([, name]) => mid(name))
  const same = Math.abs(captain - first) < 5 ? 'First picks are as strong as captains' : first > captain ? 'First picks are stronger than captains' : 'Captains are stronger than first picks'
  const step = first - second > second - rest ? 'The big step comes after the first pick' : 'The big step comes between picked and not picked'
  return `${same} (medians ${fmt.int(first)} and ${fmt.int(captain)}). ${step}: second picks are at ${fmt.int(second)}, robots nobody picked at ${fmt.int(rest)}.`
}
