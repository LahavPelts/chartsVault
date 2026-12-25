import { d3, frame, tip, endLabels, cat, C, fmt } from '../../../lib/vault.js'
import { groupBy, top } from '../../../lib/data.js'
import { mean, minMax, percentRanks } from '../../../lib/stats.js'

export const meta = {
  id: '2019-16',
  title: 'What do the best all-rounders have in common?',
  question: 'Which skills do the most complete robots share, and where do they differ?',
  form: 'Parallel coordinates',
  family: 'comparison',
  data: 'scouting_4611_ohcl.csv',
  scope: 'Buckeye Regional 2019, averages of all 60 robots over 90 qualification matches',
  shape: '[{ team, average, Cargo: 4.2, ... }] one row per robot, most complete first; average is its mean height on the axes',
  read: 'Each line is a robot and each upright axis is a skill. The top of an axis is the best robot in that skill, the bottom the lowest value; the real numbers are written at both ends. A line that stays high is good at everything. The coloured robots have the highest average height; the shaded axis is where they are closest to the top together. The sandstorm is the first 15 seconds; opening points are the bonus for driving off the platform in that time. Counted by scouts.',
  adapt: 'List your own columns in SKILLS as [name, value for one match]. Put skills you expect to go together next to each other.',
}

const SHOW = 5, CLIMB = [0, 3, 6, 12], LEAVE = 3
const placed = (r, test) => d3.sum(Object.keys(r).filter((k) => /^(ss|tele)_/.test(k) && test.test(k)), (k) => r[k])
const SKILLS = {
  'Cargo': (r) => placed(r, /cargo/),
  'Opening points': (r) => (r.crossed_line ? LEAVE * r.start_level : 0),
  'Sandstorm pieces': (r) => placed(r, /^ss/),
  'Hatch panels': (r) => placed(r, /hatch/),
  'Upper rocket pieces': (r) => placed(r, /mid|high/),
  'Climb points': (r) => CLIMB[r.climb_level],
}

export function prepare({ scouting_4611_ohcl }) {
  const robots = [...groupBy(scouting_4611_ohcl.filter((r) => r.showed_up), 'team')], names = Object.keys(SKILLS)
  const columns = names.map((n) => robots.map(([, g]) => mean(g.map(SKILLS[n])))), height = columns.map(minMax)
  return top(robots.map(([team], i) => ({ team, average: mean(height.map((c) => c[i])), ...Object.fromEntries(names.map((n, k) => [n, columns[k][i]])) })), Infinity, 'average')
}

const skillsOf = (rows) => Object.keys(rows[0]).filter((k) => k !== 'team' && k !== 'average')
/** Share of the field that each skill's weakest and strongest leader beats. */
const standing = (rows) => skillsOf(rows).map((skill) => { const p = percentRanks(rows.map((d) => d[skill])).slice(0, SHOW); return { skill, low: d3.min(p), high: d3.max(p) } })
const shared = (rows) => d3.greatest(standing(rows), (d) => d.low)

export function draw(el, rows) {
  const skills = skillsOf(rows), narrow = el.clientWidth < 500, lead = rows.slice(0, SHOW), color = cat(lead.map((d) => d.team))
  const f = frame(el, { height: 440, margin: { top: 52, left: narrow ? 22 : 44, right: narrow ? 46 : 62, bottom: 24 } })
  const TOP = 8, x = d3.scalePoint(skills, [0, f.w]), y = Object.fromEntries(skills.map((s) => [s, d3.scaleLinear(d3.extent(rows, (d) => d[s]), [f.h, TOP])]))
  const path = (d) => d3.line()(skills.map((s) => [x(s), y[s](d[s])]))

  const best = shared(rows)
  f.g.append('rect').attr('x', x(best.skill) - 13).attr('width', 26).attr('y', 0).attr('height', d3.max(lead, (d) => y[best.skill](d[best.skill])) + 8).attr('rx', 4).attr('fill', 'var(--q2)')
  const others = f.g.append('g').attr('fill', 'none').selectAll('path').data(rows.slice(SHOW)).join('path').attr('d', path).attr('stroke', C.muted).attr('stroke-width', 1.2).attr('opacity', 0.6)
  const axes = f.g.append('g').selectAll('g').data(skills).join('g').attr('transform', (s) => `translate(${x(s)},0)`)
  axes.append('line').attr('y1', TOP).attr('y2', f.h).attr('stroke', C.ink2)
  axes.append('text').attr('class', 'soft').attr('y', -4).attr('text-anchor', 'middle').text((s) => fmt.one(y[s].domain()[1]))
  axes.append('text').attr('class', 'soft').attr('y', f.h + 16).attr('text-anchor', 'middle').text((s) => fmt.one(y[s].domain()[0]))
  axes.selectAll('text.strong').data((s) => (s.split(' ').length > 2 ? [s.split(' ').slice(0, 2).join(' '), s.split(' ')[2]] : s.split(' ')).slice(0, 2).map((t, i, a) => ({ t: narrow ? t.replace('Upper rocket', 'Upper') : t, up: a.length - 1 - i })))
    .join('text').attr('class', 'strong').attr('y', (d) => -20 - 14 * d.up).attr('text-anchor', 'middle').text((d) => d.t)

  const lines = f.g.append('g').attr('fill', 'none').attr('stroke-linejoin', 'round').selectAll('path').data([...lead].reverse()).join('path').attr('d', path).attr('stroke', (d) => color(d.team)).attr('stroke-width', 2.5)
  const ends = lead.flatMap((d) => skills.map((s) => ({ d, s })))
  f.g.append('g').style('pointer-events', 'none').selectAll('circle').data(ends).join('circle').attr('cx', (p) => x(p.s)).attr('cy', (p) => y[p.s](p.d[p.s])).attr('r', 4).attr('fill', (p) => color(p.d.team)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  endLabels(f, lead, { y: (d) => y[skills.at(-1)](d[skills.at(-1)]), text: (d) => d.team, color: (d) => color(d.team), x: f.w + 4, gap: 14 })
  const content = (d) => ({ title: `Team ${d.team}`, rows: skills.map((s) => [s, fmt.one(d[s])]) })
  tip(others, content, { focus: false })
  tip(lines, content)
}

export function takeaway(rows) {
  const lead = rows.slice(0, SHOW), best = shared(rows), apart = d3.greatest(standing(rows), (d) => d.high - d.low)
  return `The ${lead.length} most complete robots share one skill: all of them beat at least ${fmt.pct(Math.floor(best.low * 100) / 100)} of the field in ${best.skill.toLowerCase()}. They differ most in ${apart.skill.toLowerCase()}, from ${fmt.one(d3.min(lead, (d) => d[apart.skill]))} to ${fmt.one(d3.max(lead, (d) => d[apart.skill]))} a match.`
}
