import { d3, bar, legend, rampLegend, seq, inkOn, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { field } from '../../../lib/field.js'

export const meta = {
  id: '2016-32',
  title: 'Where do robots shoot from?',
  question: 'Which parts of the courtyard do robots shoot from, and how often do they score there?',
  form: 'Zone-shaded field map',
  family: 'field',
  data: 'cycles_cpr3663.csv',
  scope: 'Glacier Peak district event 2016, 70 of 76 qualification matches',
  shape: '[{ zone, name, shots, made, rate, x, y }] one row per zone, busiest first',
  read: 'The courtyard is the area in front of the tower. Zones with a stronger colour had more shots, at the high and low goals together. The numbers are shots and the small letters are zone names. Zones are approximate: scouts wrote one letter for the area where a robot shot most in that part of the match, so this is not an exact position.',
  adapt: 'Give each zone a centre in metres, or the key of a shape in season.json (see RAMPS). A grid of 5 by 3 is enough for people to fill in by hand.',
}

const EVENT = '2016wasno', ENOUGH = 10                      // shots needed before we print an accuracy
const RAMPS = { X: ['Left ramp', 'blue_ramp_left'], Y: ['Centre ramp', 'blue_ramp_center'], Z: ['Right ramp', 'blue_ramp_right'] }
const CELL = { w: 1.625, h: 1.341 }                          // metres: the courtyard cut in 3 rows and 5 lanes

export function prepare({ cycles_cpr3663 }) {
  const shots = cycles_cpr3663.filter((r) => r.event === EVENT && r.zone)
  return sortBy([...groupBy(shots, 'zone')].map(([zone, g]) => {
    const total = d3.sum(g, (r) => r.shots), made = d3.sum(g, (r) => r.success * r.shots)
    return { zone, name: RAMPS[zone]?.[0] ?? `Courtyard ${zone}`, shots: total, made, rate: made / total, high: d3.sum(g.filter((r) => r.goal === 'high'), (r) => r.shots), x: g[0].zone_x_m, y: g[0].zone_y_m }
  }), 'shots', 'desc')
}

export function draw(el, rows, { season }) {
  const wide = el.clientWidth >= 600, f = field(el, season, { half: 'blue', maxHeight: 480, margin: { right: wide ? 232 : 8 }, labels: { blue_secret_passage: 'Secret passage' } })
  const color = seq([0, rows[0].shots]), shape = (key) => season.field.elements.find((e) => e.key === key)
  rampLegend(f, color, { label: 'Shots' })
  if (wide) legend(f, [{ label: 'Scored', color: C.s1 }, { label: 'Missed', color: C.muted }])

  const outline = (d) => (RAMPS[d.zone] ? `M${shape(RAMPS[d.zone][1]).points.map((p) => [f.X(p[0]), f.Y(p[1])]).join('L')}Z`
    : `M${f.X(Math.max(0, d.x - CELL.w / 2))},${f.Y(d.y + CELL.h / 2)}h${CELL.w * f.k}v${CELL.h * f.k}h${-CELL.w * f.k}z`)
  const drawn = [...rows].sort((a, b) => !!RAMPS[a.zone] - !!RAMPS[b.zone])   // ramps lie on top of the courtyard grid
  const zones = f.g.append('g').selectAll('path').data(drawn).join('path').attr('d', outline).attr('fill', (d) => color(d.shots)).attr('stroke', C.surface).attr('stroke-width', 2)
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(rows).join('text').attr('class', 'strong').attr('text-anchor', 'middle')
    .attr('x', (d) => f.X(d.x)).attr('y', (d) => f.Y(d.y) + (RAMPS[d.zone] ? 4 : -4)).style('font-size', wide ? '13px' : '11px').style('fill', (d) => inkOn(color(d.shots))).text((d) => d.shots)
  const place = f.g.append('g').style('pointer-events', 'none')
  place.selectAll('text').data(rows.filter((d) => !RAMPS[d.zone])).join('text').attr('x', (d) => f.X(Math.max(0, d.x - CELL.w / 2)) + 5).attr('y', (d) => f.Y(d.y + CELL.h / 2) + 13)
    .style('fill', (d) => inkOn(color(d.shots))).text((d) => d.zone)
  place.append('text').attr('class', 'soft halo').attr('text-anchor', 'middle').attr('transform', `translate(${f.X(0.22)},${f.Y(4.33)}) rotate(-90)`).text('Tower')
  place.append('text').attr('class', 'soft halo').attr('text-anchor', 'middle').attr('transform', `translate(${f.X(5.47)},${f.Y(3.35)}) rotate(-90)`).text('Defenses')
  const about = (d) => ({ title: d.name, rows: [['Shots', d.shots], ['Scored', `${d.made} (${fmt.pct(d.rate)})`], ['At the high goal', d.high]] })
  tip(zones, about)
  if (!wide) return

  const list = rows.filter((d) => d.shots >= ENOUGH), x = d3.scaleLinear([0, rows[0].shots], [0, 200]), side = f.g.append('g').attr('transform', `translate(${f.w + 24},6)`)
  side.append('text').attr('class', 'soft').attr('y', 4).text(`Zones with ${ENOUGH} shots or more`)
  const line = side.selectAll('g').data(list).join('g').attr('transform', (d, i) => `translate(0,${26 + i * 54})`)
  line.append('text').attr('class', 'strong').style('font-size', '12px').text((d) => d.name)
  line.append('text').attr('x', 200).attr('text-anchor', 'end').text((d) => `${fmt.pct(d.rate)} scored`)
  line.append('rect').attr('y', 8).attr('width', (d) => x(d.made)).attr('height', 14).attr('fill', C.s1)
  line.append('path').attr('d', (d) => (d.shots > d.made ? bar(x(d.made) + 2, 8, x(d.shots - d.made) - 2, 14) : '')).attr('fill', C.muted)
  tip(line, about)
}

export function takeaway(rows) {
  const total = d3.sum(rows, (d) => d.shots), ramps = rows.filter((d) => d.zone === 'X' || d.zone === 'Z'), far = rows.find((d) => !RAMPS[d.zone]), share = d3.sum(ramps, (d) => d.shots) / total
  return `${fmt.pct(share)} of the ${total} shots came from the two side ramps, right in front of the low goals, and ${fmt.pct(d3.sum(ramps, (d) => d.made) / d3.sum(ramps, (d) => d.shots))} of those scored. ${far.name} was the busiest spot away from the tower: ${far.shots} shots, ${fmt.pct(far.rate)} scored.`
}
