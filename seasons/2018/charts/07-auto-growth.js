import { d3, frame, xAxis, yAxis, refLine, crosshair, C, fmt } from '../../../lib/vault.js'
import { summarise, sortBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2018-07',
  title: 'How much did autonomous improve over the season?',
  question: 'Did alliances score more in the first 15 seconds as the season went on?',
  form: 'Area chart',
  family: 'time',
  data: 'season_matches.csv',
  scope: 'The whole world in 2018, about 16,900 matches, official data',
  shape: '[{ week, value, matches }] one row per week',
  read: 'The height is the average number of points an alliance scored in auto, when robots drive themselves. Most events in the last two weeks are championships for teams that qualified, so part of that jump is a stronger field, not teams getting better.',
  adapt: 'Works for any average over time that starts at zero. Move FINALS_WEEK to the first week of championships.',
}

const FINALS_WEEK = 7

export function prepare({ season_matches }) {
  const played = season_matches.filter((m) => m.red_auto !== null && m.blue_auto !== null)
  return sortBy(summarise(played, 'week', { value: (g) => mean(g.flatMap((m) => [m.red_auto, m.blue_auto])), matches: (g) => g.length }), 'week')
}

export function draw(el, rows) {
  const f = frame(el, { height: 330, margin: { top: 26, right: 24, left: 40 } })
  const x = d3.scaleLinear(d3.extent(rows, (d) => d.week), [0, f.w]), y = d3.scaleLinear([0, d3.max(rows, (d) => d.value)], [f.h, 0]).nice()
  const px = (d) => x(d.week), py = (d) => y(d.value)

  xAxis(f, x, { label: 'Week of the season', values: rows.map((d) => d.week), format: d3.format('d') })
  yAxis(f, y, { label: 'Auto points per alliance' }).select('.axis-label').attr('y', -13)   // clear of the top number
  f.g.append('path').datum(rows).attr('d', d3.area(px, f.h, py)).attr('fill', C.s1).attr('fill-opacity', 0.32)
  f.g.append('path').datum(rows).attr('d', d3.line(px, py)).attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 2.5).attr('stroke-linejoin', 'round')
  refLine(f, { x: FINALS_WEEK, scale: x, label: f.w < 500 ? 'championships' : 'mostly championships from here' })

  const ends = [rows[0], rows.at(-1)]
  f.g.append('g').selectAll('circle').data(ends).join('circle').attr('cx', px).attr('cy', py).attr('r', 4.5).attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 2)
  f.g.append('g').selectAll('text').data(ends).join('text').attr('class', 'strong halo').style('font-size', '17px')
    .attr('x', (d, i) => px(d) + (i ? 6 : 4)).attr('y', (d) => py(d) - 12).attr('text-anchor', (d, i) => (i ? 'end' : 'start')).text((d) => fmt.one(d.value))
  crosshair(f, { xs: rows.map((d) => d.week), x, dots: (_, i) => [{ y: py(rows[i]), color: C.s1 }] },
    (week, i) => ({ title: `Week ${week}`, rows: [['Auto points', fmt.one(rows[i].value), C.s1], ['Matches', fmt.int(rows[i].matches)]] }))
}

export function takeaway(rows) {
  const first = rows[0], last = rows.at(-1), before = rows.findLast((d) => d.week < FINALS_WEEK)
  return `Auto grew from ${fmt.one(first.value)} to ${fmt.one(last.value)} points per alliance, ${fmt.pct(last.value / first.value - 1)} more. Before the championships the gain was ${fmt.one(before.value - first.value)} points, about ${fmt.one((before.value - first.value) / (before.week - first.week))} a week.`
}
