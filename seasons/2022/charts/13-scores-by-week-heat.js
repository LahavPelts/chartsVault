import { d3, frame, xAxis, yAxis, rampLegend, tip, seq, inkOn, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { median } from '../../../lib/stats.js'

export const meta = {
  id: '2022-13',
  title: 'How did a normal score change each week?',
  question: 'Is a score that wins in week 1 still a good score at the end of the season?',
  form: 'Histogram heat map',
  family: 'distribution',
  data: 'season_matches.csv',
  scope: 'The whole world in 2022, every qualification match',
  shape: '[{ week, from, share, scores, median }] one row per week and score range; the shares of one week add up to 1',
  read: 'Each column is one week and adds up to 100%. A stronger colour means that more of the scores in that week were in this range. The outlined cell with a number holds the median: half of the scores in that week are higher. '
    + 'Week 7 has only district championships and week 8 is the world championship, so stronger teams play there. Official scores.',
  adapt: 'Works for any number that shifts over time. Change BIN to about one tenth of the largest value.',
}

const BIN = 10

export function prepare({ season_matches }) {
  const weeks = sortBy([...groupBy(season_matches.filter((m) => m.level === 'qm'), 'week')], (d) => d[0])
  return weeks.flatMap(([week, g]) => {
    const scores = g.flatMap((m) => [m.red, m.blue]).filter((v) => v > 0), middle = median(scores)   // every 0 in this file comes without score parts, so it was not a played score
    return sortBy(d3.rollups(scores, (v) => v.length, (v) => Math.floor(v / BIN) * BIN), (d) => d[0]).map(([from, n]) => ({ week, from, share: n / scores.length, scores: scores.length, median: middle }))
  })
}

export function draw(el, rows) {
  const top = d3.max(rows, (d) => d.from) + BIN, bins = d3.range(0, top, BIN), last = d3.max(rows, (d) => d.week)
  const f = frame(el, { height: bins.length * 22 + 70, margin: { top: 26, left: 38, right: 8 } })
  const x = d3.scaleBand([...new Set(rows.map((d) => d.week))], [0, f.w]).padding(0.04), y = d3.scaleLinear([0, top], [f.h, 0]), high = f.h / bins.length
  const color = seq([0, d3.max(rows, (d) => d.share)]), holds = (d) => d.median >= d.from && d.median < d.from + BIN

  rampLegend(f, color, { label: f.w < 500 ? 'Share of the week' : 'Share of the scores in that week', format: fmt.pct })
  xAxis(f, x, { label: 'Week of the season', format: (w) => (f.w < 500 ? w : w === last ? 'Championship' : `Week ${w}`) })
  yAxis(f, y, { label: 'Alliance score', values: d3.range(0, top + 1, 2 * BIN), grid: false })
  const cell = (g) => g.attr('x', (d) => x(d.week)).attr('y', (d) => y(d.from + BIN) + 1).attr('width', x.bandwidth()).attr('height', high - 2).attr('rx', 2)
  const cells = f.g.append('g').selectAll('rect').data(rows).join('rect').call(cell).attr('fill', (d) => color(d.share))
  const middle = rows.filter(holds)
  f.g.append('g').style('pointer-events', 'none').selectAll('rect').data(middle).join('rect').call(cell).attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 2.5)
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(middle).join('text').attr('x', (d) => x(d.week) + x.bandwidth() / 2).attr('y', (d) => y(d.from + BIN / 2) + 5)
    .attr('text-anchor', 'middle').style('font-size', '13px').style('font-weight', 650).style('fill', (d) => inkOn(color(d.share))).text((d) => fmt.int(d.median))
  tip(cells, (d) => ({ title: `Week ${d.week}, ${d.from} to ${d.from + BIN - 1} points`, rows: [['Share of scores', fmt.pct1(d.share), color(d.share)], ['Median of the week', fmt.int(d.median)], ['Scores this week', fmt.int(d.scores)]] }), { focus: false })
}

export function takeaway(rows) {
  const first = rows[0], last = rows.at(-1), good = Math.floor(last.median / BIN) * BIN
  const share = d3.sum(rows.filter((d) => d.week === first.week && d.from >= good), (d) => d.share)
  return `The middle score grew from ${fmt.int(first.median)} in week ${first.week} to ${fmt.int(last.median)} at the championship, ${fmt.one(last.median / first.median)} times as much. In week ${first.week}, only ${fmt.pct1(share)} of alliances scored ${good} or more.`
}
