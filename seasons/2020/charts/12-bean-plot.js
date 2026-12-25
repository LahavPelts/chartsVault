import { d3, frame, xAxis, yAxis, legend, tip, seq, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { kde, mean } from '../../../lib/stats.js'

export const meta = {
  id: '2020-12',
  title: 'Does the starting spot change the auto score?',
  question: 'Do robots that start on the right, in the center or on the left score more power cells in auto?',
  form: 'Bean plot',
  family: 'distribution',
  data: 'scouting_6328_chezy2021.csv',
  scope: 'Chezy Champs, an off-season event in October 2021 with the 2020 game: 65 qualification matches, robots with 2 or more starts from a spot',
  shape: '[{ spot, team, starts, value }] one row per robot and starting spot, value = average cells in auto',
  read: 'Each short line is one robot: its average number of power cells in auto (the first 15 seconds) from that spot, counted by scouts. The bean around the lines is wide where many robots are alike. The long line is the average of the bean, the dashed line the average of all short lines. Teams choose their spot, so good shooters may simply prefer the right. Left and right are as the driver sees them; right is the side of the goal.',
  adapt: 'Works for any group: start spots, drivetrains, shooting places. Change SPOTS and VALUE.',
}

const VALUE = 'auto_cells'
const SPOTS = { left: 'Left', center: 'Center', right: 'Right, near the goal' }
const MIN_STARTS = 2

export function prepare({ scouting_6328_chezy2021: scouting }) {
  return Object.entries(SPOTS).flatMap(([key, spot]) => [...groupBy(scouting.filter((r) => r.start_position === key), 'team')]
    .filter(([, g]) => g.length >= MIN_STARTS)
    .map(([team, g]) => ({ spot, team, starts: g.length, value: mean(g.map((r) => r[VALUE])) })))
}

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 26, left: 26, right: 6, bottom: 52 } })
  const groups = [...groupBy(rows, 'spot')], x = d3.scaleBand(groups.map(([s]) => s), [0, f.w]).padding(0.08), mid = (s) => x(s) + x.bandwidth() / 2
  const highest = d3.max(rows, (d) => d.value) + 1.5, y = d3.scaleLinear([0, highest], [f.h, 0]), width = 0.5   // one smoothing for all beans, so their shapes compare
  const beans = groups.map(([spot, g]) => ({ spot, g, average: mean(g.map((d) => d.value)), shape: kde(g.map((d) => d.value), width) }))
  const grid = d3.range(0, highest + 0.01, 0.1), half = d3.scaleLinear([0, d3.max(beans, (b) => d3.max(grid, b.shape))], [0, x.bandwidth() / 2])

  legend(f, [{ label: 'One robot', color: C.s1, shape: 'line' }, { label: 'Average of the spot', color: C.ink, shape: 'line' }, { label: 'Average of all spots', color: C.ink2, shape: 'dash' }])
  const axis = xAxis(f, x)
  axis.selectAll('.tick').append('text').attr('y', 32).style('fill', C.ink2).text((s) => `${beans.find((b) => b.spot === s).g.length} robots`)
  if (f.w < 450) axis.selectAll('.tick text:first-of-type').text((s) => s.split(',')[0])
  yAxis(f, y, { label: 'Power cells in auto', values: d3.range(highest) })

  f.g.append('g').selectAll('path').data(beans).join('path').attr('fill', seq([0, 1])(0.15))
    .attr('d', (b) => d3.area().y((v) => y(v)).x0((v) => mid(b.spot) - half(b.shape(v))).x1((v) => mid(b.spot) + half(b.shape(v)))(grid))
  const all = mean(rows.map((d) => d.value))
  f.g.append('line').attr('class', 'ref').attr('x2', f.w).attr('y1', y(all)).attr('y2', y(all))

  // robots with the same average add up to one longer line, as in the original bean plot
  const lines = beans.flatMap((b) => [...groupBy(b.g, 'value')].map(([value, g]) => ({ ...b, value, robots: g })))
  const reach = (d) => Math.min(x.bandwidth() / 2, 15 * d.robots.length)
  f.g.append('g').attr('stroke', C.s1).attr('stroke-width', 2).selectAll('line').data(lines).join('line')
    .attr('x1', (d) => mid(d.spot) - reach(d)).attr('x2', (d) => mid(d.spot) + reach(d)).attr('y1', (d) => y(d.value)).attr('y2', (d) => y(d.value))
  f.g.append('g').attr('stroke', C.ink).attr('stroke-width', 3).selectAll('line').data(beans).join('line')
    .attr('x1', (b) => x(b.spot)).attr('x2', (b) => x(b.spot) + x.bandwidth()).attr('y1', (b) => y(b.average)).attr('y2', (b) => y(b.average))
  f.g.append('g').selectAll('text').data(beans).join('text').attr('class', 'strong halo').attr('x', (b) => x(b.spot) + x.bandwidth()).attr('y', (b) => y(b.average) + (b.average < all && y(b.average) - y(all) < 20 ? 17 : -6)).attr('text-anchor', 'end').style('font-size', '13px').text((b) => fmt.one(b.average))
  const hits = f.g.append('g').selectAll('rect').data(lines).join('rect').attr('x', (d) => mid(d.spot) - reach(d) - 4).attr('width', (d) => 2 * reach(d) + 8).attr('y', (d) => y(d.value) - 4).attr('height', 8).attr('fill', 'transparent')
  tip(hits, (d) => ({ title: d.spot, rows: [['Power cells in auto', fmt.one(d.value), C.s1], [d.robots.length > 1 ? 'Robots' : 'Robot', d.value ? d.robots.map((r) => r.team).join(', ') : d.robots.length]] }), { focus: false })
}

export function takeaway(rows) {
  const spots = [...groupBy(rows, 'spot')].map(([spot, g]) => ({ spot: spot.split(',')[0].toLowerCase(), average: mean(g.map((d) => d.value)) })).sort((a, b) => b.average - a.average)
  const [best, , last] = spots, start = rows.filter((d) => d.spot.toLowerCase().startsWith(best.spot))
  return `Robots that start ${best.spot === 'center' ? 'in the' : 'on the'} ${best.spot} score ${fmt.one(best.average)} cells in auto, against ${fmt.one(last.average)} from the ${last.spot}. The spot is no guarantee: ${start.filter((d) => d.value < last.average).length} of those ${start.length} robots score less than that.`
}
