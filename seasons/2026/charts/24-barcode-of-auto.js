import { d3, frame, xAxis, crosshair, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { median } from '../../../lib/stats.js'

export const meta = {
  id: '2026-24',
  title: 'When do robots cross the line in auto?',
  question: 'How many seconds pass between leaving, coming back and leaving again?',
  form: 'Barcode timeline',
  family: 'time',
  data: 'scouting_3128.csv',
  scope: 'Curie division 2026, 126 autos for which a scout wrote down line crossings',
  shape: '[{ crossing, second }] one row per crossing; crossing 1 is the first of that robot in that auto',
  read: 'Auto lasts 20 seconds, from left to right. Every thin line is one robot crossing a line on the floor. The rows count the crossings of a robot: its first, its second and so on. A dark block means many robots crossed at the same moment. The orange mark is the median: half crossed earlier, half later. Scouts nearly always wrote whole seconds, so lines of the same second are drawn side by side inside that second. They did not write which line it was, and only about one auto in six has these times, so read it as a rhythm and not as exact numbers.',
  adapt: 'Works for any list of times: shots, cycles, climbs. The times must be joined by | in one column. Set LENGTH to the length of the part you watch.',
}

const LENGTH = 20, ROWS = 5   // seconds in auto, and how many crossings to show

export function prepare({ scouting_3128 }) {
  // a few rows name the line they timed; they measure something else, so they are not mixed in
  const autos = scouting_3128.filter((r) => r.auto_line_times !== null && r.auto_line_type === null)
  return autos.flatMap((r) => String(r.auto_line_times).split('|').slice(0, ROWS).map((left, i) => ({ crossing: i + 1, second: LENGTH - left })))
}

export function draw(el, rows) {
  const groups = d3.sort([...groupBy(rows, 'crossing')], (d) => d[0]).map(([crossing, g]) => ({ crossing, n: g.length, mid: median(g.map((d) => d.second)), g }))
  const wide = (el.clientWidth || 720) >= 500, f = frame(el, { height: groups.length * 66 + 66, margin: { top: 24, left: wide ? 108 : 62, right: 22 } })
  const x = d3.scaleLinear([-0.5, LENGTH + 0.5], [0, f.w]), y = d3.scaleBand(groups.map((d) => d.crossing), [0, f.h]).paddingInner(0.42).paddingOuter(0.12), cell = x(1) - x(0)
  xAxis(f, x, { label: 'Seconds since the start of auto', values: d3.range(0, LENGTH + 1, wide ? 2 : 5) })

  for (const { crossing, n, mid, g } of groups) {
    const row = f.g.append('g').attr('transform', `translate(0,${y(crossing)})`), high = y.bandwidth()
    row.append('rect').attr('width', f.w).attr('height', high).attr('fill', C.faint)
    // n lines of one second are spread evenly over 86% of that second
    const lines = [...groupBy(g, (d) => Math.round(d.second)).entries()].flatMap(([s, same]) => same.map((d, i) => x(s) + cell * 0.86 * ((i + 0.5) / same.length - 0.5)))
    row.append('g').attr('stroke', C.ink).attr('stroke-width', wide ? 1.1 : 0.8).selectAll('line').data(lines).join('line').attr('x1', (d) => d).attr('x2', (d) => d).attr('y2', high)
    row.append('path').attr('fill', C.s2).attr('stroke', C.surface).attr('d', `M${x(mid)},-1l-6,-9h12z`)
    row.append('text').attr('class', 'strong halo').attr('x', x(mid) + 10).attr('y', -2).text(`${fmt.auto(mid)} s`)
    const label = row.append('text').attr('x', -f.margin.left + 2).attr('y', high / 2 - 2)
    label.append('tspan').attr('class', 'strong').style('font-weight', 650).style('font-size', '12px').text(wide ? `${fmt.nth(crossing)} crossing` : fmt.nth(crossing))
    label.append('tspan').attr('x', -f.margin.left + 2).attr('dy', 14).style('fill', C.ink2).text(wide ? `${n} autos` : `n = ${n}`)
  }
  crosshair(f, { xs: d3.range(0, LENGTH + 1), x }, (s) => ({ title: `${s} seconds after the start`, rows: groups.map((d) => [`${fmt.nth(d.crossing)} crossing`, d.g.filter((q) => Math.round(q.second) === s).length]) }))
}

export function takeaway(rows) {
  const mid = (n) => median(rows.filter((d) => d.crossing === n).map((d) => d.second)), n = (c) => rows.filter((d) => d.crossing === c).length
  return `The usual rhythm: cross at the start, again after ${fmt.auto(mid(2))} seconds, after ${fmt.auto(mid(3))} and after ${fmt.auto(mid(4))}. ` +
    `${n(4)} of ${n(1)} autos had at least four crossings, which fits two trips out and back in one auto.`
}
