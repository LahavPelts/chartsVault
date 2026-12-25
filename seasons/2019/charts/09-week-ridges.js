import { d3, frame, xAxis, tip, seq, inkOn, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { kde, median, quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2019-09',
  title: 'How did scores move through the season?',
  question: 'Did a normal alliance score go up a little every week, or in jumps?',
  form: 'Ridgeline',
  family: 'distribution',
  data: 'season_matches.csv',
  scope: 'All official events of 2019, 29,818 alliance scores from qualification matches',
  shape: '[{ week, scores, median, low, high, curve: [{ score, density }] }] one row per week, first week first',
  read: 'Each hill shows the alliance scores of one week. It is high where many alliances finished. The line and number mark the median, the middle score. Only qualified teams play in week 7 (district championships) and week 8 (world championship), and part of week 6 is district championships too. So the big jump comes from stronger teams, not only from practice.',
  adapt: 'Works for any number in ordered groups: scores by day, cycle times by event. A wider SMOOTH gives calmer hills.',
}

const SMOOTH = 4, OVERLAP = 1.9   // points; how many rows the highest hill may cover
const scoresOf = (m) => [m.red, m.blue].filter((s) => s > 0)   // 0 means disqualified

export function prepare({ season_matches }) {
  const played = season_matches.filter((m) => m.level === 'qm')
  const top = quantile(played.flatMap(scoresOf), 0.999), grid = d3.range(0, top + 12, 2)
  return sortBy([...groupBy(played, 'week')].map(([week, g]) => {
    const scores = g.flatMap(scoresOf), density = kde(scores, SMOOTH)
    return { week, scores: scores.length, median: median(scores), low: quantile(scores, 0.1), high: quantile(scores, 0.9), curve: grid.map((score) => ({ score, density: density(score) })) }
  }), 'week')
}

export function draw(el, rows) {
  const f = frame(el, { height: 510, margin: { top: 92, left: 56, right: 14, bottom: 42 } })
  const x = d3.scaleLinear([0, rows[0].curve.at(-1).score], [0, f.w]), y = d3.scalePoint(rows.map((d) => d.week), [0, f.h])
  const lift = d3.scaleLinear([0, d3.max(rows, (d) => d3.max(d.curve, (p) => p.density))], [0, y.step() * OVERLAP]), color = seq([rows[0].week - 1, rows.at(-1).week])
  const area = d3.area((p) => x(p.score), 0, (p) => -lift(p.density)).curve(d3.curveMonotoneX)
  const heightAt = (d) => lift(d3.least(d.curve, (p) => Math.abs(p.score - d.median)).density)
  xAxis(f, x, { label: 'Points scored by one alliance', grid: true })

  const hill = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(0,${y(d.week)})`)
  hill.append('path').attr('d', (d) => area(d.curve)).attr('fill', (d) => color(d.week))
  hill.append('path').attr('d', (d) => area.lineY1()(d.curve)).attr('fill', 'none').attr('stroke', C.surface).attr('stroke-width', 2)
  hill.append('line').attr('x2', f.w).attr('stroke', C.grid)
  hill.append('line').attr('x1', (d) => x(d.median)).attr('x2', (d) => x(d.median)).attr('y2', (d) => -heightAt(d)).attr('stroke', (d) => inkOn(color(d.week)))
    .attr('stroke-width', 2)
  hill.append('text').attr('class', 'strong').style('font-size', '13px').style('fill', (d) => inkOn(color(d.week))).attr('x', (d) => x(d.median) + 5)
    .attr('y', (d) => 34 - heightAt(d)).text((d) => fmt.int(d.median))
  f.g.append('g').selectAll('text').data(rows).join('text').attr('x', -10).attr('y', (d) => y(d.week) - 2).attr('text-anchor', 'end').text((d) => `Week ${d.week}`)
  tip(hill, (d) => ({ title: `Week ${d.week}`,
    rows: [['Median score', fmt.int(d.median), color(d.week)], ['Middle 80% of scores', `${fmt.int(d.low)} to ${fmt.int(d.high)}`], ['Alliance scores', fmt.int(d.scores)]] }))
}

export function takeaway(rows) {
  const first = rows[0], best = d3.greatest(rows, (d) => d.median), steps = d3.pairs(rows, (a, b) => ({ from: a, to: b, up: b.median - a.median })), jump = d3.greatest(steps, (s) => s.up)
  return `The middle score rose from ${fmt.int(first.median)} in week ${first.week} to a high of ${fmt.int(best.median)} in week ${best.week}. The biggest step was from week ${jump.from.week} to ${jump.to.week}: ${fmt.int(jump.up)} points, against ${fmt.int(median(steps.map((s) => s.up)))} in a usual week.`
}
