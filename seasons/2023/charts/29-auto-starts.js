import { d3, rampLegend, legend, tip, seq, inkOn, C, fmt } from '../../../lib/vault.js'
import { field, toBlue } from '../../../lib/field.js'
import { groupBy, uniqueBy } from '../../../lib/data.js'

export const meta = {
  id: '2023-29',
  title: 'Where do robots start, and where does it pay?',
  question: 'Which starting places are popular, and which ones bring the most points in auto?',
  form: 'Start position map',
  family: 'field',
  data: 'scouting_3176.csv',
  scope: 'Mishawaka district event 2023 (week 1), scouted robots in 66 qualification matches',
  shape: '[{ x, y, starts, points, pieces, balanced }] one row per box of the start map, in metres',
  read: 'Each square is a box that scouts tapped on a small field picture. A bigger square means more starts, a stronger colour more points in auto (the first 15 seconds): pieces, leaving the community and balancing on the charge station. The list adds up the boxes of each lane. Red robots are mirrored to the blue side. The boxes are 1.4 m wide, so this is a rough map, and scouts at this event wrote down about 85% of the pieces.',
  adapt: 'Use the centre of any box or zone your scouts can tap. Put next season’s auto actions and their points in autoPoints().',
}

const COLUMNS = 12, ROWS = 6     // the scouting app divides the field picture into this many boxes
const ENOUGH = 10                // boxes with fewer starts get no colour, their average means little
const LANES = ['Cable side', 'Centre, cable half', 'Centre, open half', 'Open side']   // from the bottom of the map to the top
const autoPoints = (r) => 3 * (r.auto_low_cones + r.auto_low_cubes) + 4 * (r.auto_mid_cones + r.auto_mid_cubes) + 6 * (r.auto_high_cones + r.auto_high_cubes)
  + (r.mobility ? 3 : 0) + ({ docked: 8, engaged: 12 }[r.auto_charge] ?? 0)

export function prepare({ scouting_3176 }, season) {
  const { lengthM, widthM, elements } = season.field
  const community = elements.find((e) => e.key === 'blue_community').points, front = d3.max(community, (p) => p[0]), side = d3.max(community, (p) => p[1])
  const seen = uniqueBy(scouting_3176.filter((r) => r.start_x_m !== null && r.team !== null), (r) => `${r.match} ${r.team}`)
  // a tap outside the community is a mistake, robots must start inside it
  const starts = seen.map((r) => ({ ...r, ...toBlue(season, { x: r.start_x_m, y: r.start_y_m, alliance: r.alliance }) })).filter((r) => r.x < front && r.y < side)
  const box = (r) => [Math.floor((r.x / lengthM) * COLUMNS), Math.floor((r.y / widthM) * ROWS)]
  return [...groupBy(starts, (r) => String(box(r))).values()].map((g) => {
    const [column, lane] = box(g[0])
    return {
      x: ((column + 0.5) * lengthM) / COLUMNS, y: ((lane + 0.5) * widthM) / ROWS, lane, starts: g.length,
      points: d3.mean(g, autoPoints), pieces: d3.mean(g, (r) => r.auto_pieces), balanced: d3.mean(g, (r) => +(r.auto_charge === 'engaged')),
    }
  }).sort((a, b) => b.starts - a.starts)
}

const byLane = (rows) => d3.groups(rows, (d) => d.lane).map(([lane, g]) => {
  const starts = d3.sum(g, (d) => d.starts), average = (key) => d3.sum(g, (d) => d[key] * d.starts) / starts
  return { lane, name: LANES[lane], y: g[0].y, starts, points: average('points'), balanced: average('balanced') }
}).sort((a, b) => b.points - a.points)

export function draw(el, rows, { season }) {
  const wide = (el.clientWidth || 720) >= 560, lanes = byLane(rows)
  const f = field(el, season, {
    half: 'blue', maxHeight: 470, margin: { right: wide ? 232 : 8 },
    labels: { red_loading_zone: 'Loading zone of the other alliance', blue_charge_station: wide ? 'Charge station' : 'Station' },
  })
  const paint = seq([0, 12]), size = (d) => 1.28 * f.k * Math.sqrt(d.starts / d3.max(rows, (q) => q.starts)), fill = (d) => (d.starts >= ENOUGH ? paint(d.points) : C.muted)

  rampLegend(f, paint, { label: 'Points in auto' })
  legend(f, [{ label: `fewer than ${ENOUGH} starts`, color: C.muted }])
  f.base.selectAll('path').attr('opacity', 0.6)
  const marks = f.g.append('g').selectAll('rect').data(rows).join('rect')
    .attr('x', (d) => f.X(d.x) - size(d) / 2).attr('y', (d) => f.Y(d.y) - size(d) / 2).attr('width', size).attr('height', size).attr('rx', 3)
    .attr('fill', fill).attr('stroke', C.surface).attr('stroke-width', 2)
  const large = rows.filter((d) => size(d) > 26)
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(large).join('text').attr('class', 'strong')
    .attr('x', (d) => f.X(d.x)).attr('y', (d) => f.Y(d.y) + 5).attr('text-anchor', 'middle').style('font-size', wide ? '15px' : '12px')
    .style('fill', (d) => inkOn(fill(d))).text((d) => d.starts)

  if (wide) {
    const side = f.g.append('g').selectAll('g').data(lanes).join('g').attr('transform', (d) => `translate(${f.w + 20},${f.Y(d.y)})`)
    side.append('text').attr('class', 'strong').attr('y', -12).style('font-size', '13px').text((d) => d.name)
    side.append('text').attr('y', 6).style('font-size', '13px').text((d) => `${fmt.one(d.points)} points a start`)
    side.append('text').attr('class', 'soft').attr('y', 23).text((d) => `${d.starts} starts, balanced in ${fmt.pct(d.balanced)}`)
  }
  tip(marks, (d) => ({
    title: `${LANES[d.lane]}, ${fmt.one(d.x)} m from the wall`,
    rows: [['Starts', d.starts], ['Points in auto', fmt.one(d.points)], ['Pieces in auto', fmt.two(d.pieces)], ['Balanced', fmt.pct(d.balanced)]],
  }))
}

export function takeaway(rows) {
  const lanes = byLane(rows), [best] = lanes, popular = d3.greatest(lanes, (d) => d.starts)
  if (best === popular) return `${best.name} is both the most used start (${best.starts} times) and the best paid, with ${fmt.one(best.points)} points in auto.`
  return `Most used: ${popular.name.toLowerCase()}, ${popular.starts} starts worth ${fmt.one(popular.points)} points each. Best paid: ${best.name.toLowerCase()}, with ${fmt.one(best.points)} points, because ${fmt.pct(best.balanced)} of those robots balance on the charge station, against ${fmt.pct(popular.balanced)}.`
}
