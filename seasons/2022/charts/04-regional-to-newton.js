import { d3, frame, xAxis, yAxis, legend, tip, roomFor, C, fmt } from '../../../lib/vault.js'
import { groupBy, top, sortBy, uniqueBy } from '../../../lib/data.js'

export const meta = {
  id: '2022-04',
  title: 'How much did the best Newton robots improve?',
  question: 'How much better did the strongest championship robots get after their first event?',
  form: 'Arrow plot',
  family: 'comparison',
  data: ['epa_history.csv', 'events.csv', 'teams.csv'],
  scope: 'Newton division 2022, the 16 robots with the highest rating at the end of it',
  shape: '[{ team, name, from, to, gain, first, matches }] one row per robot, biggest gain first; first is the name of its first event, matches is how many it played in between',
  read: 'Each arrow starts at the robot’s rating after its first event of the season and ends at its rating after Newton. The rating is EPA: how many points the robot adds to its alliance in one match. '
    + 'EPA changes a little after every match and still remembers last year in the first weeks, so part of a long arrow is the rating catching up.',
  adapt: 'Any before and after works: week 1 and week 5, or before and after a new mechanism. Change EVENT and the two ratings in prepare().',
}

const EVENT = '2022new', SHOW = 16

export function prepare({ epa_history, events, teams }) {
  const names = new Map(uniqueBy(teams, 'team').map((t) => [t.team, t.name])), eventName = new Map(events.map((e) => [e.event, e.name]))
  const robots = [...groupBy(epa_history, 'team')].flatMap(([team, all]) => {
    const played = sortBy(all, 'seq'), first = played[0].event
    const before = played.findLast((r) => r.event === first), after = played.findLast((r) => r.event === EVENT)
    return after && first !== EVENT ? [{ team, name: names.get(team), from: before.epa, to: after.epa, gain: after.epa - before.epa, first: eventName.get(first), matches: after.seq - before.seq }] : []
  })
  return top(top(robots, SHOW, 'to'), SHOW, 'gain')
}

export function draw(el, rows) {
  const f = frame(el, { height: 26 + rows.length * 27 + 42, margin: { top: 26, left: roomFor(rows.map((d) => d.team), { size: 12 }), right: 46 } })
  const x = d3.scaleLinear(d3.extent(rows.flatMap((d) => [d.from, d.to])), [0, f.w]).nice(), y = d3.scalePoint(rows.map((d) => d.team), [0, f.h]).padding(0.5)
  const color = (d) => (d.gain > 0 ? C.s1 : C.muted), side = (d) => Math.sign(d.gain) || 1, head = (d) => Math.min(11, Math.abs(x(d.to) - x(d.from)))

  legend(f, [{ label: 'After the first event', color: C.ink2, shape: 'ring' }, { label: 'After Newton (arrow head)', color: C.s1, shape: 'line' }])
  xAxis(f, x, { label: 'Points a robot adds per match (EPA)', grid: true })
  yAxis(f, y, { grid: false }).selectAll('text').style('font-size', '12px').style('fill', C.ink)
  const arrows = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(0,${y(d.team)})`)
  arrows.append('rect').attr('x', (d) => x(Math.min(d.from, d.to)) - 6).attr('y', -12).attr('width', (d) => Math.abs(x(d.to) - x(d.from)) + 12).attr('height', 24).attr('fill', 'transparent')
  arrows.append('line').attr('x1', (d) => x(d.from)).attr('x2', (d) => x(d.to) - head(d) * 0.6 * side(d)).attr('stroke', color).attr('stroke-width', 3)
  arrows.append('path').attr('fill', color).attr('d', (d) => `M${x(d.to)},0l${-head(d) * side(d)},-6.5v13z`)
  arrows.insert('circle', 'path').attr('cx', (d) => x(d.from)).attr('r', 4.5).attr('fill', C.surface).attr('stroke', C.ink2).attr('stroke-width', 2)
  arrows.append('text').attr('class', 'strong').attr('x', (d) => x(Math.max(d.from, d.to)) + 8).attr('y', 4).style('font-size', '12px').text((d) => fmt.signed(d.gain))
  tip(arrows, (d) => ({ title: `${d.team} ${d.name}`, rows: [[d.first, fmt.one(d.from)], ['After Newton', fmt.one(d.to)], ['Change', fmt.signed(d.gain)], ['Matches in between', d.matches]] }))
}

export function takeaway(rows) {
  const most = rows[0], best = d3.greatest(rows, (d) => d.to), early = d3.greatest(rows, (d) => d.from)
  const start = `${most.team} grew the most: from ${fmt.one(most.from)} to ${fmt.one(most.to)} points a match.`
  if (best === most) return `${start} It also ended with the highest rating of all.`
  const end = `${start} ${best.team} ended highest at ${fmt.one(best.to)}, up from ${fmt.one(best.from)}.`
  return early === best || early === most ? end : `${end} ${early.team} started highest of these robots, at ${fmt.one(early.from)}, and changed by ${fmt.signed(early.gain)}.`
}
