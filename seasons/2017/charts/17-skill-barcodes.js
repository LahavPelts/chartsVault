import { d3, frame, choose, memory, tip, C, fmt } from '../../../lib/vault.js'
import { rank } from '../../../lib/data.js'

export const meta = {
  id: '2017-17',
  title: 'Where does one robot sit at every skill?',
  question: 'Is a robot good at everything, or the best at one thing?',
  form: 'Barcode strip',
  family: 'distribution',
  data: 'teams.csv',
  scope: 'Carson division 2017, all 68 robots',
  shape: '[{ team, name, skill, value, rank, of }] one row per robot and skill',
  read: 'Every thin line is one robot, and further right is better. Crowded areas are where many robots are alike. The pink line is the robot you picked. Values are ratings (EPA: points a robot adds per match), so a robot that adds nothing can fall just below zero.',
  adapt: 'List next season’s skills in SKILLS as name and column. TEAM is the robot shown first.',
}

const EVENT = '2017cars'
const TEAM = 195
const SKILLS = {
  'Rotors in auto': 'auto_rotor_points_epa',
  'Rotors in teleop': 'teleop_rotor_points_epa',
  'Fuel in the boiler': 'kpa_epa',
  'Climbing': 'takeoff_points_epa',
  'All together': 'epa',
}

export function prepare({ teams }) {
  const here = teams.filter((t) => t.event === EVENT)
  return Object.entries(SKILLS).flatMap(([skill, column]) =>
    rank(here, column).map((t) => ({ team: t.team, name: t.name, skill, value: t[column], rank: t.rank, of: here.length })))
}

export function draw(el, rows, ctx) {
  const state = memory(el, { team: TEAM }), strips = [...d3.group(rows, (d) => d.skill)], wide = el.clientWidth >= 560
  const teams = d3.sort(rows.filter((d) => d.skill === strips[0][0]), (d) => d.team)
  const f = frame(el, { height: strips.length * 74 + 14, margin: { top: 0, right: wide ? 92 : 58, bottom: 14, left: wide ? 118 : 8 } })
  choose(f, { label: 'Robot', options: teams.map((t) => ({ value: t.team, label: `${t.team} ${t.name}` })), value: state.team }, (v) => { state.team = v; draw(el, rows, ctx) })
    .style('max-width', '230px')

  const y = d3.scaleBand(strips.map(([skill]) => skill), [0, f.h]).paddingInner(0.52).paddingOuter(0.34), tall = y.bandwidth()
  const strip = f.g.append('g').selectAll('g').data(strips.map(([skill, all]) => ({ skill, all, x: d3.scaleLinear(d3.extent(all, (d) => d.value), [3, f.w - 3]), me: all.find((d) => d.team === state.team) })))
    .join('g').attr('transform', (d) => `translate(0,${y(d.skill)})`)
  strip.append('rect').attr('width', f.w).attr('height', tall).attr('fill', C.faint)
  strip.append('text').attr('class', 'strong').attr('x', wide ? -f.margin.left + 2 : 0).attr('y', wide ? tall / 2 + 4 : -5).text((d) => d.skill)
  const ends = (d) => d.x.domain().map((v, i) => ({ v, i }))
  strip.selectAll('.end').data(ends).join('text').attr('class', 'end soft').attr('x', (d) => d.i * f.w).attr('y', tall + 13).attr('text-anchor', (d) => (d.i ? 'end' : 'start')).text((d) => fmt.int(d.v).replace('−0', '0'))

  const ticks = strip.selectAll('.robot').data((d) => d.all.map((r) => ({ ...r, at: d.x(r.value) }))).join('rect').attr('class', 'robot')
    .attr('x', (d) => d.at - 1).attr('width', 2).attr('height', tall).attr('fill', C.ink2).attr('opacity', 0.45)
  strip.append('rect').attr('x', (d) => d.x(d.me.value) - 3.5).attr('y', -4).attr('width', 7).attr('height', tall + 8).attr('fill', C.s2).attr('stroke', C.surface).attr('stroke-width', 2)
  strip.append('text').attr('class', 'strong').attr('x', (d) => Math.max(16, Math.min(f.w - 16, d.x(d.me.value)))).attr('y', -9).attr('text-anchor', 'middle').text((d) => (wide ? fmt.one(d.me.value) : ''))
  strip.append('text').attr('class', 'strong').attr('x', f.w + 10).attr('y', tall / 2 + 5).style('font-size', '15px').text((d) => fmt.nth(d.me.rank))
    .append('tspan').attr('class', 'soft').style('font-size', '11px').style('font-weight', 400).attr('dx', 4).text((d) => (wide ? `of ${d.me.of}` : ''))
  if (!wide) strip.append('text').attr('class', 'soft').attr('x', f.w + 10).attr('y', tall / 2 + 20).text((d) => fmt.one(d.me.value))
  tip(ticks, (d) => ({ title: `${d.team} ${d.name}`, rows: [[d.skill, fmt.one(d.value)], ['Place', `${d.rank} of ${d.of}`]] }), { focus: false })
}

export function takeaway(rows) {
  const mine = rows.filter((d) => d.team === TEAM), total = mine.at(-1), skills = d3.sort(mine.slice(0, -1), (d) => d.rank), best = skills[0], other = skills.at(-1)
  return `${TEAM} is ${fmt.nth(total.rank)} of ${total.of} overall. Skill by skill it goes from ${fmt.nth(best.rank)} (${best.skill.toLowerCase()}) to ${fmt.nth(other.rank)} (${other.skill.toLowerCase()}). One total number hides that.`
}
