import { d3, frame, xAxis, yAxis, rampLegend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, dropMissing } from '../../../lib/data.js'

export const meta = {
  id: '2018-26',
  title: 'Does a strong auto go with a strong teleop?',
  question: 'How do autonomous points and driver-control points go together across a whole season?',
  form: 'Hexbin chart',
  family: 'relationship',
  data: 'season_matches.csv',
  scope: 'All of 2018, 33,812 alliance scores from every event',
  shape: '[{ auto, teleop, count }] one row per pair of values that happened, with how often',
  read: 'Each hexagon collects all scores that fall inside it. Each colour step stands for about twice as many scores as the step before, so rare results stay visible. The line is the median (middle) score in driver control, also called teleop, for each level of auto. Columns appear because most auto points come in fives: 5 per robot that crosses the line.',
  adapt: 'Use it when a scatter plot has too many dots to see. Change X and Y in prepare(), and WIDE for larger or smaller hexagons.',
}

const BAND = 5
const WIDE = 2   // auto points per hexagon; a whole number keeps false stripes out, because auto points are whole numbers
const X = 'auto', Y = 'teleop'
const LIMITS = [3, 6, 12, 25, 50, 100, 200, 400]   // where the colour changes, in scores per hexagon

export function prepare({ season_matches }) {
  const all = dropMissing(season_matches, ['red_auto', 'blue_auto']).flatMap((m) => ['red', 'blue'].map((side) => ({ auto: m[`${side}_${X}`], teleop: m[`${side}_${Y}`] })))
  return [...groupBy(all, (d) => `${d.auto}|${d.teleop}`).values()].map((g) => ({ ...g[0], count: g.length }))
}

/** Median teleop of the scores in a list of rows that each stand for several scores. */
function middle(rows) {
  const sorted = d3.sort(rows, (d) => d.teleop), half = d3.sum(rows, (d) => d.count) / 2
  let seen = 0
  return sorted.find((d) => (seen += d.count) >= half).teleop
}

export function draw(el, rows) {
  const f = frame(el, { height: 480, margin: { top: 28, left: 46, right: 14 } })
  const inset = f.w < 420 ? 8 : 14
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.auto)], [inset, f.w - inset]), y = d3.scaleLinear([0, d3.max(rows, (d) => d.teleop)], [f.h - inset, 0])
  const radius = (x(WIDE) - x(0)) / Math.sqrt(3), shift = x((WIDE - 1) / 2)   // shift centres each hexagon on whole values
  const hex = d3.hexbin().x((d) => x(d.auto) - shift).y((d) => y(d.teleop)).radius(radius)
  const bins = hex(rows).map((b) => ({ x: b.x + shift, y: b.y, count: d3.sum(b, (d) => d.count), auto: d3.extent(b, (d) => d.auto), teleop: d3.extent(b, (d) => d.teleop) }))
  const color = d3.scaleThreshold(LIMITS, d3.range(1, 10).map((i) => `var(--q${i})`)), span = ([a, b]) => (a === b ? `${a}` : `${a} to ${b}`)

  rampLegend(f, { domain: () => [1, d3.max(bins, (b) => b.count)], range: color.range }, { label: 'Scores in one hexagon', format: fmt.int })
  xAxis(f, x, { label: 'Points in autonomous' })
  yAxis(f, y, { label: 'Points in driver control' })
  const cells = f.g.append('g').selectAll('path').data(bins).join('path').attr('d', hex.hexagon(radius - 0.5)).attr('transform', (b) => `translate(${b.x},${b.y})`).attr('fill', (b) => color(b.count))

  // medians only where at least 100 scores stand behind them
  const steps = [...groupBy(rows, (d) => Math.round(d.auto / BAND) * BAND)].filter(([, g]) => d3.sum(g, (d) => d.count) >= 100).map(([auto, g]) => ({ auto, value: middle(g) })).sort((a, b) => a.auto - b.auto)
  const line = d3.line((d) => x(d.auto), (d) => y(d.value))(steps), end = steps.at(-1)
  f.g.append('g').attr('fill', 'none').attr('stroke-linejoin', 'round').style('pointer-events', 'none').selectAll('path').data([[C.surface, 6], [C.ink, 2.5]]).join('path')
    .attr('d', line).attr('stroke', (d) => d[0]).attr('stroke-width', (d) => d[1])
  f.g.append('text').attr('class', 'strong halo').attr('x', x(end.auto)).attr('y', y(end.value) - 10).attr('text-anchor', 'middle').text('median')
  tip(cells, (b) => ({ title: `${fmt.int(b.count)} ${b.count === 1 ? 'score' : 'scores'}`, rows: [['Autonomous', span(b.auto)], ['Driver control', span(b.teleop)]] }), { focus: false })
}

export function takeaway(rows) {
  const low = rows.filter((d) => d.auto <= 15), high = rows.filter((d) => d.auto >= 35)
  return `Yes. Alliances with 35 or more auto points usually added ${fmt.int(middle(high))} points in driver control, those with 15 or fewer only ${fmt.int(middle(low))}. But every auto score has a wide range above and below its median.`
}
