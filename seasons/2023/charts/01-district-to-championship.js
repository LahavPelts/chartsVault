import { d3, frame, legend, spread, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy, uniqueBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2023-01',
  title: 'Who stepped up for the championship?',
  question: 'Which robots scored more at the district championship than at their district events before it?',
  form: 'Slopegraph',
  family: 'comparison',
  data: 'scouting_phoenix5654.csv',
  scope: 'Israel 2023: three district events, then the district championship, 45 robots',
  shape: '[{ team, before, after, change, matchesBefore, matchesAfter }] one row per robot, biggest rise first',
  read: 'Each line is one robot. The left end is its average number of cones and cubes per match at the district events, the right end is the same number at the championship. A line that climbs is a robot that got better. Steeper means a bigger change. Point at a line to see the number of matches: a few robots have only 4 to 6 before the championship, so their start is less certain. Pieces were counted by scouts, who missed about 1 in 15.',
  adapt: 'Works for any two moments: week 1 and week 5, or qualification and playoffs. Name the later event in FINAL and change pieces() to your own measure.',
}

const FINAL = '2023iscmp'
const SHOW = 5   // how many risers get a name
const pieces = (r) => r.auto_pieces + r.tele_pieces
const played = (r) => r.team_matches_schedule !== 0 && r.role !== 'no_show'
const report = (r) => (r.match ? `${r.event} ${r.match} ${r.team}` : r)   // some robots were scouted twice in one match, the last report counts

export function prepare({ scouting_phoenix5654 }) {
  const rows = [...groupBy(uniqueBy(scouting_phoenix5654.filter(played), report, 'last'), 'team')].map(([team, g]) => {
    const early = g.filter((r) => r.event !== FINAL), late = g.filter((r) => r.event === FINAL)
    const before = mean(early.map(pieces)), after = mean(late.map(pieces))
    return { team, before, after, change: after - before, matchesBefore: early.length, matchesAfter: late.length }
  })
  return sortBy(rows.filter((d) => d.matchesBefore && d.matchesAfter), 'change', 'desc')
}

export function draw(el, rows) {
  const f = frame(el, { height: 520, margin: { top: 44, bottom: 14, left: 92, right: 92 } }), narrow = f.w < 400
  const y = d3.scaleLinear([0, d3.max(rows, (d) => Math.max(d.before, d.after))], [f.h, 0])
  const kind = (d) => (rows.indexOf(d) < SHOW ? 'top' : d.change > 0 ? 'up' : 'down')
  const color = { top: C.s1, up: C.muted, down: C.s2 }, count = (k) => rows.filter((d) => kind(d) === k).length

  legend(f, [
    { label: `${SHOW} biggest risers`, color: color.top, shape: 'line' },
    { label: `${count('up')} others scored more`, color: color.up, shape: 'line' },
    { label: `${count('down')} scored the same or less`, color: color.down, shape: 'line' },
  ])
  f.g.append('g').selectAll('line').data([0, f.w]).join('line').attr('x1', (d) => d).attr('x2', (d) => d).attr('y2', f.h).attr('stroke', C.axis)
  const head = f.g.append('g').selectAll('text').data([['District events', 0], ['Championship', f.w]]).join('text')
    .attr('x', ([, x]) => x).attr('text-anchor', 'middle')
  head.append('tspan').attr('class', 'strong').style('font-weight', 650).style('font-size', '13px').attr('x', ([, x]) => x).attr('y', -28).text(([name]) => name)
  head.append('tspan').attr('x', ([, x]) => x).attr('y', -13).style('fill', C.ink2).text('pieces per match')

  const order = d3.sort(rows, (d) => ['up', 'down', 'top'].indexOf(kind(d)))   // named lines are drawn last, on top
  const marks = f.g.append('g').selectAll('g').data(order).join('g')
  marks.append('line').attr('x2', f.w).attr('y1', (d) => y(d.before)).attr('y2', (d) => y(d.after)).attr('stroke', 'transparent').attr('stroke-width', 9)
  marks.append('line').attr('x2', f.w).attr('y1', (d) => y(d.before)).attr('y2', (d) => y(d.after))
    .attr('stroke', (d) => color[kind(d)]).attr('stroke-width', (d) => (kind(d) === 'top' ? 3 : 1.5)).attr('opacity', (d) => (kind(d) === 'up' ? 0.75 : 1))
  for (const [side, x] of [['before', 0], ['after', f.w]]) {
    marks.append('circle').attr('cx', x).attr('cy', (d) => y(d[side])).attr('r', (d) => (kind(d) === 'top' ? 5 : 3)).attr('fill', (d) => color[kind(d)]).attr('stroke', C.surface).attr('stroke-width', 1.5)
    const names = f.g.append('g').selectAll('text').data(spread(rows.slice(0, SHOW), { pos: (d) => y(d[side]), gap: 15, min: 4, max: f.h })).join('text')
      .attr('x', x + (side === 'before' ? -11 : 11)).attr('y', (d) => d.at + 4).attr('text-anchor', side === 'before' ? 'end' : 'start').style('font-size', '12px')
    names.append('tspan').style('font-weight', 650).text((d) => d.team)
    names.append('tspan').attr('dx', 6).text((d) => fmt.one(d[side]))
    if (side === 'after' && !narrow) names.append('tspan').attr('dx', 6).style('fill', C.ink2).text((d) => fmt.signed(d.change))
  }
  tip(marks, (d) => ({ title: `Team ${d.team}`, rows: [['District events', `${fmt.one(d.before)} in ${d.matchesBefore} matches`], ['Championship', `${fmt.one(d.after)} in ${d.matchesAfter} matches`], ['Change', fmt.signed(d.change)]] }))
}

export function takeaway(rows) {
  const best = rows[0], up = rows.filter((d) => d.change > 0).length, before = mean(rows.map((d) => d.before)), after = mean(rows.map((d) => d.after))
  return `${up} of ${rows.length} robots scored more at the championship, and the average robot went from ${fmt.one(before)} to ${fmt.one(after)} pieces a match. ${best.team} rose the most, by ${fmt.one(best.change)} pieces to ${fmt.one(best.after)}.`
}
