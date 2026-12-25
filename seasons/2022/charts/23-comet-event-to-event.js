import { d3, frame, xAxis, yAxis, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy, top } from '../../../lib/data.js'
import { mean, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2022-23',
  title: 'Do good shooters still hit late in a match?',
  question: 'Does accuracy fall between the first and the last cycles of a match, when time runs out?',
  form: 'Comet plot',
  family: 'time',
  data: 'cycles_wildstang.csv',
  scope: 'Newton division 2022, the 16 robots that made the most balls, teleop of their qualification matches with 6 or more cycles',
  shape: '[{ team, early, late, change, shots }] one row per robot, best late accuracy first, then the average; shots is the smaller of the two samples',
  read: 'The thin end of a comet is the share of balls that went in during the first 3 cycles of a match, and the round head is the same for the last 3 cycles. '
    + 'Each end stands on only about 30 to 60 shots, so a change of less than about 15 points can be luck. The grey comet is the average of these robots. Counted by scouts.',
  adapt: 'Works for any "from here to there": first and last event, day 1 and day 2. Change ENDS to compare more or fewer cycles.',
}

const EVENT = '2022new', SHOW = 16
const ENDS = 3   // cycles at each end of a match

const made = (g) => sum(g.map((r) => r.high_made + r.low_made)), tried = (g) => made(g) + sum(g.map((r) => r.high_missed + r.low_missed))

export function prepare({ cycles_wildstang }) {
  const robots = [...groupBy(cycles_wildstang.filter((r) => r.event === EVENT && r.phase === 'teleop'), 'team')].map(([team, all]) => ({ team, all, balls: made(all) }))
  const rows = top(robots, SHOW, 'balls').map(({ team, all }) => {
    const matches = [...groupBy(all, 'match').values()].map((g) => sortBy(g, 'cycle')).filter((g) => g.length >= 2 * ENDS)
    const first = matches.flatMap((g) => g.slice(0, ENDS)), last = matches.flatMap((g) => g.slice(-ENDS))
    const early = made(first) / tried(first), late = made(last) / tried(last)
    return { team, early, late, change: late - early, shots: Math.min(tried(first), tried(last)) }
  })
  const average = Object.fromEntries(['early', 'late', 'change'].map((k) => [k, mean(rows.map((d) => d[k]))]))
  return [...sortBy(rows, 'late', 'desc'), { team: 'Average', ...average, shots: sum(rows.map((d) => d.shots)) }]
}

export function draw(el, rows) {
  const f = frame(el, { height: 24 + rows.length * 25 + 42, margin: { top: 24, left: 58, right: 40 } }), head = 7
  const [low, high] = d3.extent(rows.flatMap((d) => [d.early, d.late]))
  const x = d3.scaleLinear([low - (f.w < 500 ? 0.045 : 0.02), Math.min(1, high + 0.02)], [0, f.w]), y = d3.scalePoint(rows.map((d) => d.team), [0, f.h]).padding(0.5)
  const color = (d) => (d === rows.at(-1) ? C.ink2 : d.change >= 0 ? C.s1 : C.s2)

  legend(f, [{ label: 'More accurate at the end', color: C.s1, shape: 'dot' }, { label: 'Less accurate at the end', color: C.s2, shape: 'dot' }])
  xAxis(f, x, { label: 'Share of teleop shots that go in', format: fmt.pct, grid: true })
  yAxis(f, y, { grid: false }).selectAll('text').style('fill', C.ink).style('font-size', '12px').style('font-weight', (t) => (t === 'Average' ? 650 : null))
  const comets = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(0,${y(d.team)})`)
  comets.append('rect').attr('x', (d) => x(Math.min(d.early, d.late)) - 10).attr('y', -12).attr('width', (d) => Math.abs(x(d.late) - x(d.early)) + 20).attr('height', 24).attr('fill', 'transparent')
  comets.append('path').attr('d', (d) => `M${x(d.early)},-0.8L${x(d.late)},${-head}V${head}L${x(d.early)},0.8Z`).attr('fill', color).attr('fill-opacity', 0.45)
  comets.append('circle').attr('cx', (d) => x(d.late)).attr('r', head).attr('fill', color)
  comets.append('text').attr('x', (d) => x(d.late) + (d.change >= 0 ? 12 : -12)).attr('y', 4).attr('text-anchor', (d) => (d.change >= 0 ? 'start' : 'end')).text((d) => (Math.round(100 * d.change) ? fmt.signed(100 * d.change, 0) : '0'))
  tip(comets, (d) => ({ title: String(d.team), rows: [[`First ${ENDS} cycles`, fmt.pct(d.early)], [`Last ${ENDS} cycles`, fmt.pct(d.late)], ['Shots at each end', `${d.shots} or more`]] }))
}

export function takeaway(rows) {
  const robots = rows.slice(0, -1), { early, late } = rows.at(-1), better = robots.filter((d) => d.change > 0).length, best = robots[0]
  const change = Math.round(100 * late) - Math.round(100 * early), says = Math.abs(change) <= 2 ? 'almost the same' : change > 0 ? 'better' : 'worse'
  return `The average is ${says} at the end of a match: ${fmt.pct(early)} in the first ${ENDS} cycles, ${fmt.pct(late)} in the last ${ENDS}. ${better} of ${robots.length} robots got more accurate. ${best.team} is best late in a match, with ${fmt.pct(best.late)}.`
}
