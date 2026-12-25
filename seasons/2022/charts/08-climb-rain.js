import { d3, frame, xAxis, swarm, tip, cat, C, fmt } from '../../../lib/vault.js'
import { groupBy, countBy, sortBy } from '../../../lib/data.js'
import { mean, median, kde, boxStats } from '../../../lib/stats.js'

export const meta = {
  id: '2022-08',
  title: 'Do the best climbers score fewer balls?',
  question: 'A high climb takes time. Do robots that reach the top rung pay for it with fewer balls?',
  form: 'Raincloud',
  family: 'distribution',
  data: 'scouting_wildstang.csv',
  scope: 'Newton division 2022, 76 robots, 10 or 11 matches each',
  shape: '[{ team, climb, value, matches }] one row per robot; team is empty for robots below the middle of the event',
  read: 'Robots are grouped by the rung they reached most often; traversal is the highest rung, and a tie counts as the higher one. Each dot below is one robot. The cloud above shows where most of the robots are. '
    + 'The thin box between them holds the middle half of the group and the gap in it is the median, the robot in the middle. Points are teleop balls only, counted by scouts who missed about one ball in ten.',
  adapt: 'Any groups of robots work: drivetrain, starting spot, week. Put your groups in GROUPS and the number in value.',
}

const EVENT = '2022new'
const GROUPS = { 'Traversal': ['traversal'], 'High or mid': ['high', 'mid'], 'Low or none': ['low', 'none', 'failed'] }
const SMOOTH = 2   // points; a larger number gives rounder clouds

export function prepare({ scouting_wildstang }) {
  const robots = [...groupBy(scouting_wildstang.filter((r) => r.event === EVENT), 'team')].map(([team, g]) => {
    const [usual] = d3.greatest(Object.entries(countBy(sortBy(g, 'climb_points', 'desc'), 'climb')), (d) => d[1])   // a tie goes to the higher rung
    return { team, climb: Object.keys(GROUPS).find((k) => GROUPS[k].includes(usual)), value: mean(g.map((r) => r.teleop_cargo_points)), matches: g.length }
  })
  const middle = median(robots.map((d) => d.value))
  return sortBy(robots.map((d) => ({ ...d, team: d.value >= middle ? d.team : null })), 'value', 'desc')
}

const clouds = (rows) => Object.keys(GROUPS).map((name) => { const g = rows.filter((d) => d.climb === name); return { name, g, box: boxStats(g.map((d) => d.value)) } })

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 500, r = small ? 3.5 : 5, groups = clouds(rows), color = cat(Object.keys(GROUPS))
  const CLOUD = 62, BOX = 10, RAIN = 62, line = CLOUD + BOX + RAIN + 12
  const f = frame(el, { height: groups.length * line + 56, margin: { top: 10, left: small ? 86 : 104, right: 18 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.value)], [0, f.w]).nice()
  const shapes = groups.map((d) => { const at = kde(d.g.map((q) => q.value), SMOOTH); return d3.ticks(0, x.domain()[1], 160).map((v) => [v, at(v)]).filter((p) => p[1] > 0.0005) })
  const up = d3.scaleLinear([0, d3.max(shapes.flat(), (p) => p[1])], [0, CLOUD - 6])   // one scale, so the clouds can be compared

  xAxis(f, x, { label: 'Teleop ball points per match', grid: true })
  const row = f.g.append('g').selectAll('g').data(groups).join('g').attr('transform', (d, i) => `translate(0,${i * line + CLOUD})`)
  row.append('path').attr('d', (d, i) => d3.area((p) => x(p[0]), 0, (p) => -up(p[1])).curve(d3.curveMonotoneX)(shapes[i])).attr('fill', (d) => color(d.name))
  row.append('text').attr('class', 'strong').attr('x', -f.margin.left + 2).attr('y', -8).style('font-size', small ? '12px' : '14px').text((d) => d.name)
  row.append('text').attr('class', 'soft').attr('x', -f.margin.left + 2).attr('y', 9).text((d) => `${d.g.length} robots`)

  const box = row.append('g').attr('transform', 'translate(0,3)')
  box.append('line').attr('x1', (d) => x(d.box.low)).attr('x2', (d) => x(d.box.high)).attr('y1', BOX / 2).attr('y2', BOX / 2).attr('stroke', C.ink2).attr('stroke-width', 1.5)
  box.append('rect').attr('x', (d) => x(d.box.q1)).attr('width', (d) => x(d.box.q3) - x(d.box.q1)).attr('height', BOX).attr('rx', 2).attr('fill', C.ink2)
  box.append('rect').attr('x', (d) => x(d.box.median) - 2).attr('y', -1).attr('width', 4).attr('height', BOX + 2).attr('fill', C.surface)
  row.append('text').attr('class', 'strong halo').attr('x', (d) => x(d.box.median)).attr('y', -5).attr('text-anchor', 'middle').style('font-size', '13px').text((d) => fmt.one(d.box.median))

  const dots = row.append('g').attr('transform', `translate(0,${BOX + 8 + RAIN / 2})`).selectAll('circle').data((d) => swarm(d.g, { pos: (q) => x(q.value), r })).join('circle')
    .attr('cx', (d) => x(d.value)).attr('cy', (d) => d.offset).attr('r', r).attr('fill', (d) => color(d.climb)).attr('stroke', C.surface).attr('stroke-width', 1)
  tip(dots, (d) => ({ title: d.team ? `Team ${d.team}` : 'One robot', rows: [['Usual climb', d.climb], ['Teleop ball points', fmt.one(d.value)], ['Matches', d.matches]] }))
}

export function takeaway(rows) {
  const [best, ...others] = clouds(rows), last = others.at(-1), more = best.box.median > last.box.median
  return `${more ? 'No' : 'Yes'}: the middle ${best.name.toLowerCase()} climber scored ${fmt.one(best.box.median)} ball points a match, against ${fmt.one(last.box.median)} for robots that usually stayed low or did not climb.`
    + (more ? ' Good robots are good at both jobs.' : '')
}
