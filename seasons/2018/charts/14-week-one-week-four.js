import { d3, frame, xAxis, yAxis, legend, tip, roomFor, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { sum } from '../../../lib/stats.js'

export const meta = {
  id: '2018-14',
  title: 'Did teams improve between week 1 and week 4?',
  question: 'Do teams that play a second event place more cubes than at their first?',
  form: 'Dumbbell chart',
  family: 'comparison',
  data: 'scouting_spartronics4915.csv',
  scope: 'Teams at both Mount Vernon (week 1) and Glacier Peak (week 4) 2018, 7 to 14 matches each, teleop cubes, scouted by people',
  shape: '[{ label, before, after, change }] one row per team, biggest gain first',
  read: 'Each line joins one team’s average at two events: grey dot first, coloured dot later. A long line to the right is a big step up. Teams that placed fewer cubes at the second event are shown without a number.',
  adapt: 'Works for any before and after: two events, two halves, old and new robot. Change FIRST, SECOND and CUBES.',
}

const FIRST = { event: '2018wamou', label: 'Mount Vernon, week 1' }
const SECOND = { event: '2018wasno', label: 'Glacier Peak, week 4' }
const CUBES = ['cubes_own_switch', 'cubes_opp_switch', 'cubes_exchange', 'cubes_scale']

export function prepare({ scouting_spartronics4915: scouting }) {
  const clean = scouting.filter((r) => r.on_schedule === 1 && r.entry === 1)
  // scouts left a box empty when they saw no cube, so an empty cell counts as zero
  const perMatch = (event) => new Map([...groupBy(clean.filter((r) => r.event === event), 'team')].map(([team, g]) => [team, { cubes: sum(CUBES.flatMap((c) => g.map((r) => r[c]))) / g.length, n: g.length }]))
  const before = perMatch(FIRST.event), after = perMatch(SECOND.event)
  const both = [...before.keys()].filter((team) => after.has(team)).map((team) => {
    const a = before.get(team), b = after.get(team), change = b.cubes - a.cubes
    return { label: change >= 0 ? String(team) : '–', before: a.cubes, after: b.cubes, change, matchesBefore: a.n, matchesAfter: b.n }
  })
  return sortBy(both, 'change', 'desc')
}

export function draw(el, rows) {
  const f = frame(el, { height: rows.length * 21 + 50, margin: { top: 4, right: 44, left: roomFor(rows.map((d) => d.label)) } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => Math.max(d.before, d.after))], [0, f.w]).nice(), y = d3.scaleBand(d3.range(rows.length), [0, f.h])
  const mid = (d, i) => y(i) + y.bandwidth() / 2

  legend(f, [{ label: FIRST.label, color: C.muted, shape: 'dot' }, { label: SECOND.label, color: C.s1, shape: 'dot' }])
  xAxis(f, x, { label: 'Cubes placed per match', grid: true })
  yAxis(f, y, { format: (i) => rows[i].label })
  const row = f.g.append('g').selectAll('g').data(rows).join('g')
  row.append('rect').attr('y', (d, i) => y(i)).attr('width', f.w).attr('height', y.bandwidth()).attr('fill', 'transparent')
  row.append('line').attr('x1', (d) => x(d.before)).attr('x2', (d) => x(d.after)).attr('y1', mid).attr('y2', mid).attr('stroke', (d) => (d.change >= 0 ? C.s1 : C.muted)).attr('stroke-width', 3).attr('stroke-opacity', 0.45)
  row.append('circle').attr('cx', (d) => x(d.before)).attr('cy', mid).attr('r', 5).attr('fill', C.muted).attr('stroke', C.surface).attr('stroke-width', 1.5)
  row.append('circle').attr('cx', (d) => x(d.after)).attr('cy', mid).attr('r', 6).attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 1.5)
  row.append('text').attr('class', 'soft').attr('x', (d) => x(Math.max(d.before, d.after)) + 11).attr('y', (d, i) => mid(d, i) + 4).text((d) => fmt.signed(d.change))
  tip(row, (d) => ({ title: d.change >= 0 ? `Team ${d.label}` : 'One team', rows: [[FIRST.label, `${fmt.one(d.before)} in ${d.matchesBefore} matches`, C.muted], [SECOND.label, `${fmt.one(d.after)} in ${d.matchesAfter} matches`, C.s1], ['Change', fmt.signed(d.change)]] }))
}

export function takeaway(rows) {
  const up = rows.filter((d) => d.change > 0).length, best = rows[0], average = d3.mean(rows, (d) => d.after) / d3.mean(rows, (d) => d.before) - 1
  return `${up} of ${rows.length} teams placed more cubes at the second event, and the average ${average < 0 ? 'fell' : 'rose'} ${fmt.pct(Math.abs(average))}. ${best.label} improved most, from ${fmt.one(best.before)} to ${fmt.one(best.after)} cubes a match.`
}
