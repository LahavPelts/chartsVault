import { d3, frame, rampLegend, tip, C, seq, inkOn, fmt } from '../../../lib/vault.js'
import { rank, sortBy, summarise } from '../../../lib/data.js'
import { mean, max } from '../../../lib/stats.js'

export const meta = {
  id: '2017-07',
  title: 'Where does each robot rank at every skill?',
  question: 'Who is good at everything, and who is a specialist?',
  form: 'Rank matrix',
  family: 'ranking',
  data: 'scouting_calb4201.csv',
  scope: 'Los Angeles Regional 2017, qualification matches 1 to 56, the 14 best all-round robots of 60',
  shape: '[{ team, skill, rank, value, average, robots }] one row per robot and skill',
  read: 'The number is the robot’s place among all robots at the event: the strongest colour is near the top. Robots with equal results share a place. A dash means scouts never saw the robot do it; those robots share the place after the last one that did. The best average place is at the top. Scouts saw each robot in only 4 to 6 matches.',
  adapt: 'Add or remove measures in SKILLS. Ranks let you compare things with different units, but they hide how big the gaps are.',
}

const SHOW = 14, PALE = 30   // places from PALE down all get the lightest colour
const SKILLS = {   // name: [the robot's matches -> one number, that number as text]
  'Teleop gears': [(g) => mean(g.map((r) => r.teleop_gears)), (v) => `${fmt.one(v)} per match`],
  'Auto gears': [(g) => mean(g.map((r) => r.auto_gear)), (v) => `${fmt.pct(v)} of matches`],
  'Climbs': [(g) => mean(g.map((r) => r.climb)), (v) => `${fmt.pct(v)} of matches`],
  'Auto fuel': [(g) => mean(g.map((r) => r.auto_kpa)), (v) => `${fmt.one(v)} kPa per match`],
  'Best match': [(g) => max(g.map((r) => r.teleop_gears + r.auto_gear)), (v) => `${v} gears`],
}

export function prepare({ scouting_calb4201 }) {
  const measures = Object.fromEntries(Object.entries(SKILLS).map(([skill, [measure]]) => [skill, measure]))
  const robots = summarise(scouting_calb4201, 'team', measures)
  const cells = Object.keys(SKILLS).flatMap((skill) => rank(robots, skill).map((d) => ({ team: d.team, skill, rank: d.rank, value: d[skill], robots: robots.length })))
  const average = new Map(summarise(cells, 'team', { mean: (g) => mean(g.map((d) => d.rank)) }).map((d) => [d.team, d.mean]))
  const best = sortBy(robots.map((d) => d.team), (t) => average.get(t)).slice(0, SHOW)
  return best.flatMap((team) => cells.filter((c) => c.team === team).map((c) => ({ ...c, average: average.get(team) })))
}

export function draw(el, rows) {
  const teams = [...new Set(rows.map((d) => d.team))], skills = Object.keys(SKILLS), small = el.clientWidth < 500
  const f = frame(el, { height: 40 + teams.length * 28 + 4, margin: { top: 40, left: 44, right: 60, bottom: 4 } })
  const x = d3.scaleBand(skills, [0, f.w]).padding(0.02), y = d3.scaleBand(teams, [0, f.h]).padding(0.07)
  const color = seq([-PALE, -1]), fill = (d) => (d.value ? color(-d.rank) : C.faint), line = (d) => y(d.team ?? d) + y.bandwidth() / 2 + 4

  rampLegend(f, color, { label: small ? 'Place' : 'Place at the event', format: (v) => (v === -1 ? '1st' : `${fmt.nth(-v)} or lower`) })
  const head = f.g.append('g').attr('text-anchor', 'middle').selectAll('text').data(skills).join('text').attr('transform', (s) => `translate(${x(s) + x.bandwidth() / 2},${small ? -23 : -10})`)
  head.selectAll('tspan').data((s) => (small ? s.split(' ') : [s])).join('tspan').attr('x', 0).attr('dy', (d, i) => i * 13).text((d) => d)
  f.g.append('g').attr('text-anchor', 'end').selectAll('text').data(teams).join('text').attr('x', -9).attr('y', line).text((d) => d)
  f.g.append('text').attr('class', 'soft').attr('x', f.w + 58).attr('y', -10).attr('text-anchor', 'end').text('Average')
  f.g.append('g').attr('text-anchor', 'end').selectAll('text').data(rows.filter((d) => d.skill === skills[0])).join('text').attr('class', 'strong').attr('x', f.w + 58).attr('y', line).text((d) => fmt.one(d.average))

  const cell = f.g.append('g').selectAll('g').data(rows).join('g')
  cell.append('rect').attr('x', (d) => x(d.skill)).attr('y', (d) => y(d.team)).attr('width', x.bandwidth()).attr('height', y.bandwidth()).attr('rx', 2).attr('fill', fill)
  cell.append('text').attr('x', (d) => x(d.skill) + x.bandwidth() / 2).attr('y', line).attr('text-anchor', 'middle').style('fill', (d) => (d.value ? inkOn(fill(d)) : C.ink2)).text((d) => (d.value ? d.rank : '–'))
  tip(cell, (d) => ({ title: `Team ${d.team}`, rows: [[d.skill, d.value ? SKILLS[d.skill][1](d.value) : 'not seen'], ['Place', d.value ? `${d.rank} of ${d.robots}` : 'none']] }))
}

export function takeaway(rows) {
  const best = rows.filter((d) => d.team === rows[0].team), weak = d3.greatest(best.filter((d) => d.value), (d) => d.rank), TOP = 10
  const inTop = (team, skill) => rows.some((d) => d.team === team && d.skill === skill && d.rank <= TOP)
  const both = [...new Set(rows.map((d) => d.team))].filter((t) => inTop(t, 'Teleop gears') && inTop(t, 'Climbs')).length
  return `${best[0].team} is the best all-rounder with an average place of ${fmt.one(best[0].average)}, yet it is only ${fmt.nth(weak.rank)} in ${weak.skill.toLowerCase()}. ${both} of these ${rows.length / best.length} robots ${both === 1 ? 'is' : 'are'} in the top ${TOP} for both teleop gears and climbs.`
}
