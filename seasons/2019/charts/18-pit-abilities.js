import { d3, frame, bar, tip, roomFor, C } from '../../../lib/vault.js'
import { groupBy, top } from '../../../lib/data.js'

export const meta = {
  id: '2019-18',
  title: 'Which abilities come together?',
  question: 'What combinations of abilities did teams say their robots have?',
  form: 'UpSet plot',
  family: 'relationship',
  data: 'pit_4611_ohcl.csv',
  scope: 'Buckeye Regional 2019, pit answers of all 60 teams before the matches',
  shape: '[{ abilities: ["Middle rocket", ...], robots, teams }] one row per combination, most common first',
  read: 'Read one column at a time. The filled dots show which abilities belong together, and the bar above counts the robots with exactly that combination. A column without filled dots is a robot that said yes to none of the six. Combinations that only one robot has are not drawn, but they are in the data table. The bars on the left count every robot with that ability. These are the teams’ own answers, so expect some optimism.',
  adapt: 'List your own yes or no columns in ABILITIES. Six or seven rows is the most that stays readable.',
}

const MIN_ROBOTS = 2   // rarer combinations are only in the data table
const ABILITIES = { reach_mid: 'Middle rocket', ground_cargo: 'Cargo from floor', reach_high: 'High rocket', climb_2: 'Climb to Level 2', climb_3: 'Climb to Level 3', ground_hatch: 'Panel from floor' }

export function prepare({ pit_4611_ohcl }) {
  const has = (r) => Object.keys(ABILITIES).filter((k) => r[k] === 1).map((k) => ABILITIES[k])
  return top([...groupBy(pit_4611_ohcl, (r) => has(r).join())].map(([, g]) => ({ abilities: has(g[0]), robots: g.length, teams: g.map((r) => r.team) })), Infinity, 'robots')
}

export function draw(el, rows) {
  const total = d3.rollup(rows.flatMap((d) => d.abilities.map((a) => ({ a, n: d.robots }))), (v) => d3.sum(v, (q) => q.n), (q) => q.a), names = d3.sort(total.keys(), (a) => -total.get(a))
  const shown = rows.filter((d) => d.robots >= MIN_ROBOTS), narrow = el.clientWidth < 500, side = narrow ? 34 : 110, room = roomFor(names) + 6
  const f = frame(el, { height: 430, margin: { top: 44, left: side + room + 24, right: 8, bottom: 8 } }), split = 190
  const x = d3.scaleBand(d3.range(shown.length), [0, f.w]).padding(0.38), y = d3.scaleBand(names, [split + 16, f.h]), up = d3.scaleLinear([0, d3.max(shown, (d) => d.robots)], [split, 0]), across = d3.scaleLinear([0, d3.max(total.values())], [0, side])
  const mid = (i) => x(i) + x.bandwidth() / 2, wide = Math.min(24, x.bandwidth()), row = (a) => y(a) + y.bandwidth() / 2

  f.g.append('text').attr('class', 'axis-label').attr('x', 0).attr('y', -30).text('Robots with exactly this combination')
  f.g.append('text').attr('class', 'axis-label').attr('x', -f.margin.left + 2).attr('y', split + 6).text(narrow ? 'All robots' : 'All robots with it')
  f.g.append('g').selectAll('rect').data(names.filter((_, i) => i % 2 === 0)).join('rect').attr('x', -f.margin.left).attr('width', f.w + f.margin.left).attr('y', (a) => y(a)).attr('height', y.bandwidth()).attr('fill', C.faint)

  const bars = f.g.append('g').selectAll('path').data(shown).join('path').attr('d', (d, i) => bar(mid(i) - wide / 2, up(d.robots), wide, split - up(d.robots), 'up')).attr('fill', C.s1)
  f.g.append('g').selectAll('text').data(shown).join('text').attr('class', 'strong').attr('x', (d, i) => mid(i)).attr('y', (d) => up(d.robots) - 5).attr('text-anchor', 'middle').text((d) => d.robots)
  f.g.append('line').attr('x2', f.w).attr('y1', split).attr('y2', split).attr('stroke', C.axis)

  const r = Math.min(7, x.step() / 2 - 3), cells = shown.flatMap((d, i) => names.map((a) => ({ i, a, on: d.abilities.includes(a) })))
  f.g.append('g').attr('stroke', C.s1).attr('stroke-width', 3).selectAll('line').data(shown).join('line').attr('x1', (d, i) => mid(i)).attr('x2', (d, i) => mid(i))
    .attr('y1', (d) => d3.min(d.abilities, row) ?? 0).attr('y2', (d) => d3.max(d.abilities, row) ?? 0)
  f.g.append('g').selectAll('circle').data(cells).join('circle').attr('cx', (c) => mid(c.i)).attr('cy', (c) => row(c.a)).attr('r', (c) => (c.on ? r : r * 0.7)).attr('fill', (c) => (c.on ? C.s1 : C.muted)).attr('fill-opacity', (c) => (c.on ? 1 : 0.6))

  const left = -f.margin.left + 24, sides = f.g.append('g').selectAll('path').data(names).join('path').attr('d', (a) => bar(left, row(a) - 7, across(total.get(a)), 14)).attr('fill', C.muted)
  f.g.append('g').selectAll('text').data(names).join('text').attr('class', 'strong').attr('x', left - 5).attr('y', (a) => row(a) + 4).attr('text-anchor', 'end').text((a) => total.get(a))
  f.g.append('g').selectAll('text').data(names).join('text').attr('x', -10).attr('y', (a) => row(a) + 4).attr('text-anchor', 'end').text((a) => a)
  tip(bars, (d) => ({ title: d.abilities.join(' + ') || 'None of these', rows: [['Robots', d.robots], ['Teams', d.teams.join(', ')]] }))
  tip(sides, (a) => ({ title: a, rows: [['Robots', `${total.get(a)} of ${d3.sum(rows, (d) => d.robots)}`]] }))
}

export function takeaway(rows) {
  const all = d3.sum(rows, (d) => d.robots), count = (...names) => d3.sum(rows.filter((d) => names.every((n) => d.abilities.includes(n))), (d) => d.robots)
  const { climb_3: level3, reach_high: high } = ABILITIES
  return `No single recipe wins: the most common combination covers only ${rows[0].robots} of ${all} robots, and there are ${rows.length} different ones. ${count(level3)} robots said they reach Level 3 and ${count(high)} the high rocket, but only ${count(level3, high)} said both.`
}
