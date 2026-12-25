import { d3, frame, xAxis, refLine, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { mean, variance, shrink } from '../../../lib/stats.js'

export const meta = {
  id: '2020-35',
  title: 'What should we believe after three matches?',
  question: 'Is a robot’s average after three matches a good guess for the rest of the event, or should we pull it toward the middle?',
  form: 'Shrinkage arrows',
  family: 'prediction',
  data: 'scouting_6328_chezy2021.csv',
  scope: 'Chezy Champs, an off-season event in 2021: 39 robots, power cells per match',
  shape: '[{ team, early, belief, later, middle, weight }] one row per robot, best start first',
  read: 'One line per robot. The ring is its average after three matches. The arrow pulls that number a little toward the average of all robots, because a very good or very bad start is partly luck. The orange dot is what the robot really scored on average in the rest of its matches. How hard to pull is calculated from the first three matches only: the more robots jump up and down, the harder.',
  adapt: 'Works for any number per match. Change value() and EARLY (at least 2). The gain depends on the number: for scouted points per match it was almost nothing at this event.',
}

const EARLY = 3, NAMED = 10
const value = (r) => r.cells

export function prepare({ scouting_6328_chezy2021 }) {
  const robots = [...groupBy(scouting_6328_chezy2021, 'team')].map(([team, g]) => {
    const all = sortBy(g, 'match_number').map(value)
    return { team, start: all.slice(0, EARLY), later: mean(all.slice(EARLY)) }
  })
  const middle = mean(robots.flatMap((d) => d.start)), luck = mean(robots.map((d) => variance(d.start)))
  const real = variance(robots.map((d) => mean(d.start))) - luck / EARLY   // spread between robots that is not luck
  const weight = luck / real   // the event average counts as this many matches
  return sortBy(robots.map((d) => ({ team: d.team, early: mean(d.start), belief: shrink(mean(d.start), EARLY, middle, weight), later: d.later, middle,
    weight })), 'early', 'desc')
}

export function draw(el, rows) {
  const f = frame(el, { height: rows.length * 13 + 76, margin: { top: 22, left: 48, right: 16 } }), small = f.w < 500
  const x = d3.scaleLinear([0, d3.max(rows, (d) => Math.max(d.early, d.later))], [0, f.w]).nice(), y = d3.scalePoint(rows.map((d) => d.team), [6, f.h - 8])
  legend(f, [{ label: `After ${EARLY} matches`, color: C.ink2, shape: 'ring' }, { label: 'What we should believe', color: C.s1, shape: 'line' },
    { label: 'Real average later', color: C.s2, shape: 'dot' }])
  xAxis(f, x, { label: small ? 'Power cells per match' : 'Power cells per match (scouted)', grid: true })
  refLine(f, { x: rows[0].middle, scale: x, label: '' })
  f.g.append('text').attr('class', 'soft halo').attr('x', x(rows[0].middle)).attr('y', -8).attr('text-anchor', 'middle').text('average of all robots')

  const row = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(0,${y(d.team)})`)
  row.append('rect').attr('x', -f.margin.left).attr('y', -6.5).attr('width', f.w + f.margin.left).attr('height', 13).attr('fill', 'transparent')
  row.append('line').attr('x1', (d) => x(d3.min([d.early, d.belief, d.later]))).attr('x2', (d) => x(d3.max([d.early, d.belief, d.later]))).attr('stroke', C.grid)
    .attr('stroke-width', 5)
  row.append('path').attr('d', (d) => arrow(x(d.early), x(d.belief))).attr('stroke', C.s1).attr('stroke-width', 2).attr('fill', C.s1)
  row.append('circle').attr('cx', (d) => x(d.early)).attr('r', small ? 3 : 4).attr('fill', C.surface).attr('stroke', C.ink2).attr('stroke-width', 1.5)
  row.append('circle').attr('cx', (d) => x(d.later)).attr('r', small ? 3.5 : 4.5).attr('fill', C.s2).attr('stroke', C.surface)
  row.filter((d, i) => i < NAMED).append('text').attr('x', -10).attr('y', 4).attr('text-anchor', 'end').style('font-weight', 500).text((d) => d.team)
  tip(row, (d) => ({ title: `Team ${d.team}`, rows: [[`Average after ${EARLY} matches`, fmt.one(d.early)], ['What we should believe', fmt.one(d.belief), C.s1],
    ['Real average later', fmt.one(d.later), C.s2]] }))
}
/** A line with a small head that stops at the target; very short pulls are only a tick. */
function arrow(from, to) {
  const way = Math.sign(to - from), head = Math.min(7, Math.abs(to - from))
  return `M${from},0H${to - way * head}V-3.5L${to},0L${to - way * head},3.5V0`
}

export function takeaway(rows) {
  const miss = (key) => mean(rows.map((d) => Math.abs(d[key] - d.later))), closer = rows.filter((d) => Math.abs(d.belief - d.later) < Math.abs(d.early - d.later)).length
  return `The pulled number was closer to the truth for ${closer} of ${rows.length} robots. The typical miss fell from ${fmt.one(miss('early'))} to ${fmt.one(miss('belief'))} power cells a match, just by letting the average of all robots count like ${fmt.one(rows[0].weight)} extra match${rows[0].weight > 1.05 ? 'es' : ''}.`
}
