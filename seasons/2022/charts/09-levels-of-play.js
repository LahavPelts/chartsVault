import { d3, frame, xAxis, yAxis, legend, crosshair, cat, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { ecdf, median } from '../../../lib/stats.js'

export const meta = {
  id: '2022-09',
  title: 'How much more do you need at the championship?',
  question: 'What is a normal alliance score at each level of play, and what would a good score at home be worth there?',
  form: 'Grouped cumulative curves',
  family: 'distribution',
  data: ['season_matches.csv', 'events.csv'],
  scope: 'The whole world in 2022, every qualification match',
  shape: '[{ level, events, scores, median, steps: [{ x, p }] }] one row per level; p is the share of scores at or below x',
  read: 'Pick a score at the bottom and go up to a curve: the height is the share of alliances that scored that much or less. A curve further to the right means higher scores. '
    + 'The dashed line at half height finds the median, the score that half of the alliances beat; its value is written beside the dot. These are official scores and include foul points.',
  adapt: 'Works for any groups with many scores: weeks, regions, years. Change LEVELS or group by another column.',
}

const LEVELS = { district: 'District events', regional: 'Regionals', district_cmp: 'District championships', champs_div: 'World championship' }

export function prepare({ season_matches, events }) {
  const type = new Map(events.map((e) => [e.event, e.type])), groups = groupBy(season_matches.filter((m) => m.level === 'qm'), (m) => type.get(m.event))
  return Object.entries(LEVELS).map(([key, level]) => {
    const played = groups.get(key), scores = played.flatMap((m) => [m.red, m.blue]).filter((v) => v > 0)   // every 0 in this file comes without score parts, so it was not a played score
    return { level, events: new Set(played.map((m) => m.event)).size, scores: scores.length, median: median(scores), steps: ecdf(scores) }
  })
}

const shareAt = (row, x) => row.steps[d3.bisectRight(row.steps.map((s) => s.x), x) - 1]?.p ?? 0

export function draw(el, rows) {
  const f = frame(el, { height: 420, margin: { top: 26, left: 44, right: 16 } }), color = cat(rows.map((d) => d.level))
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.steps.at(-1).x)], [0, f.w]).nice(), y = d3.scaleLinear([0, 1], [f.h, 0])
  const close = (d, i) => rows[i + 1] && x(rows[i + 1].median) - x(d.median) < 40   // then the number goes to the left of its dot

  legend(f, rows.map((d) => ({ label: d.level, color: color(d.level), shape: 'line' })))
  xAxis(f, x, { label: 'Alliance score' })
  yAxis(f, y, { label: 'Share of alliances with this score or less', format: fmt.pct, values: [0, 0.25, 0.5, 0.75, 1] })
  f.g.append('line').attr('class', 'ref').attr('x2', x(d3.max(rows, (d) => d.median))).attr('y1', y(0.5)).attr('y2', y(0.5))
  f.g.append('g').selectAll('line').data(rows).join('line').attr('x1', (d) => x(d.median)).attr('x2', (d) => x(d.median)).attr('y1', y(0.5)).attr('y2', f.h)
    .attr('stroke', (d) => color(d.level)).attr('stroke-width', 1.5)

  const line = d3.line((s) => x(s.x), (s) => y(s.p)).curve(d3.curveStepAfter)
  f.g.append('g').attr('fill', 'none').selectAll('path').data(rows).join('path').attr('d', (d) => line([{ x: 0, p: 0 }, ...d.steps])).attr('stroke', (d) => color(d.level)).attr('stroke-width', 2.5)
  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.median)).attr('cy', y(0.5)).attr('r', 5)
    .attr('fill', (d) => color(d.level)).attr('stroke', C.surface).attr('stroke-width', 2)
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong halo')
    .attr('x', (d, i) => x(d.median) + (close(d, i) ? -9 : 10)).attr('y', (d, i) => y(0.5) + (close(d, i) ? -9 : 19)).attr('text-anchor', (d, i) => (close(d, i) ? 'end' : 'start')).style('font-size', '14px').text((d) => fmt.int(d.median))
  crosshair(f, { xs: d3.range(0, x.domain()[1] + 1, 2), x, dots: (v) => rows.map((d) => ({ y: y(shareAt(d, v)), color: color(d.level) })) },
    (v) => ({ title: `${v} points or less`, rows: rows.map((d) => [d.level, fmt.pct(shareAt(d, v)), color(d.level)]) }))
}

export function takeaway(rows) {
  const home = rows.find((d) => d.level === LEVELS.regional), top = rows.at(-1)
  return `The middle score is ${fmt.int(top.median)} at the world championship and ${fmt.int(home.median)} at a regional, ${fmt.one(top.median / home.median)} times as much. `
    + `A score of ${fmt.int(top.median)} is higher than ${fmt.pct(shareAt(home, top.median - 1))} of all regional scores.`
}
