import { d3, frame, bar, tip, C, fmt } from '../../../lib/vault.js'
import { summarise } from '../../../lib/data.js'
import { mean, max } from '../../../lib/stats.js'

export const meta = {
  id: '2017-04',
  title: 'Two robots, one pick: who is better at what?',
  question: 'Two robots are left on the pick list. Which one brings what your alliance is missing?',
  form: 'Butterfly chart',
  family: 'comparison',
  data: 'scouting_calb4201.csv',
  scope: 'Los Angeles Regional 2017, two robots watched in 5 qualification matches each',
  shape: '[{ skill, unit, left, right, best, leftTeam, rightTeam, matches }] one row per skill',
  read: 'One robot grows to the left, the other to the right. The pale track shows the best robot at the event for that skill, so a full track means nobody was better. Fuel pressure is measured in kPa: one ball in the high goal in auto made 1 kPa, worth 1 point. Numbers come from scouts, and five matches is a small sample.',
  adapt: 'Put two teams in PAIR and your own measures in SKILLS. Every measure must be “more is better”.',
}

const PAIR = [4, 3512]
const SKILLS = [
  ['Teleop gears per match', 'average', (r) => r.teleop_gears, mean],
  ['Gears in the best match', 'count', (r) => r.teleop_gears + r.auto_gear, max],
  ['Matches with an auto gear', 'share', (r) => r.auto_gear, mean],
  ['Matches with a climb', 'share', (r) => r.climb, mean],
  ['Auto fuel pressure per match (kPa)', 'average', (r) => r.auto_kpa, mean],
]

export function prepare({ scouting_calb4201 }) {
  const count = (team) => scouting_calb4201.filter((r) => r.team === team).length
  return SKILLS.map(([skill, unit, value, combine]) => {
    const robots = summarise(scouting_calb4201, 'team', { value: (g) => combine(g.map(value)) })
    const [left, right] = PAIR.map((team) => robots.find((d) => d.team === team).value)
    return { skill, unit, left, right, best: max(robots.map((d) => d.value)), leftTeam: PAIR[0], rightTeam: PAIR[1], matches: Math.min(...PAIR.map(count)) }
  })
}

const show = (d, v) => ({ share: fmt.pct, average: fmt.one, count: fmt.int })[d.unit](v)

export function draw(el, rows) {
  const step = 58, thick = 20, f = frame(el, { height: 40 + rows.length * step, margin: { top: 40, left: 44, right: 44, bottom: 0 } })
  const half = f.w / 2 - 1, x = d3.scaleLinear([0, 1], [0, half])
  const sides = [{ key: 'left', team: rows[0].leftTeam, color: C.s1, dir: -1 }, { key: 'right', team: rows[0].rightTeam, color: C.s2, dir: 1 }]

  for (const s of sides) {
    const at = (w) => (s.dir < 0 ? half - w : half + 2), other = s.key === 'left' ? 'right' : 'left', edge = half + 1 + s.dir * (half + 9)
    f.g.append('rect').attr('x', half + 1 + s.dir * (half - 5) - 5).attr('y', -34).attr('width', 11).attr('height', 11).attr('rx', 2).attr('fill', s.color)
    f.g.append('text').attr('class', 'strong').attr('x', half + 1 + s.dir * (half - 17)).attr('y', -24).attr('text-anchor', s.dir < 0 ? 'start' : 'end').style('font-size', '14px').text(`Team ${s.team}`)
    const g = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(0,${i * step + 20})`)
    g.append('path').attr('d', bar(at(half), 0, half, thick, s.key)).attr('fill', C.faint)
    g.append('path').attr('d', (d) => bar(at(x(d[s.key] / d.best)), 0, x(d[s.key] / d.best), thick, s.key)).attr('fill', s.color)
    g.append('text').attr('class', (d) => (d[s.key] > d[other] ? 'strong' : 'soft')).attr('x', edge).attr('y', thick / 2 + 4).attr('text-anchor', s.dir < 0 ? 'end' : 'start').text((d) => show(d, d[s.key]))
    tip(g, (d) => ({ title: d.skill, rows: [[`Team ${s.team}`, show(d, d[s.key]), s.color], ['Best at the event', show(d, d.best)]] }))
  }
  f.g.append('g').selectAll('text').data(rows).join('text').attr('x', half + 1).attr('y', (d, i) => i * step + 13).attr('text-anchor', 'middle').text((d) => d.skill)
}

export function takeaway(rows) {
  const { leftTeam, rightTeam, matches } = rows[0], gap = (d) => (d.left - d.right) / d.best
  const l = d3.greatest(rows, gap), r = d3.least(rows, gap)
  const lead = (team, d, a, b) => `team ${team} is furthest ahead in “${d.skill[0].toLowerCase() + d.skill.slice(1)}” (${show(d, a)} to ${show(d, b)})`
  const text = [gap(l) > 0 && lead(leftTeam, l, l.left, l.right), gap(r) < 0 && lead(rightTeam, r, r.right, r.left)].filter(Boolean).join('; ')
  return `${text ? text[0].toUpperCase() + text.slice(1) : 'The two robots are level everywhere'}. With ${matches} matches each, treat small gaps as equal.`
}
