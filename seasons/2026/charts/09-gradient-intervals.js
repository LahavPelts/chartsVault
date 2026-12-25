import { d3, frame, xAxis, yAxis, tip, roomFor, C, fmt } from '../../../lib/vault.js'
import { groupBy, summarise, top } from '../../../lib/data.js'
import { mean, sd, normalCdf, tValue } from '../../../lib/stats.js'

export const meta = {
  id: '2026-09',
  title: 'What can we expect from each robot next match?',
  question: 'How much fuel will each of the best robots score in its next match, and how sure is that?',
  form: 'Gradient interval plot',
  family: 'distribution',
  data: 'scouting_3128.csv',
  scope: 'Curie division 2026, 124 qualification matches, the 12 best scorers with about 10 matches each',
  shape: '[{ team, n, mean, sd, spread, low, high }] one row per robot, best first; low to high is the 95% range for one more match',
  read: 'The strip shows where the next match will probably land. Its colour is strongest at the robot’s average (the tick) and fades out towards results that are less likely. It ends where 95 of 100 next matches should be inside. A short strip is a robot you can plan with. A long one has good and bad days. Auto and teleop fuel together, estimated by scouts as shots times accuracy. The ranges are calculated from past matches and expect the next opponents to be like the last ones.',
  adapt: 'Any number per robot and match works. With fewer than about 5 matches the strips get very long, and that is honest.',
}

const SHOW = 12

export function prepare({ scouting_3128 }) {
  const complete = scouting_3128.filter((r) => r.auto_fuel_scored_est !== null && r.tele_fuel_scored_est !== null)
  const perMatch = summarise(complete, ['team', 'match'], { fuel: (g) => mean(g.map((r) => r.auto_fuel_scored_est + r.tele_fuel_scored_est)) })   // two scouts count once
  const robots = [...groupBy(perMatch, 'team')].map(([team, g]) => {
    const fuel = g.map((r) => r.fuel)
    // one new match varies as much as the old ones, plus the doubt about the average itself
    const n = fuel.length, m = mean(fuel), spread = (sd(fuel) * Math.sqrt(1 + 1 / n) * tValue(n - 1)) / 1.96
    return { team, n, mean: m, sd: sd(fuel), spread, low: Math.max(0, m - 1.96 * spread), high: m + 1.96 * spread }
  })
  return top(robots, SHOW, 'mean')
}

export function draw(el, rows) {
  const f = frame(el, { height: rows.length * 34 + 70, margin: { top: 26, left: roomFor(rows.map((d) => d.team)), right: 14 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.high)], [0, f.w]).nice(), y = d3.scaleBand(rows.map((d) => d.team), [0, f.h]).padding(0.34)
  xAxis(f, x, { label: 'Fuel in the next match', grid: true })
  yAxis(f, y).selectAll('text').style('font-weight', 650)
  f.g.append('text').attr('class', 'soft').attr('x', 0).attr('y', -10).text('Stronger colour means more likely. The tick is the average.')

  // opacity at a value = chance that the next match is at least this far from the average
  const chance = (d, v) => 2 * normalCdf(-Math.abs(v - d.mean) / d.spread)
  rows.forEach((d, i) => {
    const fade = f.defs.append('linearGradient').attr('id', `strip-${meta.id}-${i}`)
    for (const s of d3.range(0, 1.001, 0.04)) fade.append('stop').attr('offset', s).attr('stop-color', C.s1).attr('stop-opacity', chance(d, d.low + s * (d.high - d.low)))
  })
  const marks = f.g.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.low)).attr('width', (d) => x(d.high) - x(d.low))
    .attr('y', (d) => y(d.team)).attr('height', y.bandwidth()).attr('fill', (d, i) => `url(#strip-${meta.id}-${i})`)
  f.g.append('g').style('pointer-events', 'none').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.mean) - 1.5).attr('width', 3).attr('y', (d) => y(d.team) - 2).attr('height', y.bandwidth() + 4).attr('fill', C.ink)
  tip(marks, (d) => ({ title: String(d.team), rows: [['Average fuel', fmt.int(d.mean)], ['95% range, next match', `${fmt.int(d.low)} to ${fmt.int(d.high)}`], ['Matches scouted', d.n]] }))
}

export function takeaway(rows) {
  const [first] = rows, steady = d3.least(rows, (d) => d.high - d.low), half = (d) => fmt.int((d.high - d.low) / 2)
  return `Expect about ${fmt.int(first.mean)} fuel from ${first.team}, but anything from ${fmt.int(first.low)} to ${fmt.int(first.high)} would be normal. ` +
    (steady === first ? 'It is also the easiest of them to predict.' : `${steady.team} is the easiest of these ${rows.length} to predict: ${fmt.int(steady.mean)}, give or take ${half(steady)}.`)
}
