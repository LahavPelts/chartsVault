import { d3, frame, rampLegend, tip, seq, C, fmt, inkOn } from '../../../lib/vault.js'
import { groupBy, top } from '../../../lib/data.js'
import { mean, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2022-33',
  title: 'Do the best robots shoot from the same places?',
  question: 'From which zones do the seven strongest robots score their balls?',
  form: 'Small-multiple fields',
  family: 'field',
  data: ['cycles_wildstang.csv', 'scouting_wildstang.csv'],
  scope: 'Newton division 2022, the 7 robots with the most scouted points, 10 qualification matches each',
  shape: '[{ team, points, balls, zones: { fender, tarmac, launch_pad, open_field } }] one row per robot, most points first; zones are shares of its balls',
  read: 'Each small map is the blue half of the field with the hub at the right. The number in a zone is the share of the robot’s balls that were scored from there, and the colour shows the same share. '
    + 'Scouts wrote down a zone, not an exact spot, so the whole zone is filled. The tarmac is the marked area around the hub, the fender is the wall of the hub, the launch pads are two protected plates at the hangar. Red matches are shown on the same blue half. Tarmac was the answer already filled in on the scouts’ form, so its share may be a little too high.',
  adapt: 'Change EVENT and SHOW. For another field, list the zones in ZONES with the names of their shapes in season.json.',
}

const EVENT = '2022new', SHOW = 7
const EDGE = 9.5   // metres from the blue wall, just past the hub
const ZONES = [   // spot = where the number is written, in metres
  { zone: 'open_field', name: 'Open field', shapes: [], spot: [3.1, 3.2] },
  { zone: 'tarmac', name: 'Tarmac', shapes: ['blue_tarmac_hangar_side', 'blue_tarmac_terminal_side'], spot: [6.35, 4.5] },
  { zone: 'launch_pad', name: 'Launch pad', shapes: ['blue_launch_pad_1', 'blue_launch_pad_2'], spot: [1.75, 6.6] },
  { zone: 'fender', name: 'Fender', shapes: ['hub_lower'], spot: [8.2, 6.3] },
]

export function prepare({ cycles_wildstang, scouting_wildstang }) {
  const points = [...groupBy(scouting_wildstang.filter((r) => r.event === EVENT), 'team')].map(([team, g]) => ({ team, points: mean(g.map((r) => r.auto_cargo_points + r.teleop_cargo_points + r.climb_points)) }))
  const made = (g) => sum(g.map((r) => r.high_made + r.low_made))
  return top(points, SHOW, 'points').map((d) => {
    const cycles = cycles_wildstang.filter((r) => r.event === EVENT && r.team === d.team), balls = made(cycles)
    return { ...d, balls, zones: Object.fromEntries(ZONES.map(({ zone }) => [zone, made(cycles.filter((r) => r.location === zone)) / balls])) }
  })
}

export function draw(el, rows, { season }) {
  const width = el.clientWidth || 720, small = width < 520, across = small ? 2 : 4, gap = 10
  const cell = (width - 4 - gap * (across - 1)) / across, k = cell / EDGE, tall = season.field.widthM * k, step = tall + 48
  const f = frame(el, { height: Math.ceil((rows.length + 1) / across) * step + 4, margin: { top: 4, bottom: 0, left: 2, right: 2 } })
  const color = seq([0, 1]), X = (m) => m * k, Y = (m) => tall - m * k
  rampLegend(f, color, { label: 'Share of its balls', format: fmt.pct })

  const panels = f.g.append('g').selectAll('g').data([null, ...rows]).join('g').attr('transform', (d, i) => `translate(${(i % across) * (cell + gap)},${Math.floor(i / across) * step})`)
  panels.each(function (row) {
    const g = d3.select(this), fill = (z) => (row ? color(row.zones[z.zone]) : C.faint)
    const marks = g.selectAll('path').data(ZONES).join('path').attr('d', (z) => shape(z, season, X, Y, cell, tall))
      .attr('fill', fill).attr('stroke', C.surface).attr('stroke-width', 1.5)
    if (row) tip(marks, (z) => ({ title: `${row.team}, ${z.name.toLowerCase()}`, rows: [['Share of its balls', fmt.pct(row.zones[z.zone])], ['Balls scored there', fmt.int(row.zones[z.zone] * row.balls)]] }))
    else marks.attr('stroke', C.ink2).attr('stroke-width', 1)
    g.append('circle').attr('cx', X(8.23)).attr('cy', Y(4.115)).attr('r', X(0.61)).attr('fill', C.surface).attr('stroke', C.ink2).style('pointer-events', 'none')
    g.append('g').style('pointer-events', 'none').attr('text-anchor', 'middle').selectAll('text').data(ZONES.filter((z) => !row || row.zones[z.zone] >= 0.005)).join('text')
      .attr('class', row ? 'strong' : '').attr('x', (z) => X(z.spot[0])).attr('y', (z) => Y(z.spot[1]) + 4)
      .style('font-size', (z) => (row ? (z.zone === 'open_field' ? '16px' : '11px') : z.zone === 'tarmac' ? '10px' : '11px'))
      .style('fill', (z) => (row ? inkOn(z.zone === 'tarmac' ? fill(z) : fill(ZONES[0])) : C.ink)).text((z) => (row ? fmt.pct(row.zones[z.zone]) : z.name))
    g.append('text').attr('class', 'strong').attr('y', tall + 16).style('font-size', '13px').text(row ? row.team : 'The zones')
    g.append('text').attr('class', 'soft').attr('y', tall + 31).text(row ? `${fmt.one(row.points)} points a match` : 'hub on the right')
  })
}
/** Outline of a zone. The open field is the whole panel, the fender a ring around the hub, a launch pad a square around its thin plate. */
function shape({ zone, shapes }, season, X, Y, w, h) {
  if (!shapes.length) return `M0,0h${w}v${h}h${-w}z`
  return shapes.map((key) => {
    const e = season.field.elements.find((q) => q.key === key)
    if (zone === 'fender') { const r = X(1); return `M${X(e.x) - r},${Y(e.y)}a${r},${r} 0 1 0 ${2 * r},0a${r},${r} 0 1 0 ${-2 * r},0` }
    if (zone === 'launch_pad') { const s = X(0.8), y = Math.max(0, Math.min(h - s, Y(e.y + e.h / 2) - s / 2)); return `M${X(e.x) - s / 2},${y}h${s}v${s}h${-s}z` }
    return `M${e.points.map(([x, y]) => [X(x), Y(y)]).join('L')}Z`
  }).join('')
}

export function takeaway(rows) {
  const open = rows.filter((d) => d.zones.open_field > 0.5), odd = d3.greatest(rows, (d) => d.zones.tarmac)
  return `Mostly. ${open.length} of these ${rows.length} robots score more than half of their balls from the open field. ${odd.team} does the opposite: ${fmt.pct(odd.zones.tarmac)} of its balls come from the tarmac, close to the hub, and it still scores ${fmt.one(odd.points)} points a match.`
}
