import { d3, frame, xAxis, yAxis, crosshair, cat, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2018-09',
  title: 'Which part of the match grew the most?',
  question: 'How did auto, teleop and endgame points each change from week 1 to the championship?',
  form: 'Stacked area',
  family: 'time',
  data: 'season_matches.csv',
  scope: 'The whole world in 2018, about 16,900 matches, official data without foul points',
  shape: '[{ week, Auto, Teleop, Endgame }] average points per alliance, one row per week',
  read: 'The top edge is what an average alliance scored by itself. Each band is one part of the match, and its thickness is the points it added. Endgame is the last 30 seconds: climbing or parking. Weeks 7 and 8 are mostly championships, so stronger teams explain part of that jump.',
  adapt: 'List the parts in PARTS from bottom to top. Put a steady part at the bottom, because only the bottom band has a flat base.',
}

const PARTS = { Endgame: 'endgame', Auto: 'auto', Teleop: 'teleop' }

export function prepare({ season_matches }) {
  const played = season_matches.filter((m) => m.red_auto !== null && m.blue_auto !== null)
  return d3.sort(groupBy(played, 'week'), (d) => d[0]).map(([week, g]) => ({
    week, ...Object.fromEntries(Object.entries(PARTS).map(([name, column]) => [name, mean(g.flatMap((m) => [m[`red_${column}`], m[`blue_${column}`]]))])),
  }))
}

export function draw(el, rows) {
  const names = Object.keys(PARTS), COLOR = cat(['Auto', 'Teleop', 'Endgame']), phone = (el.clientWidth || 720) < 500
  const f = frame(el, { height: 430, margin: { top: 26, right: phone ? 62 : 84, left: 42 } })
  const layers = d3.stack().keys(names)(rows)
  const x = d3.scaleLinear(d3.extent(rows, (d) => d.week), [0, f.w]), y = d3.scaleLinear([0, d3.max(layers.at(-1), (d) => d[1])], [f.h, 0]).nice()

  xAxis(f, x, { label: 'Week of the season', values: rows.map((d) => d.week), format: d3.format('d') })
  yAxis(f, y, { label: 'Points per alliance' }).select('.axis-label').attr('y', -13)   // clear of the top number
  f.g.append('g').selectAll('path').data(layers).join('path')
    .attr('d', d3.area((d) => x(d.data.week), (d) => y(d[0]), (d) => y(d[1]))).attr('fill', (l) => COLOR(l.key)).attr('fill-opacity', 0.45)
  f.g.append('g').attr('fill', 'none').attr('stroke-width', 2.5).attr('stroke-linejoin', 'round').selectAll('path').data(layers).join('path')
    .attr('d', d3.line((d) => x(d.data.week), (d) => y(d[1]))).attr('stroke', (l) => COLOR(l.key))

  // the first and last thickness of each band, written where the band begins and ends
  const ends = layers.flatMap((l) => [{ name: l.key, d: l[0], first: true }, { name: l.key, d: l.at(-1) }])
  const label = f.g.append('g').style('pointer-events', 'none').selectAll('text').data(ends).join('text')
    .attr('transform', (e) => `translate(${e.first ? 8 : f.w + 8},${(y(e.d[0]) + y(e.d[1])) / 2 + (e.first ? 5 : -2)})`)
  label.append('tspan').style('font-weight', 650).style('font-size', '15px').text((e) => fmt.int(e.d.data[e.name]))
  label.filter((e) => !e.first).append('tspan').attr('x', 0).attr('dy', 15).text((e) => e.name)

  crosshair(f, { xs: rows.map((d) => d.week), x, dots: (_, i) => layers.map((l) => ({ y: y(l[i][1]), color: COLOR(l.key) })) },
    (week, i) => ({ title: `Week ${week}`, rows: [...names].reverse().map((n) => [n, fmt.one(rows[i][n]), COLOR(n)]).concat([['Together', fmt.one(d3.sum(names, (n) => rows[i][n]))]]) }))
}

export function takeaway(rows) {
  const first = rows[0], last = rows.at(-1), rise = Object.keys(PARTS).map((name) => ({ name, share: last[name] / first[name] - 1, points: last[name] - first[name] }))
  const fast = d3.greatest(rise, (d) => d.share), big = d3.greatest(rise, (d) => d.points)
  return `${fast.name} grew fastest: ${fmt.pct(fast.share)} more points than in week ${first.week}. In plain points ${big.name === fast.name ? 'it also won' : `${big.name.toLowerCase()} added the most`}, ${fmt.signed(big.points, 0)} per alliance.`
}
