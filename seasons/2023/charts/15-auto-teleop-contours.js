import { d3, frame, xAxis, yAxis, legend, labelPoints, tip, seq, C, fmt } from '../../../lib/vault.js'
import { summarise } from '../../../lib/data.js'
import { mean, median, sd, quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2023-15',
  title: 'Where is the crowd, and who is outside it?',
  question: 'What is a normal mix of auto and teleop points, and which robots go beyond it?',
  form: 'Density contours',
  family: 'relationship',
  data: 'scouting_spam180.csv',
  scope: 'Curie division 2023, 78 robots, 128 scouted qualification matches',
  shape: '[{ team, matches, auto, teleop, density }] one row per robot, averages per match',
  read: 'Read it like a mountain map: the stronger the colour, the more robots are found there. The outer line holds nine of ten robots. Only robots outside it are drawn as dots, and the strong ones have a name. Points are for cones and cubes only, counted by scouts.',
  adapt: 'Works for any two averages per robot. Change auto and teleop in prepare(). It needs about 40 robots or more to give a smooth shape.',
}

// share of robots inside each contour line, from the outer line to the peak
const INSIDE = [0.9, 0.75, 0.5, 0.25]
const NAMES = ['9 in 10 robots', '3 in 4', 'half', 'the densest quarter']

/** Smooth density of the crowd at any point: every robot adds a small bell-shaped hill. */
function crowd(rows) {
  const k = rows.length ** (-1 / 6), hx = k * sd(rows.map((d) => d.auto)), hy = k * sd(rows.map((d) => d.teleop))
  return (a, t) => mean(rows.map((d) => Math.exp(-0.5 * (((a - d.auto) / hx) ** 2 + ((t - d.teleop) / hy) ** 2))))
}

export function prepare({ scouting_spam180 }) {
  const rows = summarise(scouting_spam180, 'team', {
    matches: (g) => g.length,
    auto: (g) => mean(g.map((r) => r.auto_piece_points)),
    teleop: (g) => mean(g.map((r) => r.tele_piece_points)),
  })
  const density = crowd(rows)
  return rows.map((d) => ({ ...d, density: density(d.auto, d.teleop) }))
}

const outside = (rows) => { const edge = quantile(rows.map((d) => d.density), 1 - INSIDE[0]); return rows.filter((d) => d.density < edge) }
const strong = (rows) => { const mid = median(rows.map((d) => d.teleop)); return d3.sort(outside(rows).filter((d) => d.teleop > mid), (d) => -d.auto - d.teleop) }

export function draw(el, rows) {
  const f = frame(el, { height: 460, margin: { top: 26 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.auto) * 1.12], [0, f.w]), y = d3.scaleLinear([0, d3.max(rows, (d) => d.teleop) * 1.08], [f.h, 0])
  // the grid reaches a little below zero and is then cut there, so the bands end in a clean edge
  const density = crowd(rows), cols = 70, lines = 60, deep = f.h * 1.15
  const grid = d3.range(cols * lines).map((i) => density(x.invert((((i % cols) + 0.5) / cols) * f.w), y.invert(((Math.floor(i / cols) + 0.5) / lines) * deep)))
  const levels = INSIDE.map((p) => quantile(rows.map((d) => d.density), 1 - p))
  const bands = d3.contours().size([cols, lines]).thresholds(levels)(grid)
  const color = seq([0, 1]), fills = [0.15, 0.35, 0.55, 0.75].map(color)
  const path = d3.geoPath(d3.geoTransform({ point(px, py) { this.stream.point((px / cols) * f.w, (py / lines) * deep) } }))

  f.defs.append('clipPath').attr('id', 'contour-plot').append('rect').attr('width', f.w).attr('height', f.h)
  legend(f, NAMES.map((label, i) => ({ label, color: fills[i] })), { title: 'Inside the line' })
  const areas = f.g.append('g').attr('clip-path', 'url(#contour-plot)').selectAll('path').data(bands).join('path').attr('d', path).attr('fill', (d, i) => fills[i])
    .attr('stroke', C.surface).attr('stroke-width', 1.5)
  tip(areas, (d) => ({
    title: `Inside this line: ${NAMES[levels.indexOf(d.value)]}`,
    rows: [['Robots', `${rows.filter((r) => r.density >= d.value).length} of ${rows.length}`]],
  }))
  xAxis(f, x, { label: 'Auto piece points per match' })
  yAxis(f, y, { label: 'Teleop piece points per match' })

  const named = new Set(strong(rows)), px = (d) => x(d.auto), py = (d) => y(d.teleop)
  const dots = f.g.append('g').selectAll('circle').data(outside(rows)).join('circle')
    .attr('cx', px).attr('cy', py).attr('r', 5).attr('fill', (d) => (named.has(d) ? C.s2 : C.muted)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  labelPoints(f, [...named], { x: px, y: py, text: (d) => d.team, cls: 'strong' })
  tip(dots, (d) => ({
    title: named.has(d) ? `Team ${d.team}` : 'A robot outside the crowd',
    rows: [['Auto', fmt.one(d.auto)], ['Teleop', fmt.one(d.teleop)], ['Matches', d.matches]],
  }))
}

export function takeaway(rows) {
  const typical = { auto: median(rows.map((d) => d.auto)), teleop: median(rows.map((d) => d.teleop)) }, best = strong(rows), lead = best[0]
  if (!lead) return `The middle robot scores ${fmt.one(typical.auto)} points in auto and ${fmt.one(typical.teleop)} in teleop. No strong robot is outside the crowd.`
  return `The middle robot scores ${fmt.one(typical.auto)} points in auto and ${fmt.one(typical.teleop)} in teleop. Team ${lead.team} is far outside the crowd with ${fmt.one(lead.auto)} and ${fmt.one(lead.teleop)}: strong in both.`
}
