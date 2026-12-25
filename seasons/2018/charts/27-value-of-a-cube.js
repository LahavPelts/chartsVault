import { d3, frame, xAxis, yAxis, legend, nearest, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { linearFit, median } from '../../../lib/stats.js'

export const meta = {
  id: '2018-27',
  title: 'How many points is one more cube worth?',
  question: 'When an alliance places one more cube, how much does its driver-control score rise?',
  form: 'Scatter with a trend line and band',
  family: 'relationship',
  data: ['scouting_spartronics4915.csv', 'season_matches.csv'],
  scope: 'Mount Vernon and Glacier Peak 2018, 184 alliances with all three robots scouted',
  shape: '[{ event, match, alliance, cubes, points }] one row per alliance per match',
  read: 'Each dot is one alliance in one match. Cubes were counted by scouts, who miss a few; points are official. The line is the best straight fit, and the shaded band shows where the true line lies with 95% certainty. Dots spread widely because 2018 paid for seconds of ownership, not for cubes.',
  adapt: 'Change CUBES to next season’s scoring columns and the official column to compare with. Keep only matches where every robot was scouted.',
}

const CUBES = ['cubes_own_switch', 'cubes_opp_switch', 'cubes_exchange', 'cubes_scale']

export function prepare({ scouting_spartronics4915, season_matches }) {
  const official = new Map(season_matches.map((m) => [`${m.event} ${m.match}`, m]))
  const clean = scouting_spartronics4915.filter((r) => r.on_schedule === 1 && r.entry === 1 && r.alliance)
  return [...groupBy(clean, (r) => `${r.event} ${r.match} ${r.alliance}`).values()].filter((g) => g.length === 3).map((g) => {
    const { event, match, alliance } = g[0]
    return { event, match, alliance, cubes: d3.sum(g, (r) => d3.sum(CUBES, (c) => r[c])), points: official.get(`${event} ${match}`)[`${alliance}_teleop`] }
  })
}

const fit = (rows) => linearFit(rows.map((d) => d.cubes), rows.map((d) => d.points))

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 28, left: 46, right: 20 } }), { predict, band, slope } = fit(rows)
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.cubes)], [6, f.w - 6]).nice(), y = d3.scaleLinear([0, d3.max(rows, (d) => d.points)], [f.h, 8]).nice()
  const xs = d3.ticks(...d3.extent(rows, (d) => d.cubes), 40)

  legend(f, [{ label: 'One alliance in one match', color: C.s1, shape: 'dot' }, { label: 'Straight-line fit', color: C.ink, shape: 'line' }, { label: '95% band of the line', color: C.muted }])
  xAxis(f, x, { label: 'Cubes placed by the alliance in driver control' })
  yAxis(f, y, { label: 'Official driver-control points' })
  f.g.append('path').attr('d', d3.area((v) => x(v), (v) => y(band(v)[0]), (v) => y(band(v)[1]))(xs)).attr('fill', C.muted).attr('opacity', 0.55)
  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.cubes)).attr('cy', (d) => y(d.points)).attr('r', 4.5)
    .attr('fill', C.s1).attr('fill-opacity', 0.65).attr('stroke', C.surface).attr('stroke-width', 1)
  f.g.append('path').attr('d', d3.line(x, (v) => y(predict(v)))(xs)).attr('stroke', C.ink).attr('stroke-width', 2.5)

  f.g.append('text').attr('class', 'strong halo').attr('x', f.w).attr('y', f.h - 12).attr('text-anchor', 'end').style('font-size', '14px').text(`About ${fmt.int(slope)} points per cube`)
  nearest(f, rows, { x: (d) => x(d.cubes), y: (d) => y(d.points), r: 4.5 }, (d) => ({ title: `${d.event} ${d.match}, ${d.alliance}`, rows: [['Cubes', d.cubes], ['Points', d.points], ['The line expects', fmt.int(predict(d.cubes))]] }))
}

export function takeaway(rows) {
  const { slope, r2, predict } = fit(rows), miss = median(rows.map((d) => Math.abs(d.points - predict(d.cubes))))
  return `One more cube goes with about ${fmt.int(slope)} more points. But cubes explain only ${fmt.pct(r2)} of the differences: half of the alliances end more than ${fmt.int(miss)} points away from the line. When a cube lands and how long it holds the switch or scale matters too.`
}
