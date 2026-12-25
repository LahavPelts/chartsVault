import { d3, frame, xAxis, yAxis, legend, tip, roomFor, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2019-03',
  title: 'What can we count on from each robot?',
  question: 'How many points does a robot bring on a bad day, a normal day and a great day?',
  form: 'Floor-median-ceiling dots',
  family: 'comparison',
  data: 'scouting_4611_ohcl.csv',
  scope: 'Buckeye Regional 2019, 90 qualification matches, the 15 robots with the highest floor',
  shape: '[{ team, matches, floor, middle, ceiling }] one row per robot, highest floor first',
  read: 'The floor is a bad match: the robot does better in about 9 matches out of 10. The big dot is the median, the middle match. The ceiling is a great match, reached in about 1 of 10. A short line is a robot you can plan with. Each robot played only 8 or 9 matches, so one odd match can move an end. Only hatch panels (2 points) and cargo (3 points) count. Scouts at this event missed some cargo.',
  adapt: 'Works for any score per robot per match. Change points() for next season’s game pieces.',
}

const SHOW = 15, LOW = 0.1, HIGH = 0.9
const HATCH = 2, CARGO = 3
const placed = (r, piece) => d3.sum(Object.keys(r).filter((k) => /^(ss|tele)_/.test(k) && k.includes(piece)), (k) => r[k])
const points = (r) => HATCH * placed(r, 'hatch') + CARGO * placed(r, 'cargo')

export function prepare({ scouting_4611_ohcl }) {
  const rows = [...groupBy(scouting_4611_ohcl, 'team')].map(([team, g]) => {
    const p = g.map(points)
    return { team, matches: g.length, floor: quantile(p, LOW), middle: quantile(p, 0.5), ceiling: quantile(p, HIGH) }
  })
  return sortBy(sortBy(rows, 'middle', 'desc'), 'floor', 'desc').slice(0, SHOW)
}

export function draw(el, rows) {
  const f = frame(el, { height: 50 + rows.length * 27, margin: { top: 6, left: roomFor(rows.map((d) => d.team)), right: 14, bottom: 44 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.ceiling)], [0, f.w]).nice(), y = d3.scalePoint(rows.map((d) => d.team), [0, f.h]).padding(0.6)
  legend(f, [{ label: 'Floor (bad match)', color: C.s2, shape: 'dot' }, { label: 'Median', color: C.s1, shape: 'dot' }, { label: 'Ceiling (great match)', color: C.muted, shape: 'dot' }])
  xAxis(f, x, { label: 'Points from game pieces in one match', grid: true })
  yAxis(f, y).classed('names', true)

  const line = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(0,${y(d.team)})`)
  line.append('line').attr('x1', (d) => x(d.floor)).attr('x2', (d) => x(d.ceiling)).attr('stroke', C.muted).attr('stroke-width', 3)
  for (const [key, r, color] of [['ceiling', 4.5, C.muted], ['floor', 5, C.s2], ['middle', 7.5, C.s1]])
    line.append('circle').attr('cx', (d) => x(d[key])).attr('r', r).attr('fill', color).attr('stroke', C.surface).attr('stroke-width', 1.5)
  line.append('rect').attr('y', -12).attr('width', f.w).attr('height', 24).attr('fill', 'transparent')
  tip(line, (d) => ({ title: `Team ${d.team}`,
    rows: [['Ceiling', fmt.one(d.ceiling), C.muted], ['Median', fmt.one(d.middle), C.s1], ['Floor', fmt.one(d.floor), C.s2], ['Matches scouted', d.matches]] }))
}

export function takeaway(rows) {
  const safe = rows[0], star = d3.greatest(rows, (d) => d.ceiling)
  const start = `${safe.team} is the safest choice: even its bad matches bring about ${fmt.one(safe.floor)} points.`
  if (star === safe) return `${start} It also has the highest ceiling, ${fmt.one(safe.ceiling)}.`
  return `${start} ${star.team} can reach ${fmt.one(star.ceiling)}, ${fmt.one(star.ceiling - safe.ceiling)} more than ${safe.team} on a great day, but its floor is ${fmt.one(safe.floor - star.floor)} lower.`
}
