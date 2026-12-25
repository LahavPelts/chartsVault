import { d3, frame, xAxis, yAxis, legend, nearest, C, fmt } from '../../../lib/vault.js'
import { groupBy, matchOrder } from '../../../lib/data.js'

export const meta = {
  id: '2025-26',
  title: 'Is a team strong, improving, or both?',
  question: 'How do level and progress of a team move together during a whole season?',
  form: 'Phase portrait',
  family: 'time',
  data: ['epa_history.csv', 'season_teams.csv'],
  scope: 'Two teams from the Pacific Northwest, every match of their 2025 season',
  shape: '[{ team, name, strong, path: [{ match, event, epa, change }] }] one row per team, matches in the order played',
  read: 'Follow a line from the ring to the arrow. To the right means stronger, up means improving fast. EPA is the number of points a robot adds per match, estimated from official scores. The height is how much EPA changed in the last five matches. A team that stops growing sinks to the middle line.',
  adapt: 'Works for any rating that updates after every match. Set TEAMS to your own robot and a rival. BACK is how many matches a change covers.',
}

const TEAMS = [2910, 9023], BACK = 5
const EVENTS = ['2025wasam', '2025waahs', '2025pncmp', '2025new', '2025cmptx']   // in the order played

export function prepare({ epa_history, season_teams }) {
  const strong = d3.quantile(season_teams, 0.9, (t) => t.epa), all = groupBy(epa_history, 'team')
  return TEAMS.map((team) => {
    const g = d3.sort(all.get(team), (a, b) => EVENTS.indexOf(a.event) - EVENTS.indexOf(b.event) || matchOrder(a.match) - matchOrder(b.match))
    const path = g.map((r, i) => ({ match: i + 1, event: r.event, epa: r.epa, change: i >= BACK ? r.epa - g[i - BACK].epa : null })).slice(BACK)
    return { team, name: season_teams.find((t) => t.team === team).name, strong, path }
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 460, margin: { top: 28, left: 40, right: 18 } }), narrow = f.w < 500, points = rows.flatMap((d) => d.path), colors = [C.s1, C.s2, C.s3],
    [{ strong }] = rows
  const reach = d3.max(points, (p) => Math.abs(p.change)) * 1.12
  const x = d3.scaleLinear([Math.floor(d3.min(points, (p) => p.epa) / 10) * 10, Math.ceil(d3.max(points, (p) => p.epa) / 10) * 10], [0, f.w]),
    y = d3.scaleLinear([-reach / 2, reach], [f.h, 0])
  legend(f, rows.map((d, i) => ({ label: `${d.team} ${d.name}`, color: colors[i], shape: 'line' })))
  xAxis(f, x, { label: 'EPA (points added per match)' })
  yAxis(f, y, { label: `Change over ${BACK} matches`, grid: false, format: (v) => fmt.signed(v, 0) })

  // the cross in the middle makes four corners
  f.g.append('line').attr('x2', f.w).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', C.axis).attr('stroke-width', 1.5)
  f.g.append('line').attr('x1', x(strong)).attr('x2', x(strong)).attr('y2', f.h).attr('stroke', C.axis).attr('stroke-width', 1.5)
  const corners = [
    [0, 'start', 10, narrow ? 'Growing' : 'Not strong yet, but growing'], [f.w, 'end', 10, narrow ? 'Strong, growing' : 'Strong and still growing'],
    [0, 'start', f.h - 9, 'Slipping'], [f.w, 'end', f.h - 9, 'Strong, but slipping'],
  ]
  f.g.append('g').selectAll('text').data(corners).join('text').attr('x', (d) => d[0] + (d[0] ? -4 : 4)).attr('y', (d) => d[2]).attr('text-anchor', (d) => d[1])
    .attr('class', 'soft').style('font-size', '12px').style('font-weight', 600).text((d) => d[3])
  f.g.append('text').attr('class', 'soft').attr('x', x(strong) + 6).attr('y', f.h - 28).text(narrow ? 'top 10%' : `best 10% of all teams start here: ${fmt.int(strong)}`)

  const px = (p) => x(p.epa), py = (p) => y(p.change), line = d3.line(px, py).curve(d3.curveCatmullRom.alpha(0.5))
  rows.forEach((d, i) => {
    f.defs.append('marker').attr('id', `tip-2025-26-${i}`).attr('viewBox', '0 0 10 10').attr('refX', 5).attr('refY', 5).attr('markerWidth', 13).attr('markerHeight', 13)
      .attr('markerUnits', 'userSpaceOnUse').attr('orient', 'auto')
      .append('path').attr('d', 'M0,0L10,5L0,10L2.5,5Z').attr('fill', colors[i])
    const shape = f.g.append('path').attr('d', line(d.path)).attr('fill', 'none').attr('stroke', colors[i]).attr('stroke-width', 2).attr('stroke-linejoin', 'round')
      .attr('marker-end', `url(#tip-2025-26-${i})`).node()
    // small arrow heads along the way show the direction of travel
    const length = shape.getTotalLength(), steps = d3.range(1, 7)
      .map((k) => { const a = shape.getPointAtLength(length * k / 7), b = shape.getPointAtLength(length * k / 7 + 1); return { a, turn: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI } })
    f.g.append('g').selectAll('path').data(steps).join('path').attr('d', 'M-5,-4.5L5,0L-5,4.5Z')
      .attr('transform', (s) => `translate(${s.a.x},${s.a.y}) rotate(${s.turn})`).attr('fill', colors[i])
    f.g.append('circle').attr('cx', px(d.path[0])).attr('cy', py(d.path[0])).attr('r', 5).attr('fill', C.surface).attr('stroke', colors[i]).attr('stroke-width', 2.5)
  })
  nearest(f, rows.flatMap((d) => d.path.map((p) => ({ ...p, team: d.team }))), { x: px, y: py, r: 4 }, (p) => ({
    title: `${p.team} after match ${p.match}`,
    rows: [['Event', p.event.slice(4)], ['EPA', fmt.one(p.epa)], [`Change over ${BACK} matches`, fmt.signed(p.change)]],
  }))
}

export function takeaway(rows) {
  const [d] = rows, half = Math.floor(d.path.length / 2), late = d3.mean(d.path.slice(half), (p) => p.change), early = d3.mean(d.path.slice(0, half), (p) => p.change),
    peak = d3.greatest(d.path, (p) => p.change)
  return `From match ${d.path[0].match} to match ${d.path.at(-1).match}, ${d.team} went from ${fmt.int(d.path[0].epa)} to ${fmt.int(d.path.at(-1).epa)} EPA. Its fastest stretch brought ${fmt.signed(peak.change)} points in ${BACK} matches. In the first half of its season it gained ${fmt.one(early)} per ${BACK} matches, in the second half ${fmt.one(late)}.`
}
