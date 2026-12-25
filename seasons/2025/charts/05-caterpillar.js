import { d3, frame, xAxis, yAxis, legend, tip, roomFor, C, fmt } from '../../../lib/vault.js'
import { groupBy, top } from '../../../lib/data.js'
import { mean, sem, tValue } from '../../../lib/stats.js'

export const meta = {
  id: '2025-05',
  title: 'Which scorers are really different from each other?',
  question: 'After 10 to 12 matches, which averages could easily swap places?',
  form: 'Caterpillar plot',
  family: 'ranking',
  data: 'scouting_195.csv',
  scope: 'Hartford district event 2025, the 25 robots with the most coral, 10 to 12 qualification matches each',
  shape: '[{ team, mean, low, high, n, close }] one row per robot, best first',
  read: 'The dot is a robot’s average coral per match, auto included. The line shows how far luck could have moved it: long means the robot changes a lot from match to match. Look at two lines. If they do not touch, the two robots are really different, and that is right about 19 times out of 20. If they touch, the matches cannot tell you who is better. The lines are made for comparing two robots, so they are shorter than a normal 95% range. The pieces were counted by scouts.',
  adapt: 'Any number you have for every match works. Change VALUE. With fewer than five matches the lines get very long, and that is the honest answer.',
}

const ROBOTS = 25
const VALUE = (r) => r.auto_coral + r.tele_coral

/** Range for comparing averages: two of them that do not touch differ with about 95% confidence. */
function compareRange(values) {
  const m = mean(values), n = values.length, reach = (tValue(2 * (n - 1)) * sem(values)) / Math.SQRT2
  return { mean: m, low: Math.max(0, m - reach), high: m + reach, n }
}
const touch = (a, b) => a.low <= b.high && b.low <= a.high

export function prepare({ scouting_195 }) {
  const robots = [...groupBy(scouting_195.filter((r) => r.tele_coral !== null), 'team')].map(([team, g]) => ({ team, ...compareRange(g.map(VALUE)) }))
  const best = top(robots, ROBOTS, 'mean')
  return best.map((d) => ({ ...d, close: touch(d, best[0]) }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 60 + rows.length * 20, margin: { top: 6, left: roomFor(rows.map((d) => d.team)), right: 44 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.high)], [0, f.w]).nice(), y = d3.scalePoint(rows.map((d) => d.team), [0, f.h]).padding(0.6)
  const color = (d) => (d.close ? C.s2 : C.s1), leader = rows[0]
  legend(f, [{ label: 'Could be as good as the leader', color: C.s2, shape: 'dot' }, { label: 'Clearly behind the leader', color: C.s1, shape: 'dot' }])

  f.g.append('rect').attr('x', x(leader.low)).attr('width', x(leader.high) - x(leader.low)).attr('height', f.h).attr('fill', C.faint)
  f.g.append('text').attr('class', 'soft').attr('x', (x(leader.low) + x(leader.high)) / 2).attr('y', f.h - 10).attr('text-anchor', 'middle')
    .text(f.w > 400 ? 'range of the leader' : 'leader')
  xAxis(f, x, { label: 'Coral per match', grid: true })
  yAxis(f, y)

  const row = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(0,${y(d.team)})`)
  row.append('rect').attr('y', -10).attr('width', f.w).attr('height', 20).attr('fill', 'transparent')
  row.append('line').attr('x1', (d) => x(d.low)).attr('x2', (d) => x(d.high)).attr('stroke', color).attr('stroke-width', 2)
  row.append('circle').attr('cx', (d) => x(d.mean)).attr('r', 5).attr('fill', color).attr('stroke', C.surface).attr('stroke-width', 1.5)
  row.append('text').attr('class', 'strong').attr('x', f.w + 40).attr('y', 4).attr('text-anchor', 'end').text((d) => fmt.one(d.mean))
  tip(row, (d) => ({ title: `Team ${d.team}`, rows: [['Average', fmt.one(d.mean)], ['Range for comparing', `${fmt.one(d.low)} to ${fmt.one(d.high)}`], ['Matches', d.n]] }))
}

export function takeaway(rows) {
  const [lead] = rows, close = rows.filter((d) => d.close && d !== lead)
  const order = close.length === 1 ? `Only ${close[0].team} could still be as good as ${lead.team}: ${fmt.one(close[0].mean)} coral a match against ${fmt.one(lead.mean)}`
    : close.length ? `${close.length} robots could still be as good as ${lead.team}, which averages ${fmt.one(lead.mean)} coral a match` : `No other robot comes near ${lead.team}, which averages ${fmt.one(lead.mean)} coral a match`
  // further down: the robot of the top ten whose line touches the most others
  const others = (d) => rows.flatMap((q, i) => (q !== d && touch(q, d) ? [i + 1] : [])), open = d3.greatest(rows.slice(0, 10), (d) => others(d).length), places = others(open)
  return `${order}. Lower down the order says much less: ${open.team} is number ${rows.indexOf(open) + 1}, but its line touches ${places.length} others, from number ${places[0]} to number ${places.at(-1)}.`
}
