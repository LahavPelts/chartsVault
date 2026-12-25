import { d3, frame, xAxis, legend, crosshair, cat, inkOn, textWidth, C, fmt } from '../../../lib/vault.js'
import { sum } from '../../../lib/stats.js'

export const meta = {
  id: '2018-10',
  title: 'Where were matches played each week?',
  question: 'How did the season move between regionals, districts and the championship?',
  form: 'Streamgraph',
  family: 'time',
  data: 'events.csv',
  scope: 'All 178 official events of 2018, weeks 1 to 8',
  shape: '[{ week, Regionals, Michigan, ... }] matches played, one row per week',
  read: 'The thickness of a band is the number of matches that week. The stream is centred, so only thickness counts, not height. A district is a region where local teams play small events and earn points toward a district championship. Worlds is the world championship.',
  adapt: 'Name the groups you want to follow in NAMES. Everything else goes into “Other districts”.',
}

const NAMES = { fim: 'Michigan', ne: 'New England', ont: 'Ontario', pnw: 'Pacific Northwest' }
const REST = 'Other districts'
const RULER = 300   // height of the little scale bar, in matches
const groupOf = (e) => (e.district ? NAMES[e.district] ?? REST : e.type === 'regional' ? 'Regionals' : 'Worlds')

export function prepare({ events }) {
  const groups = [...new Set(events.map(groupOf))]
  const size = (g, week) => sum(events.filter((e) => groupOf(e) === g && (week === undefined || e.week === week)).map((e) => e.matches))
  const order = d3.sort(groups, (g) => -size(g))
  return [...new Set(events.map((e) => e.week))].sort((a, b) => a - b).map((week) => ({ week, ...Object.fromEntries(order.map((g) => [g, size(g, week)])) }))
}

/** Stacking order from bottom to top: the group that ends the season sits in the middle, the others join the lighter side. */
function centred(names, rows) {
  const total = (n) => d3.sum(rows, (r) => r[n]), [middle, ...others] = d3.sort(names, (n) => -rows.at(-1)[n], (n) => -total(n))
  const below = [], above = []
  for (const n of others) (d3.sum(below, total) <= d3.sum(above, total) ? below : above).push(n)
  return [...below.reverse(), middle, ...above]
}

export function draw(el, rows) {
  const names = Object.keys(rows[0]).filter((k) => k !== 'week'), color = cat(names.filter((n) => n !== REST))
  const f = frame(el, { height: 440, margin: { top: 10, left: 14, right: 14 } })
  const layers = d3.stack().keys(centred(names, rows)).offset(d3.stackOffsetSilhouette)(rows)
  const x = d3.scaleLinear(d3.extent(rows, (d) => d.week), [0, f.w]), y = d3.scaleLinear(d3.extent(layers.flat(2)), [f.h, 0])

  xAxis(f, x, { label: 'Week of the season', values: rows.map((d) => d.week), format: d3.format('d'), grid: true })
  f.g.append('g').selectAll('path').data(layers).join('path')
    .attr('d', d3.area((d) => x(d.data.week), (d) => y(d[0]), (d) => y(d[1])).curve(d3.curveMonotoneX))
    .attr('fill', (l) => color(l.key)).attr('stroke', C.surface).attr('stroke-width', 1.5)

  // slide each name along its band and keep the place with the most free height under the whole word
  const weeks = rows.map((d) => d.week)
  const best = layers.map((l) => {
    const half = textWidth(l.key, 12, 650) / 2 + 5, edge = (side) => d3.scaleLinear(weeks.map(x), l.map((d) => y(d[side])))
    const low = edge(0), high = edge(1)
    const places = d3.range(half, f.w - half + 0.5, 6).map((px) => {
      const under = d3.range(-1, 1.1, 0.25).map((t) => px + t * half), top = d3.max(under, high), bottom = d3.min(under, low)
      return { name: l.key, px, py: (top + bottom) / 2, room: bottom - top }
    })
    return d3.greatest(places, (p) => p.room)
  })
  const spots = best.filter((s) => s.room > 16), left = best.filter((s) => s.room <= 16)
  if (left.length) legend(f, left.map((s) => ({ label: s.name, color: color(s.name) })))
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(spots).join('text').attr('text-anchor', 'middle')
    .attr('x', (s) => s.px).attr('y', (s) => s.py + 4).style('font-weight', 650).style('fill', (s) => (s.name === REST ? C.ink : inkOn(color(s.name)))).text((s) => s.name)
  const ruler = f.g.append('g').attr('transform', `translate(${f.w - 8},${f.h - 10})`)
  ruler.append('path').attr('fill', 'none').attr('stroke', C.ink2).attr('d', `M0,0h6m-3,0v${y(RULER) - y(0)}m-3,0h6`)
  ruler.append('text').attr('class', 'soft').attr('x', -6).attr('text-anchor', 'end').attr('y', (y(RULER) - y(0)) / 2 + 4).text(`${RULER} matches`)
  crosshair(f, { xs: rows.map((d) => d.week), x }, (week, i) => ({
    title: `Week ${week}: ${fmt.int(d3.sum(names, (n) => rows[i][n]))} matches`, rows: d3.sort(names, (n) => -rows[i][n]).filter((n) => rows[i][n]).map((n) => [n, fmt.int(rows[i][n]), color(n)]),
  }))
}

export function takeaway(rows) {
  const names = Object.keys(rows[0]).filter((k) => k !== 'week'), total = (n) => d3.sum(rows, (r) => r[n]), all = d3.sum(names, total)
  const busiest = d3.greatest(rows, (r) => d3.sum(names, (n) => r[n])), district = d3.greatest(Object.values(NAMES), total), share = (n) => fmt.pct(total(n) / all)
  return `Week ${busiest.week} was the busiest with ${fmt.int(d3.sum(names, (n) => busiest[n]))} matches. Regionals played ${share('Regionals')} of all matches this season, and ${district} alone played ${share(district)}.`
}
