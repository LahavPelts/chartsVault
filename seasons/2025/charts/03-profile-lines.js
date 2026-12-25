import { d3, frame, xAxis, yAxis, refLine, choose, memory, legend, tip, roomFor, C, fmt } from '../../../lib/vault.js'
import { summarise, sortBy } from '../../../lib/data.js'
import { mean, percentRanks } from '../../../lib/stats.js'

export const meta = {
  id: '2025-03',
  title: 'Where is this robot better than most?',
  question: 'For every job on the field, how many robots at the event does this one beat?',
  form: 'Profile lines',
  family: 'comparison',
  data: 'scouting_spartronics.csv',
  scope: 'Pacific Northwest district championship 2025, 50 robots scouted in matches 1 to 85',
  shape: '[{ team, coral, skills: { "Auto coral": { value, percentile, matches } } }] one row per robot, most coral first',
  read: 'Follow a line from top to bottom. A point far to the right means the robot beats most of the event at that job; the dashed line is the robot in the middle. 90% means better than nine robots out of ten. Two robots with the same number share one place in the middle, so a robot that never does a job does not sit at zero when others never do it either. Climbs were written down in only 4 to 11 matches per robot, so read that row with care. Scouts counted the pieces and saw most coral, but only about half of the algae in the net, because human players throw some of them.',
  adapt: 'Put your scouting columns in SKILLS. More is always better here, so turn a bad thing around first (100% minus missed shots).',
}

const EVENT = '2025pncmp'
const START = [9450, 1778]
const CHOICES = 30   // the robots with the most coral are in the menus
const zero = (column) => (r) => r[column] ?? 0   // on this form an empty count means none
const SKILLS = {
  'Auto coral': (r) => r.auto_coral,
  'Coral on L4': zero('tele_coral_l4'),
  'Coral on L3': zero('tele_coral_l3'),
  'Coral on L2': zero('tele_coral_l2'),
  'Coral on L1': zero('tele_coral_l1'),
  'Algae in the net': zero('tele_algae_net'),
  'Algae in the processor': zero('tele_algae_processor'),
  'Deep climb': (r) => (r.climb === null ? null : +(r.climb === 'deep')),
}

export function prepare({ scouting_spartronics }) {
  const names = Object.keys(SKILLS), sheets = scouting_spartronics.filter((r) => r.event === EVENT)
  // two scouts often watched the same robot: average their sheets first, then the matches
  const matches = summarise(sheets, ['team', 'match'], { coral: (g) => mean(g.map((r) => r.auto_coral + r.tele_coral)), ...Object.fromEntries(names.map((n) => [n, (g) => mean(g.map(SKILLS[n]))])) })
  const robots = summarise(matches, 'team', {
    coral: (g) => mean(g.map((r) => r.coral)),
    values: (g) => names.map((n) => mean(g.map((r) => r[n]))),
    counts: (g) => names.map((n) => g.filter((r) => Number.isFinite(r[n])).length),
  })
  const places = names.map((n, i) => percentRanks(robots.map((d) => d.values[i])))
  return sortBy(robots.map((d, j) => ({ team: d.team, coral: d.coral, skills: Object.fromEntries(names.map((n, i) => [n, { value: d.values[i], percentile: places[i][j], matches: d.counts[i] }])) })), 'coral', 'desc')
}

const show = (skill, v) => (skill === 'Deep climb' ? fmt.pct(v) : fmt.one(v))

export function draw(el, rows, ctx) {
  const state = memory(el, { teams: START.filter((t) => rows.some((d) => d.team === t)) })
  const picked = state.teams.map((t) => rows.find((d) => d.team === t)), names = Object.keys(rows[0].skills), colors = [C.s1, C.s2]
  const wide = el.clientWidth > 500
  const f = frame(el, { height: 420, margin: { top: 30, left: roomFor(names), right: wide ? 130 : 16 } })
  const menu = d3.sort(rows.slice(0, CHOICES).map((d) => d.team))
  picked.forEach((d, i) => choose(f, { label: i ? 'with' : 'Compare', options: menu, value: d.team }, (v) => { state.teams[i] = v; draw(el, rows, ctx) }))
  if (!wide) legend(f, picked.map((d, i) => ({ label: String(d.team), color: colors[i], shape: 'line' })))

  const x = d3.scaleLinear([0, 1], [0, f.w]), y = d3.scalePoint(names, [0, f.h]).padding(0.4)
  xAxis(f, x, { label: 'Share of robots it beats', format: fmt.pct, grid: true, values: [0, 0.25, 0.5, 0.75, 1] })
  yAxis(f, y, { grid: true })
  refLine(f, { x: 0.5, scale: x })
  f.g.append('text').attr('class', 'soft').attr('x', x(0.5)).attr('y', -7).attr('text-anchor', 'middle').text('middle robot')

  picked.forEach((d, i) => {
    const points = names.map((skill) => ({ team: d.team, skill, ...d.skills[skill] }))
    f.g.append('path').attr('d', d3.line((p) => x(p.percentile), (p) => y(p.skill))(points)).attr('fill', 'none').attr('stroke', colors[i]).attr('stroke-width', 2)
    const dots = f.g.append('g').selectAll('circle').data(points).join('circle').attr('cx', (p) => x(p.percentile)).attr('cy', (p) => y(p.skill))
      .attr('r', 5.5).attr('fill', colors[i]).attr('stroke', C.surface).attr('stroke-width', 1.5)
    tip(dots, (p) => ({
      title: `${p.team}, ${p.skill.toLowerCase()}`,
      rows: [['Average per match', show(p.skill, p.value)], ['Beats', `${fmt.pct(p.percentile)} of robots`], ['Matches counted', p.matches]],
    }))
    if (!wide) return
    const column = f.g.append('g').attr('text-anchor', 'end')   // the real numbers behind the line
    column.append('circle').attr('cx', f.w + 28 + i * 52).attr('cy', -11).attr('r', 4).attr('fill', colors[i])
    column.append('text').attr('class', 'strong').attr('x', f.w + 66 + i * 52).attr('y', -7).text(d.team)
    column.selectAll('text.value').data(points).join('text').attr('x', f.w + 66 + i * 52).attr('y', (p) => y(p.skill) + 4).text((p) => show(p.skill, p.value))
  })
  if (wide) f.g.append('text').attr('class', 'axis-label soft').attr('x', f.w + 118).attr('y', f.h + 18).attr('text-anchor', 'end').text('per match')
}

export function takeaway(rows) {
  const [a, b] = START.map((t) => rows.find((d) => d.team === t)), names = Object.keys(a.skills)
  const above = names.filter((n) => a.skills[n].percentile > 0.5), gap = (n) => a.skills[n].percentile - b.skills[n].percentile
  const most = d3.greatest(names, (n) => Math.abs(gap(n))), [hi, lo] = gap(most) > 0 ? [a, b] : [b, a]
  const amount = (d) => (most === 'Deep climb' ? `${show(most, d.skills[most].value)} of ${d.skills[most].matches} recorded matches` : `${show(most, d.skills[most].value)} a match`)
  return `${a.team} is above the middle robot in ${above.length} of ${names.length} jobs. It differs most from ${b.team} in ${most.toLowerCase()}: ${amount(hi)} for ${hi.team}, ${amount(lo)} for ${lo.team}.`
}
