import { d3, frame, xAxis, legend, tip, C, fmt } from '../../../lib/vault.js'
import { summarise } from '../../../lib/data.js'
import { mean, zScores, kmeans, distance } from '../../../lib/stats.js'

export const meta = {
  id: '2026-13',
  title: 'Which robots are alike in everything?',
  question: 'Which robots have the same mix of skills, when we look at all skills at once?',
  form: 'Andrews curves',
  family: 'relationship',
  data: 'scouting_3128.csv',
  scope: 'Curie division 2026, 124 qualification matches, 73 robots that shot at the hub',
  shape: '[{ team, group, skills: { "Teleop fuel": 190 }, z: [...] }] one row per robot; z holds the skills on one common scale',
  read: 'Every robot is one curve. Its five skills are turned into one wave: each skill sets the height of one part of the wave. The height at one place means nothing by itself. What counts is the distance: curves that run together belong to robots that are alike in all five skills, and curves far apart belong to different robots. The computer sorted the robots into three groups of similar ones (k-means). The black curve is one chosen robot and the dashed one is the robot most like it.',
  adapt: 'Set TEAM to your own number. Put the most important skill first in SKILLS, because the first ones make the slow waves, which are the easiest to see.',
}

const TEAM = 3128
const SKILLS = {
  'Teleop fuel': (r) => r.tele_fuel_scored_est,
  'Auto fuel': (r) => r.auto_fuel_scored_est,
  'Fuel passed': (r) => r.auto_feeds + r.tele_feeds,
  'Seconds defending': (r) => r.defending_seconds,
  'Accuracy, %': (r) => (r.tele_accuracy === null ? null : 100 * r.tele_accuracy),
}
const NAMES = Object.keys(SKILLS), GROUPS = ['Strong scorers', 'Middle group', 'Defenders']
const wave = (z, t) => z[0] / Math.SQRT2 + z[1] * Math.sin(t) + z[2] * Math.cos(t) + z[3] * Math.sin(2 * t) + z[4] * Math.cos(2 * t)

export function prepare({ scouting_3128 }) {
  const averages = (value) => Object.fromEntries(NAMES.map((n) => [n, (g) => mean(g.map(value(n)))]))
  const perMatch = summarise(scouting_3128, ['team', 'match'], averages((n) => SKILLS[n]))   // two scouts on one robot count once
  const robots = summarise(perMatch, 'team', averages((n) => (r) => r[n])).map(({ team, ...skills }) => ({ team, skills }))
    .filter((r) => NAMES.every((n) => Number.isFinite(r.skills[n])))
  const columns = NAMES.map((n) => zScores(robots.map((r) => r.skills[n]))), Z = robots.map((_, i) => columns.map((c) => c[i])), { labels, centers } = kmeans(Z, 3)
  // name the groups by what their centre is best at
  const scorers = d3.greatestIndex(centers, (c) => c[0]), defenders = d3.greatestIndex(centers, (c) => (c === centers[scorers] ? -Infinity : c[3]))
  return robots.map((r, i) => ({ ...r, z: Z[i], group: labels[i] === scorers ? GROUPS[0] : labels[i] === defenders ? GROUPS[2] : GROUPS[1] }))
}

const pair = (rows) => { const me = rows.find((d) => d.team === TEAM); return [me, d3.least(rows.filter((d) => d !== me), (d) => distance(d.z, me.z))] }

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 24, left: 14, right: 48, bottom: 30 } }), color = (g) => [C.s1, C.muted, C.s2][GROUPS.indexOf(g)], ts = d3.range(-Math.PI, Math.PI + 0.01, Math.PI / 60), [me, twin] = pair(rows)
  const x = d3.scaleLinear([-Math.PI, Math.PI], [0, f.w]), y = d3.scaleLinear(d3.extent(rows.flatMap((d) => ts.map((t) => wave(d.z, t)))), [f.h, 0]), line = (d) => d3.line((t) => x(t), (t) => y(wave(d.z, t)))(ts)

  legend(f, GROUPS.map((n) => ({ label: `${n} (${rows.filter((d) => d.group === n).length})`, color: color(n), shape: 'line' })).concat([{ label: String(me.team), color: C.ink, shape: 'line' }, { label: `${twin.team}, most like ${me.team}`, color: C.ink, shape: 'dash' }]))
  xAxis(f, x, { values: [] })
  f.g.append('text').attr('class', 'soft').attr('x', f.w).attr('y', f.h + 18).attr('text-anchor', 'end').text(f.w < 500 ? 'Only the distance between curves counts' : 'Position along the wave (no unit). Only the distance between curves counts.')
  const marks = f.g.append('g').attr('fill', 'none').selectAll('path').data(d3.shuffler(() => 0.5)([...rows])).join('path').attr('d', line).attr('stroke', (d) => color(d.group)).attr('stroke-width', 1.3).attr('opacity', 0.5)
  for (const [d, dash] of [[twin, '7 5'], [me, null]]) {
    f.g.append('path').attr('d', line(d)).attr('fill', 'none').attr('stroke', C.surface).attr('stroke-width', 5).style('pointer-events', 'none')
    f.g.append('path').attr('d', line(d)).attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 2.5).attr('stroke-dasharray', dash).style('pointer-events', 'none')
  }
  // name the scorer whose curve leaves the others furthest behind
  const peak = (d) => d3.greatest(ts, (t) => wave(d.z, t)), far = d3.greatest(rows.filter((d) => d.group === GROUPS[0]), (d) => wave(d.z, peak(d)))
  f.g.append('text').attr('class', 'halo strong').attr('x', x(peak(far))).attr('y', y(wave(far.z, peak(far))) - 7).attr('text-anchor', 'middle').text(far.team)
  tip(marks.attr('pointer-events', 'stroke'), (d) => ({ title: `${d.team}: ${d.group.toLowerCase()}`, rows: NAMES.map((n) => [n, fmt.int(d.skills[n])]) }))
}

export function takeaway(rows) {
  const [me, twin] = pair(rows), n = 'Teleop fuel', of = (g) => rows.filter((d) => d.group === g), avg = (g) => fmt.int(mean(of(g).map((d) => d.skills[n])))
  return `${twin.team} is the robot most like ${me.team}: ${fmt.int(twin.skills[n])} and ${fmt.int(me.skills[n])} teleop fuel a match, with a similar mix of the rest. The ${of(GROUPS[0]).length} strong scorers average ${avg(GROUPS[0])}, the ${of(GROUPS[1]).length} robots of the middle group ${avg(GROUPS[1])}.`
}
