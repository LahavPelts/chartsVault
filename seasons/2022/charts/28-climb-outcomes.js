import { d3, frame, xAxis, legend, bar, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2022-28',
  title: 'Which robots reach the top rungs every time?',
  question: 'How often do the best climbers get to the high or traversal rung, and what happens in the other matches?',
  form: 'Diverging outcome bars',
  family: 'composition',
  data: 'scouting_wildstang.csv',
  scope: 'Newton division 2022, the 16 best climbers and all 76 robots together, 127 qualification matches',
  shape: '[{ team, matches, points, shares: { traversal: 0.9, ... } }] one row per robot, plus one for all robots',
  read: 'Each bar is all matches of one robot, 10 or 11 for most. The part to the right of the line is matches that ended on one of the two top rungs: traversal (15 points) or high (10). '
    + 'The part to the left is matches that ended lower: on the mid or low rung (6 or 4 points), after a failed try, or without a try. Counted by scouts.',
  adapt: 'Works for any outcome with good and less good results. List them in GOOD and OTHER, starting from the middle.',
}

const EVENT = '2022new', SHOW = 16
const GOOD = [{ key: 'traversal', label: 'Traversal', color: C.s1 }, { key: 'high', label: 'High', color: 'var(--q4)' }]
const OTHER = [{ key: 'lower', label: 'Mid or low', color: 'var(--o3)' }, { key: 'failed', label: 'Tried and failed', color: 'var(--o6)' }, { key: 'none', label: 'No try', color: C.muted }]
const outcome = (climb) => (climb === 'mid' || climb === 'low' ? 'lower' : climb)

export function prepare({ scouting_wildstang }) {
  const event = scouting_wildstang.filter((r) => r.event === EVENT && r.climb)
  const row = (team, g) => ({ team, matches: g.length, points: mean(g.map((r) => r.climb_points)), shares: Object.fromEntries([...GOOD, ...OTHER].map(({ key }) => [key, g.filter((r) => outcome(r.climb) === key).length / g.length])) })
  const best = [...groupBy(event, 'team')].map(([team, g]) => row(team, g)).sort((a, b) => b.points - a.points || reached(b) - reached(a)).slice(0, SHOW)
  return [...d3.sort(best, (d) => -reached(d), (d) => -d.points), row('All robots', event)]
}

const total = (list) => (d) => d3.sum(list, (o) => d.shares[o.key])
const reached = (d) => +total(GOOD)(d).toFixed(6)

export function draw(el, rows) {
  const line = 23, gap = 14, narrow = el.clientWidth < 500
  const f = frame(el, { height: rows.length * line + gap + 68, margin: { top: 26, left: 66, right: 18 } })
  const x = d3.scaleLinear([-d3.max(rows, total(OTHER)) - 0.02, 1], [0, f.w]), y = (d) => rows.indexOf(d) * line + (d === rows.at(-1) ? gap : 0), thick = 16
  const blocks = rows.flatMap((d) => [[GOOD, 1], [OTHER, -1]].flatMap(([list, side]) => {
    let at = 0
    const parts = list.filter((o) => d.shares[o.key] > 0).map((o) => { const from = at; at += d.shares[o.key]; return { d, o, side, from, to: at } })
    return parts.map((p, i) => ({ ...p, end: i === parts.length - 1 }))
  }))

  legend(f, [...GOOD, ...OTHER])
  xAxis(f, x, { label: 'Share of matches', values: d3.range(-1, 1.01, narrow ? 0.5 : 0.25).filter((v) => v >= x.domain()[0]), format: (v) => fmt.pct(Math.abs(v)), grid: true })
  const marks = f.g.append('g').selectAll('path').data(blocks).join('path').attr('fill', (b) => b.o.color).attr('d', (b) => {
    const x0 = x(b.side > 0 ? b.from : -b.to), x1 = x(b.side > 0 ? b.to : -b.from)
    return bar(x0 + 1, y(b.d) + 3, x1 - x0 - 2, thick, b.side > 0 ? 'right' : 'left', b.end ? 3 : 0)
  })
  f.g.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y2', f.h).attr('stroke', C.ink).attr('stroke-width', 1.5)
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong').attr('x', -8).attr('y', (d) => y(d) + 15).attr('text-anchor', 'end').text((d) => d.team)
  f.g.append('text').attr('class', 'soft').attr('x', x(0) - 8).attr('y', -9).attr('text-anchor', 'end').text('← ended lower')
  f.g.append('text').attr('class', 'soft').attr('x', x(0) + 8).attr('y', -9).text('reached a top rung →')
  tip(marks, ({ d }) => ({ title: `${d.team}, ${fmt.int(d.matches)} ${d.team === rows.at(-1).team ? 'climb results' : 'matches'}`, rows: [...GOOD, ...OTHER].map((o) => [o.label, fmt.pct(d.shares[o.key]), o.color]).concat([['Climb points per match', fmt.one(d.points)]]) }))
}

export function takeaway(rows) {
  const robots = rows.slice(0, -1), all = rows.at(-1), always = robots.filter((d) => reached(d) === 1), top = robots.filter((d) => d.shares.traversal === 1).map((d) => d.team)
  const names = top.length ? ` ${top.join(' and ')} reached the traversal rung in every match.` : ''
  return `${always.length} of these ${robots.length} robots ended every match on one of the two top rungs.${names} All robots together got there in ${fmt.pct(reached(all))} of their matches, and ${fmt.pct(all.shares.failed)} ended with a failed try.`
}
