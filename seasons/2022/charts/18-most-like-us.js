import { d3, frame, xAxis, refLine, choose, memory, bar, tip, C, fmt } from '../../../lib/vault.js'
import { summarise } from '../../../lib/data.js'
import { distance, mean, sum, zScores } from '../../../lib/stats.js'

export const meta = {
  id: '2022-18',
  title: 'Who plays most like the robot we want?',
  question: 'If the robot at the top of our pick list is gone, which robots are closest to it?',
  form: 'Similarity ranking',
  family: 'relationship',
  data: 'scouting_wildstang.csv',
  scope: 'Newton division 2022, all 76 robots, 127 qualification matches',
  shape: '[{ team, "auto points": 9.6, accuracy: 0.86, ... }] one row per robot, one column per skill',
  read: 'Pick a robot. A short bar means another robot plays almost the same way: the bar adds up the differences in six skills, each measured in normal steps (standard deviations) so all count the same. The words name the skill where the two differ most, as an average per match: −2.2 auto points means 2.2 fewer than the robot we want. Counted by scouts.',
  adapt: 'List your own skills in SKILLS and set START to your first pick. Only compare robots from the same event.',
}

const EVENT = '2022new'
const START = 2122
const SHOW = 10
const add = (g, columns) => sum(g.flatMap((r) => columns.map((c) => r[c])))
const SKILLS = {
  'auto points': (g) => mean(g.map((r) => r.auto_cargo_points)),
  'upper hub balls': (g) => mean(g.map((r) => r.teleop_high_made)),
  'lower hub balls': (g) => mean(g.map((r) => r.teleop_low_made)),
  'climb points': (g) => mean(g.map((r) => r.climb_points)),
  accuracy: (g) => { const made = add(g, ['teleop_high_made', 'teleop_low_made']); return made / (made + add(g, ['teleop_high_missed', 'teleop_low_missed'])) },
  'matches on defence': (g) => mean(g.map((r) => r.played_defense)),
}
const SHARES = ['accuracy', 'matches on defence']
const write = (skill, v, signed) => (SHARES.includes(skill) ? `${signed ? fmt.signed(100 * v, 0) : fmt.int(100 * v)}%` : signed ? fmt.signed(v) : fmt.one(v))

export function prepare({ scouting_wildstang }) {
  return d3.sort(summarise(scouting_wildstang.filter((r) => r.event === EVENT), 'team', SKILLS), (d) => d.team)
}

/** Every other robot with its distance to `team`, closest first. */
function closest(rows, team) {
  const skills = Object.keys(rows[0]).slice(1), z = skills.map((s) => zScores(rows.map((r) => r[s]))), at = rows.findIndex((r) => r.team === team)
  const steps = (i) => skills.map((_, k) => z[k][i])
  return d3.sort(rows.map((r, i) => {
    const k = d3.greatest(d3.range(skills.length), (j) => Math.abs(z[j][i] - z[j][at]))
    return { team: r.team, value: distance(steps(i), steps(at)), skill: skills[k], differs: r[skills[k]] - rows[at][skills[k]] }
  }).filter((d) => d.team !== team), (d) => d.value)
}

export function draw(el, rows, ctx) {
  const state = memory(el, { team: START }), all = closest(rows, state.team), near = all.slice(0, SHOW), us = rows.find((r) => r.team === state.team)
  const f = frame(el, { height: 440, margin: { top: 22, left: 46 } }), narrow = f.w < 500
  choose(f, { label: 'The robot we want', options: rows.map((r) => r.team), value: state.team }, (team) => { state.team = team; draw(el, rows, ctx) })
  const usual = mean(all.map((d) => d.value)), x = d3.scaleLinear([0, Math.max(usual, near.at(-1).value) * (narrow ? 1.02 : 1.2)], [0, f.w]), y = d3.scaleBand(near.map((d) => d.team), [0, f.h]).padding(narrow ? 0.12 : 0.3)
  const thick = Math.min(narrow ? 13 : 22, y.bandwidth()), top = (d) => y(d.team) + (narrow ? 0 : (y.bandwidth() - thick) / 2)

  xAxis(f, x, { label: 'Distance (0 = plays exactly the same)', grid: true })
  const marks = f.g.append('g').selectAll('path').data(near).join('path').attr('d', (d) => bar(0, top(d), x(d.value), thick)).attr('fill', (d, i) => (i ? C.muted : C.s1))
  f.g.append('g').selectAll('text').data(near).join('text').attr('class', 'strong').attr('x', -8).attr('y', (d) => top(d) + thick / 2 + 4).attr('text-anchor', 'end').text((d) => d.team)
  f.g.append('g').selectAll('text').data(near).join('text').attr('class', 'halo').attr('x', (d) => (narrow ? 2 : x(d.value) + 8)).attr('y', (d) => top(d) + (narrow ? thick + 12 : thick / 2 + 4))
    .text((d) => `${write(d.skill, d.differs, true)} ${d.skill}`)
  refLine(f, { x: usual, scale: x, label: 'average of all', anchor: narrow ? 'end' : 'start' }).select('text').attr('y', -8)
  tip(marks, (d) => {
    const other = rows.find((r) => r.team === d.team)
    return { title: `${d.team} next to ${us.team}`, rows: Object.keys(us).slice(1).map((s) => [s[0].toUpperCase() + s.slice(1), `${write(s, other[s])} / ${write(s, us[s])}`]) }
  })
}

export function takeaway(rows) {
  const all = closest(rows, START), [first] = all, value = (team) => write(first.skill, rows.find((r) => r.team === team)[first.skill])
  return `${first.team} plays most like ${START}: only ${fmt.one(first.value)} away, while the average distance of all robots is ${fmt.one(mean(all.map((d) => d.value)))}. The two differ most in ${first.skill}: ${value(first.team)} for ${first.team}, ${value(START)} for ${START}.`
}
