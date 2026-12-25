import { d3, frame, xAxis, yAxis, legend, tip, roomFor, seq, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { mean, quantile, random } from '../../../lib/stats.js'

export const meta = {
  id: '2019-08',
  title: 'How sure are we about this rank?',
  question: 'Is second place really better than fifth, or were a few matches lucky?',
  form: 'Rank range bars',
  family: 'ranking',
  data: 'scouting_6135_ontario.csv',
  scope: 'Ontario championship 2019, Science division, the 16 best of 40 robots; ranges are simulated',
  shape: '[{ team, matches, points, rank, low, high, best, worst, first }] one row per robot, best rank first',
  read: 'The dot is the robot’s place by scouted points per match. To see how much luck is in it, the computer picks each robot’s matches again at random 1,000 times and ranks everyone again. The wide bar holds 9 out of 10 of those simulated places, the thin line all of them. Where bars overlap, the order is not certain. Scouts saw each robot in 9 to 12 matches.',
  adapt: 'Change points() to your own score for one robot in one match. More matches per robot give shorter bars.',
}

const EVENT = '2019oncmp1', SHOW = 16, TIMES = 1000
const HATCH = 2, CARGO = 3, CLIMB = [0, 3, 6, 12], LEAVE = 3
const placed = (r, piece) => d3.sum(Object.keys(r).filter((k) => /^(ss|tele)_/.test(k) && k.includes(piece)), (k) => r[k])
const points = (r) => HATCH * placed(r, 'hatch') + CARGO * placed(r, 'cargo') + CLIMB[r.climb_level] + (r.crossed_line ? LEAVE * r.start_level : 0)

const BAND = seq([0, 9])(2.5)
const placesOf = (scores) => scores.map((s) => 1 + scores.filter((o) => o > s).length)

export function prepare({ scouting_6135_ontario }) {
  const robots = [...groupBy(scouting_6135_ontario.filter((r) => r.event === EVENT), 'team')].map(([team, g]) => ({ team, scores: g.map(points) }))
  const now = placesOf(robots.map((d) => mean(d.scores))), rng = random(2019), seen = robots.map(() => [])
  for (let i = 0; i < TIMES; i++) placesOf(robots.map(({ scores }) => mean(scores.map(() => scores[Math.floor(rng() * scores.length)])))).forEach((p, k) => seen[k].push(p))
  return sortBy(robots.map(({ team, scores }, k) => ({
    team, matches: scores.length, points: mean(scores), rank: now[k], low: quantile(seen[k], 0.05), high: quantile(seen[k], 0.95),
    best: d3.min(seen[k]), worst: d3.max(seen[k]), first: seen[k].filter((p) => p === 1).length / TIMES,
  })), 'rank').slice(0, SHOW)
}

export function draw(el, rows) {
  const f = frame(el, { height: 54 + rows.length * 26, margin: { top: 6, left: roomFor(rows.map((d) => d.team)), right: 14, bottom: 44 } })
  const last = d3.max(rows, (d) => d.worst), x = d3.scaleLinear([0.5, last + 0.5], [0, f.w]), y = d3.scalePoint(rows.map((d) => d.team), [0, f.h]).padding(0.6)
  legend(f, [{ label: 'Rank now', color: C.s1, shape: 'dot' }, { label: '9 of 10 simulated ranks', color: BAND }, { label: 'Best to worst simulated rank', color: C.axis, shape: 'line' }])
  xAxis(f, x, { label: 'Rank by scouted points per match (1 is best)', grid: true, values: [1, ...d3.range(5, last + 1, 5)], format: d3.format('d') })
  yAxis(f, y).classed('names', true)

  const line = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(0,${y(d.team)})`), half = (x(2) - x(1)) / 2
  line.append('line').attr('x1', (d) => x(d.best) - half * 0.8).attr('x2', (d) => x(d.worst) + half * 0.8).attr('stroke', C.axis).attr('stroke-width', 2)
  line.append('rect').attr('x', (d) => x(d.low) - half * 0.8).attr('width', (d) => x(d.high) - x(d.low) + half * 1.6).attr('y', -7).attr('height', 14).attr('rx', 3)
    .attr('fill', BAND)
  line.append('circle').attr('cx', (d) => x(d.rank)).attr('r', 5.5).attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 1.5)
  line.append('rect').attr('y', -12).attr('width', f.w).attr('height', 24).attr('fill', 'transparent')
  tip(line, (d) => ({ title: `Team ${d.team}`,
    rows: [['Rank now', fmt.nth(d.rank), C.s1], ['9 of 10 simulated ranks', `${fmt.int(d.low)} to ${fmt.int(d.high)}`], ['Best and worst', `${d.best} and ${d.worst}`],
      ['First place in', fmt.pct(d.first)], ['Points per match', fmt.one(d.points)], ['Matches scouted', d.matches]] }))
}

export function takeaway(rows) {
  const [first, second] = rows, firm = first.first >= 0.95, wide = d3.greatest(rows, (d) => d.high - d.low)
  return `${first.team} is ${firm ? 'clearly' : 'probably'} the best: first in ${fmt.pct(first.first)} of the simulated rankings. ${second.team} is second now but could be anywhere from ${fmt.nth(Math.round(second.low))} to ${fmt.nth(Math.round(second.high))}, and ${wide.team} from ${fmt.nth(Math.round(wide.low))} to ${fmt.nth(Math.round(wide.high))}.`
}
