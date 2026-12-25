import { d3, frame, xAxis, yAxis, refLine, labelPoints, nearest, C, fmt } from '../../../lib/vault.js'
import { groupBy, summarise } from '../../../lib/data.js'
import { mean, median } from '../../../lib/stats.js'

export const meta = {
  id: '2017-20',
  title: 'Strong and steady, or strong and risky?',
  question: 'Which gear robots deliver a lot and also deliver it every match?',
  form: 'Quadrant chart',
  family: 'relationship',
  data: 'scouting_calb4201.csv',
  scope: 'Los Angeles Regional 2017, all 60 robots, scouted in qualification matches 1 to 56',
  shape: '[{ team, matches, gears, swing, best }] one row per robot',
  read: 'Right means more gears per match. Up means less predictable: the swing is how far a match usually is from the robot’s own average. The dashed lines are the event medians, so each one splits the robots in half. Gears were counted by scouts in only 4 to 6 matches per robot. Robots with the same numbers sit side by side.',
  adapt: 'Use any score you have for several matches per robot. Rename the corners in CORNERS.',
}

const CORNERS = { topLeft: 'Up and down', topRight: 'Strong but risky', bottomLeft: 'Quiet and steady', bottomRight: 'Strong and steady' }

export function prepare({ scouting_calb4201 }) {
  const rows = summarise(scouting_calb4201, 'team', {
    matches: (g) => g.length,
    gears: (g) => mean(g.map((r) => r.auto_gear + r.teleop_gears)),
    swing: (g) => { const v = g.map((r) => r.auto_gear + r.teleop_gears), m = mean(v); return mean(v.map((n) => Math.abs(n - m))) },
  })
  const gears = median(rows.map((d) => d.gears)), swing = median(rows.map((d) => d.swing))
  return d3.sort(rows, (d) => -d.gears).map((d) => ({ ...d, best: d.gears > gears && d.swing < swing }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 460, margin: { top: 26, right: 20 } }), r = f.w < 500 ? 4.5 : 6
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.gears)], [8, f.w - 8]).nice(), y = d3.scaleLinear([0, d3.max(rows, (d) => d.swing)], [f.h - 36, 30]).nice()
  const midX = median(rows.map((d) => d.gears)), midY = median(rows.map((d) => d.swing))
  f.g.append('rect').attr('x', x(midX)).attr('y', y(midY)).attr('width', f.w - x(midX)).attr('height', f.h - y(midY)).attr('fill', C.faint)

  xAxis(f, x, { label: 'Gears per match' })
  yAxis(f, y, { label: 'Swing: usual distance from its own average, in gears', grid: false })
  refLine(f, { x: midX, scale: x })
  refLine(f, { y: midY, scale: y })
  // robots with exactly the same numbers are drawn side by side
  const dots = [...groupBy(rows, (d) => `${d.gears} ${d.swing}`).values()].flatMap((g) => g.map((d, i) => ({ ...d, shift: (i - (g.length - 1) / 2) * r * 1.3 })))
  const px = (d) => x(d.gears) + d.shift, py = (d) => y(d.swing)
  f.g.append('g').selectAll('circle').data(dots).join('circle').attr('cx', px).attr('cy', py).attr('r', r)
    .attr('fill', (d) => (d.best ? C.s1 : C.muted)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  const corner = [[8, 18, 'start', CORNERS.topLeft], [f.w - 8, 18, 'end', CORNERS.topRight], [8, f.h - 12, 'start', CORNERS.bottomLeft], [f.w - 8, f.h - 12, 'end', CORNERS.bottomRight]]
  f.g.append('g').selectAll('text').data(corner).join('text').attr('class', 'strong halo').attr('x', (d) => d[0]).attr('y', (d) => d[1]).attr('text-anchor', (d) => d[2])
    .style('font-size', f.w < 500 ? '12px' : '14px').text((d) => d[3])
  labelPoints(f, dots.filter((d) => d.best), { x: px, y: py, r, text: (d) => d.team, avoid: dots, max: f.w < 500 ? 5 : 10 })
  nearest(f, dots, { x: px, y: py, r }, (d) => ({ title: `Team ${d.team}`, rows: [['Gears per match', fmt.one(d.gears)], ['Swing', `${fmt.one(d.swing)} gears`], ['Matches scouted', d.matches]] }))
}

export function takeaway(rows) {
  const strong = rows.filter((d) => d.gears > median(rows.map((q) => q.gears))), best = rows.filter((d) => d.best), lead = best[0]
  if (!lead) return `None of the ${strong.length} stronger robots has a small swing. Every good gear robot here is a risk.`
  return `Of the ${strong.length} robots above the gear median, only ${best.length} ${best.length === 1 ? 'is' : 'are'} also steadier than most. ${lead.team} stands out: ${fmt.one(lead.gears)} gears a match, and a match is only ${fmt.one(lead.swing)} away from that on average.`
}
