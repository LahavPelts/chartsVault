import { d3, frame, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, top, uniqueBy } from '../../../lib/data.js'
import { mean, sum, sd, percentRanks, cluster, distance } from '../../../lib/stats.js'

export const meta = {
  id: '2022-03',
  title: 'Which top robots have the same strengths?',
  question: 'Which of the best robots are good at the same jobs, so that one could replace the other in an alliance?',
  form: 'Star glyphs',
  family: 'comparison',
  data: ['scouting_wildstang.csv', 'teams.csv'],
  scope: 'Newton division 2022, the 12 robots that scored the most points, compared with all 76 robots',
  shape: '[{ team, name, total, twin, skills: [{ skill, value, unit, share }] }] one row per robot, similar robots next to each other; twin marks the two most alike',
  read: 'One star is one robot and every spoke is one skill, always in the same direction. A spoke that reaches the edge of the circle means best of the division; half way means exactly in the middle. '
    + 'Robots with similar stars stand next to each other. Speed counts cycles; a cycle is one trip to collect and shoot balls. Steady means that the points change little from match to match. Scouts counted everything.',
  adapt: 'List next season’s skills in SKILLS as [value, unit], five to seven of them, always so that higher is better.',
}

const EVENT = '2022new', SHOW = 12
const points = (r) => r.auto_cargo_points + r.teleop_cargo_points + r.climb_points
const avg = (g, value) => mean(g.map(value))
const SKILLS = {
  'Auto': [(g) => avg(g, (r) => r.auto_cargo_points), ' points'],
  'Speed': [(g) => avg(g, (r) => r.teleop_cycles), ' cycles'],
  'Accuracy': [(g) => (100 * sum(g.map((r) => r.teleop_high_made))) / (sum(g.map((r) => r.teleop_high_made + r.teleop_high_missed)) || 1), '% of upper hub shots'],
  'Climb': [(g) => avg(g, (r) => r.climb_points), ' points'],
  'Steady': [(g) => -100 * (sd(g.map(points)) / avg(g, points)), '% typical change'],
}

export function prepare({ scouting_wildstang, teams }) {
  const names = new Map(uniqueBy(teams, 'team').map((t) => [t.team, t.name])), robots = [...groupBy(scouting_wildstang.filter((r) => r.event === EVENT), 'team')]
  const skills = Object.entries(SKILLS).map(([skill, [value, unit]]) => { const v = robots.map(([, g]) => value(g)); return { skill, unit, v, shares: percentRanks(v) } })
  const best = top(robots.map(([team, g], i) => ({
    team, name: names.get(team), total: avg(g, points), skills: skills.map((s) => ({ skill: s.skill, value: Math.abs(s.v[i]), unit: s.unit, share: s.shares[i] })),
  })), SHOW, 'total')
  const shape = (d) => d.skills.map((s) => s.share), pair = d3.least(d3.cross(best, best).filter(([a, b]) => a !== b), ([a, b]) => distance(shape(a), shape(b)))
  return cluster(best.map(shape)).items.map((i) => ({ ...best[i], twin: pair.includes(best[i]) }))
}

export function draw(el, rows) {
  const W = el.clientWidth || 720, perRow = W < 520 ? 3 : 6, width = W / perRow, R = Math.min(48, width / 2 - 10), KEY = 158, line = 2 * R + 54
  const f = frame(el, { height: KEY + Math.ceil(rows.length / perRow) * line, margin: { top: 0, right: 0, bottom: 0, left: 0 } })
  const names = rows[0].skills.map((s) => s.skill), at = (i, r) => { const a = (i / names.length) * 2 * Math.PI; return [r * Math.sin(a), -r * Math.cos(a)] }
  const star = (g, size, color) => {
    g.append('circle').attr('r', size).attr('fill', C.faint)
    g.append('circle').attr('r', size / 2).attr('fill', 'none').attr('stroke', C.axis).attr('stroke-width', 0.75)
    g.append('g').selectAll('line').data((d) => d.skills).join('line').attr('x2', (s, i) => at(i, size * s.share)[0]).attr('y2', (s, i) => at(i, size * s.share)[1])
      .attr('stroke', color).attr('stroke-width', 3)
    g.append('g').selectAll('circle').data((d) => d.skills).join('circle').attr('cx', (s, i) => at(i, size * s.share)[0]).attr('cy', (s, i) => at(i, size * s.share)[1])
      .attr('r', 4).attr('fill', color)
  }

  const key = f.g.append('g').datum({ skills: names.map((skill) => ({ skill, share: 1 })) }).attr('transform', `translate(${W < 520 ? 96 : 130},78)`)
  star(key, 50, C.ink2)
  key.append('g').selectAll('text').data(names).join('text').attr('class', 'strong').attr('x', (n, i) => at(i, 60)[0]).attr('y', (n, i) => at(i, 60)[1] + (i ? 5 : 0))
    .attr('text-anchor', (n, i) => (i === 0 ? 'middle' : at(i, 1)[0] > 0 ? 'start' : 'end')).text((n) => n)
  const notes = W < 520 ? ['Outer edge: best robot', 'Inner circle: middle', 'Orange: most alike'] : ['Spoke to the outer edge: best robot of the division', 'Spoke to the inner circle: exactly in the middle', 'Orange: the two robots that are most alike']
  key.append('g').selectAll('text').data(notes).join('text').attr('class', 'soft').attr('x', W < 520 ? 122 : 150).attr('y', (d, i) => (i - 1) * 20 + 4).text((d) => d)

  const robots = f.g.append('g').selectAll('g').data(rows).join('g')
    .attr('transform', (d, i) => `translate(${(i % perRow + 0.5) * width},${KEY + Math.floor(i / perRow) * line + R + 4})`)
  star(robots, R, (s, i, nodes) => (d3.select(nodes[i].parentNode).datum().twin ? C.s2 : C.s1))
  robots.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', R + 19).style('font-size', '13px').text((d) => d.team)
  tip(robots, (d) => ({ title: `${d.team} ${d.name}`, rows: d.skills.map((s) => [s.skill, `${fmt.one(s.value)}${s.unit}`]) }))
}

export function takeaway(rows) {
  const [a, b] = rows.filter((d) => d.twin), gaps = a.skills.map((s, i) => ({ skill: s.skill, gap: Math.abs(s.share - b.skills[i].share) }))
  const widest = d3.greatest(gaps, (d) => d.gap), all = rows.filter((d) => d.skills.every((s) => s.share >= 0.5)).length
  return `${a.team} and ${b.team} are the most alike: their widest gap, in ${widest.skill.toLowerCase()}, is only ${Math.round(100 * widest.gap)} steps on a scale of 100. ${all} of these ${rows.length} robots are above the middle in every skill.`
}
