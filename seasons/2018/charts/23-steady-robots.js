import { d3, frame, xAxis, yAxis, legend, tip, C, fmt, cased } from '../../../lib/vault.js'
import { groupBy, top, sortBy } from '../../../lib/data.js'
import { boxStats, mean } from '../../../lib/stats.js'

export const meta = {
  id: '2018-23',
  title: 'Which robots are steady from match to match?',
  question: 'Which busy robots deliver almost the same number of cubes every time?',
  form: 'Box plot',
  family: 'distribution',
  data: 'scouting_spartronics4915.csv',
  scope: 'Glacier Peak district event 2018, the 12 robots with the most cubes per match, 10 to 14 matches each',
  shape: '[{ team, matches, median, average, q1, q3, low, high, outliers }] one row per robot, highest median first',
  read: 'The box holds the middle half of a robot’s matches and the thick line is its median, the middle match. A short box means a steady robot. Thin lines reach the usual lowest and highest match, dots are unusual ones. The steadiest robot here is the one with the shortest box. Cubes placed in driver control, counted by scouts.',
  adapt: 'Change CUBES to next season’s scoring columns. Ask for at least 8 matches per robot, because a box from 4 matches means little.',
}

const EVENT = '2018wasno', SHOW = 12, MIN_MATCHES = 8
const CUBES = ['cubes_own_switch', 'cubes_opp_switch', 'cubes_exchange', 'cubes_scale']

export function prepare({ scouting_spartronics4915 }) {
  const clean = scouting_spartronics4915.filter((r) => r.event === EVENT && r.on_schedule === 1 && r.entry === 1)
  const robots = [...groupBy(clean, 'team')].filter(([, g]) => g.length >= MIN_MATCHES).map(([team, g]) => {
    const cubes = g.map((r) => d3.sum(CUBES, (c) => r[c]))
    const { n, min, max, ...box } = boxStats(cubes)
    return { team, matches: n, average: mean(cubes), ...box }
  })
  return sortBy(sortBy(top(robots, SHOW, 'average'), 'average', 'desc'), 'median', 'desc')
}

const steadiest = (rows) => d3.least(rows, (d) => d.q3 - d.q1)

export function draw(el, rows) {
  const f = frame(el, { height: 60 + rows.length * 32, margin: { top: 8, left: 48, right: 20 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => Math.max(d.high, ...d.outliers))], [0, f.w]).nice(), y = d3.scaleBand(rows.map((d) => d.team), [0, f.h]).padding(0.36)
  const mid = y.bandwidth() / 2, star = steadiest(rows), color = (d) => (d === star ? C.s2 : C.s1)

  legend(f, [{ label: `Steadiest: ${star.team}`, color: C.s2 }, { label: 'Other robots', color: C.s1 }, { label: 'Unusual match', color: C.ink2, shape: 'ring' }])
  xAxis(f, x, { label: 'Cubes per match', grid: true })
  yAxis(f, y)
  const row = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(0,${y(d.team)})`)
  row.append('path').attr('d', (d) => `M${x(d.low)},${mid}H${x(d.q1)}M${x(d.q3)},${mid}H${x(d.high)}M${x(d.low)},${mid - 5}v10M${x(d.high)},${mid - 5}v10`).attr('stroke', C.ink2).attr('stroke-width', 1.5)
  row.append('rect').attr('x', (d) => x(d.q1)).attr('width', (d) => Math.max(2, x(d.q3) - x(d.q1))).attr('height', y.bandwidth()).attr('rx', 2).attr('fill', color)
  cased(row.append('line').attr('x1', (d) => x(d.median)).attr('x2', (d) => x(d.median)).attr('y1', -2).attr('y2', y.bandwidth() + 2).attr('stroke', C.ink).attr('stroke-width', 3))
  row.selectAll('circle').data((d) => [...new Set(d.outliers)]).join('circle').attr('cx', (v) => x(v)).attr('cy', mid).attr('r', 4).attr('fill', C.surface).attr('stroke', C.ink2).attr('stroke-width', 1.5)
  const cover = f.g.append('g').selectAll('rect').data(rows).join('rect').attr('y', (d) => y(d.team) - 5).attr('width', f.w).attr('height', y.bandwidth() + 10).attr('fill', 'transparent')
  tip(cover, (d) => ({ title: `Team ${d.team}, ${d.matches} matches`, rows: [['Median', fmt.auto(d.median)], ['Middle half', `${fmt.auto(d.q1)} to ${fmt.auto(d.q3)}`], ['Usual range', `${d.low} to ${d.high}`], ['Unusual matches', d.outliers.length ? d.outliers.join(', ') : 'none']] }))
}

export function takeaway(rows) {
  const [first] = rows, star = steadiest(rows)
  return `${star.team} is the steadiest: the middle half of its matches lies between ${fmt.auto(star.q1)} and ${fmt.auto(star.q3)} cubes. ${first.team} usually delivers more, ${fmt.auto(first.median)} in its median match, but its middle half runs from ${fmt.auto(first.q1)} to ${fmt.auto(first.q3)}.`
}
