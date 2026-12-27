import { d3, frame, xAxis, refLine, legend, tip, roomFor, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy, summarise } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2025-13',
  title: 'How often does each robot reach 15 coral?',
  question: 'If we need a certain number of pieces, who delivers them again and again?',
  form: 'CCDF bars',
  family: 'distribution',
  data: 'scouting_spartronics.csv',
  scope: 'Pacific Northwest district championship 2025, the 8 most reliable scorers, 10 or 11 scouted matches each',
  shape: '[{ team, matches, reached, steps: [{ coral, share }] }] one row per robot, most reliable first',
  read: 'Each robot has its own strip. The height at a number is the share of its matches with at least that much coral, auto included. Every strip starts at 100% and comes down like stairs. A strip that stays tall and then drops at once is a reliable robot; long low stairs mean a few lucky matches. The strong blue part starts at the number we need. Coral was counted by scouts, who see about 9 of 10 pieces.',
  adapt: 'Set NEED to the number of pieces your plan needs from one robot. Works for any count per match.',
}

const EVENT = '2025pncmp'
const NEED = 15
const ROBOTS = 8

export function prepare({ scouting_spartronics }) {
  // two scouts often watched the same robot: use the average of their sheets
  const matches = summarise(scouting_spartronics.filter((r) => r.event === EVENT), ['team', 'match'], { coral: (g) => mean(g.map((r) => r.auto_coral + r.tele_coral)) })
  const robots = [...groupBy(matches, 'team')].map(([team, g]) => {
    const values = g.map((r) => r.coral), share = (coral) => values.filter((v) => v >= coral).length / values.length
    return { team, matches: g.length, reached: values.filter((v) => v >= NEED).length, average: mean(values), steps: d3.range(1, Math.floor(d3.max(values)) + 1).map((coral) => ({ coral, share: share(coral) })) }
  })
  return sortBy(robots, (d) => d.reached / d.matches + d.average / 1000, 'desc').slice(0, ROBOTS)   // the average only breaks ties
}

export function draw(el, rows) {
  const wide = el.clientWidth > 500, strip = 54, high = 40
  const f = frame(el, { height: rows.length * strip + 70, margin: { top: 26, left: roomFor(rows.map((d) => d.team)), right: wide ? 76 : 58 } })
  const x = d3.scaleLinear([0.5, d3.max(rows, (d) => d.steps.at(-1).coral) + 0.5], [0, f.w])
  legend(f, [{ label: 'Matches that reach the number we need', color: C.s1 }, { label: 'Matches with less', color: 'var(--q3)' }])
  xAxis(f, x, { label: 'At least this much coral in a match', values: [1, ...d3.range(5, x.domain()[1], 5)] })

  const row = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(0,${(i + 1) * strip - 6})`)
  row.append('line').attr('x2', f.w).attr('stroke', C.axis)
  const columns = row.selectAll('rect').data((d) => d.steps.map((s) => ({ ...s, team: d.team, matches: d.matches }))).join('rect')
    .attr('x', (s) => x(s.coral - 0.5)).attr('width', x(1) - x(0)).attr('shape-rendering', 'crispEdges').attr('y', (s) => -high * s.share)
    .attr('height', (s) => high * s.share).attr('fill', (s) => (s.coral >= NEED ? C.s1 : 'var(--q3)'))
  row.append('text').attr('class', 'strong').attr('x', -8).attr('y', -high / 2 + 4).attr('text-anchor', 'end').text((d) => d.team)
  row.append('text').attr('class', 'strong').attr('x', f.w + 10).attr('y', -high / 2 + 4).text((d) => `${d.reached} of ${d.matches}`)
  refLine(f, { x: NEED - 0.5, scale: x })
  f.g.append('text').attr('class', 'soft').attr('y', 2).text('full height = 100%')
  f.g.append('text').attr('class', 'soft').attr('x', x(NEED - 0.5)).attr('y', -10).text(`${NEED} or more`)
  f.g.append('text').attr('class', 'soft').attr('x', f.w + 10).attr('y', -10).text('reached')
  tip(columns, (s) => ({ title: `Team ${s.team}`, rows: [[`At least ${s.coral} coral`, `${Math.round(s.share * s.matches)} of ${s.matches} matches`], ['Share', fmt.pct(s.share)]] }))
}

export function takeaway(rows) {
  // the robot with the best average among those that reach the number about half the time
  const [first] = rows, same = d3.greatest(rows.slice(1), (d) => d.average - 100 * Math.abs(d.reached / d.matches - 0.5))
  return `${first.team} reached ${NEED} coral in ${first.reached} of ${first.matches} matches. ${same.team} gets ${fmt.one(same.average)} on average, but it reached ${NEED} in only ${same.reached} of ${same.matches}.`
}
