import { d3, frame, xAxis, yAxis, refLine, legend, crosshair, cat, C, fmt } from '../../../lib/vault.js'
import { ecdf } from '../../../lib/stats.js'

export const meta = {
  id: '2017-15',
  title: 'What score beats three quarters of alliances?',
  question: 'What alliance score is really good, and does the answer change during the season?',
  form: 'Cumulative curve (ECDF)',
  family: 'distribution',
  data: 'season_matches.csv',
  scope: 'All of 2017, every qualification match, official scores',
  shape: '[{ group, score, share, alliances }] one row per different score, share = part of alliances at or below it',
  read: 'Pick a score on the bottom axis and go up to a line: the height is the share of alliances that scored that much or less. Lines further right mean higher scores.',
  adapt: 'Works for any one number per match or per robot. Change GROUPS to compare your own events, and TARGET to ask for the top 10%.',
}

const TARGET = 0.75
const GROUPS = {
  'Week 1': (m) => m.week === 1,
  'Whole season': () => true,
  'World championship': (m) => m.week === 8,
}

export function prepare({ season_matches }) {
  const quals = season_matches.filter((m) => m.level === 'qm')   // playoff scores have extra bonus points
  return Object.entries(GROUPS).flatMap(([group, wanted]) => {
    const scores = quals.filter(wanted).flatMap((m) => [m.red, m.blue])
    return ecdf(scores).map((d) => ({ group, score: d.x, share: d.p, alliances: scores.length }))
  })
}

const targets = (rows) => [...d3.group(rows, (d) => d.group)].map(([group, steps]) => ({ group, steps, ...steps.find((d) => d.share >= TARGET) }))

export function draw(el, rows) {
  const f = frame(el, { height: 420, margin: { top: 24, right: 14 } })
  const lines = targets(rows), color = cat(lines.map((d) => d.group))
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.score)], [0, f.w]), y = d3.scaleLinear([0, 1], [f.h, 0])
  const step = d3.line((d) => x(d.score), (d) => y(d.share)).curve(d3.curveStepAfter)

  legend(f, lines.map((d) => ({ label: d.group, color: color(d.group), shape: 'line' })))
  xAxis(f, x, { label: 'Alliance score' })
  yAxis(f, y, { label: 'Share of alliances at or below this score', format: fmt.pct, values: [0, 0.25, 0.5, 0.75, 1] })
  refLine(f, { y: TARGET, scale: y })
  f.g.append('g').selectAll('path').data(lines).join('path').attr('fill', 'none').attr('stroke-width', 2)
    .attr('stroke', (d) => color(d.group)).attr('d', (d) => step([{ score: 0, share: 0 }, ...d.steps]))

  const mark = f.g.append('g').selectAll('g').data(lines).join('g').attr('transform', (d) => `translate(${x(d.score)},${y(TARGET)})`)
  mark.append('line').attr('class', 'ref').attr('y2', f.h - y(TARGET))
  mark.append('circle').attr('r', 5).attr('fill', (d) => color(d.group)).attr('stroke', C.surface).attr('stroke-width', 2)
  mark.append('text').attr('class', 'strong halo').attr('x', 6).attr('y', f.h - y(TARGET) - 8).style('font-size', f.w < 500 ? '13px' : '15px').text((d) => d.score)

  const bisect = d3.bisector((d) => d.score).right, share = (d, s) => d.steps[bisect(d.steps, s) - 1]?.share ?? 0
  crosshair(f, { xs: d3.range(0, x.domain()[1] + 1, 5), x, dots: (s) => lines.map((d) => ({ y: y(share(d, s)), color: color(d.group) })) },
    (s) => ({ title: `${s} points or less`, rows: lines.map((d) => [d.group, fmt.pct(share(d, s)), color(d.group)]) }))
}

export function takeaway(rows) {
  const at = targets(rows), all = at.find((d) => d.group === 'Whole season') ?? at[0], [low, high] = d3.extent(at, (d) => d.score)
  const name = (s) => at.find((d) => d.score === s).group.toLowerCase()
  return `Anything above ${all.score} points beat ${fmt.pct(TARGET)} of alliances over the whole season. The bar moved a lot: from ${low} (${name(low)}) to ${high} (${name(high)}).`
}
