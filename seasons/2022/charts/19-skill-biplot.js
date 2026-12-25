import { d3, frame, legend, nearest, labelPoints, textWidth, C, fmt } from '../../../lib/vault.js'
import { summarise } from '../../../lib/data.js'
import { mean, pca, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2022-19',
  title: 'What are the two main ways robots differ?',
  question: 'Which skills come together, and which robots have an unusual mix?',
  form: 'PCA biplot',
  family: 'relationship',
  data: 'scouting_wildstang.csv',
  scope: 'Newton division 2022, all 76 robots, 127 qualification matches',
  shape: '[{ team, x, y, upperHub, ..., arrows, explained }] one row per robot',
  read: 'Six scouted skills are squeezed into two directions that keep as much of the difference between robots as possible (called PCA). Each dot is a robot. A robot far along an arrow is strong in that skill. Arrows that point the same way are skills that come together; opposite arrows rarely do. Hub balls and accuracy are from teleop. A few robots took fewer than 20 shots, so their accuracy is a rough number.',
  adapt: 'List your own skills in SKILLS. Use it when you have more skills than you can look at one by one, and at least 20 robots.',
}

const EVENT = '2022new'
const add = (g, columns) => sum(g.flatMap((r) => columns.map((c) => r[c])))
const SKILLS = {
  'Auto points': (g) => mean(g.map((r) => r.auto_cargo_points)),
  'Upper hub balls': (g) => mean(g.map((r) => r.teleop_high_made)),
  'Lower hub balls': (g) => mean(g.map((r) => r.teleop_low_made)),
  'Climb points': (g) => mean(g.map((r) => r.climb_points)),
  Accuracy: (g) => { const made = add(g, ['teleop_high_made', 'teleop_low_made']); return made / (made + add(g, ['teleop_high_missed', 'teleop_low_missed'])) },
  Defence: (g) => mean(g.map((r) => r.played_defense)),
}

export function prepare({ scouting_wildstang }) {
  const names = Object.keys(SKILLS), robots = summarise(scouting_wildstang.filter((r) => r.event === EVENT), 'team', SKILLS)
  const { scores, loadings, explained } = pca(robots.map((r) => names.map((n) => r[n])))
  return robots.map((r, i) => ({ ...r, x: scores[i][0], y: scores[i][1], arrows: names.map((name, k) => ({ name, x: loadings[0][k], y: loadings[1][k] })), explained: explained.slice(0, 2) }))
}

/** The strongest skills on one side of a direction, in words. */
const side = (arrows, axis, sign) => d3.sort(arrows.filter((a) => sign * a[axis] > 0.35), (a) => -sign * a[axis]).slice(0, 2).map((a) => a.name.toLowerCase()).join(' and ')

export function draw(el, rows) {
  const { arrows, explained } = rows[0], names = arrows.map((a) => a.name)
  const reach = (k) => { const [a, b] = d3.extent(rows, (d) => d[k]); return [a - 0.35, b + 0.35] }, span = (k) => reach(k)[1] - reach(k)[0]
  // one step is equally long in both directions, otherwise the angles between the arrows would be wrong
  const margin = { top: 24, left: 14, right: 14, bottom: 26 }, plot = ((el.clientWidth || 720) - margin.left - margin.right) * span('y') / span('x')
  const f = frame(el, { height: plot + margin.top + margin.bottom, margin }), narrow = f.w < 500
  const x = d3.scaleLinear(reach('x'), [0, f.w]), y = d3.scaleLinear(reach('y'), [f.h, 0]), px = (d) => x(d.x), py = (d) => y(d.y), r = narrow ? 3.5 : 4.5
  // one length for all arrows, as long as the plot allows
  const long = 0.82 * d3.min(arrows, (a) => Math.min(a.x > 0 ? x.domain()[1] / a.x : x.domain()[0] / a.x, a.y > 0 ? y.domain()[1] / a.y : y.domain()[0] / a.y))

  legend(f, [{ label: 'One robot', color: C.s1, shape: 'dot' }, { label: 'Direction of a skill', color: C.s2, shape: 'line' }])
  f.g.append('rect').attr('width', f.w).attr('height', f.h).attr('fill', 'none').attr('stroke', C.grid)
  f.g.append('path').attr('d', `M0,${y(0)}H${f.w}M${x(0)},0V${f.h}`).attr('stroke', C.axis)
  f.g.append('text').attr('class', 'soft').attr('x', f.w).attr('y', f.h + 18).attr('text-anchor', 'end').text(`More ${side(arrows, 'x', 1)} (${fmt.pct(explained[0])} of all differences) →`)
  f.g.append('text').attr('class', 'soft').attr('y', -9).text(`↑ More ${side(arrows, 'y', 1)} (${fmt.pct(explained[1])})`)
  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', px).attr('cy', py).attr('r', r).attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 1)

  // a name sits above its arrow, or below when the arrow points down or another arrow runs close above it
  const angle = (a) => Math.atan2(a.y, Math.abs(a.x)), crowded = (a) => arrows.some((b) => a.x * b.x > 0 && angle(b) > angle(a) && angle(b) - angle(a) < 0.35)
  const tips = arrows.map((a) => {
    const half = textWidth(a.name, 12, 650) / 2 + 3, x2 = x(a.x * long), y2 = y(a.y * long)
    return { name: a.name, x2, y2, half, tx: Math.max(half, Math.min(f.w - half, x2)), ty: y2 + (a.y < 0 || crowded(a) ? 18 : -8) }
  })
  f.defs.append('marker').attr('id', 'skill-tip').attr('viewBox', '0 0 8 8').attr('refX', 6).attr('refY', 4).attr('markerWidth', 5).attr('markerHeight', 5).attr('orient', 'auto').append('path').attr('d', 'M0,0L8,4L0,8Z').attr('fill', C.s2)
  f.g.append('g').attr('stroke', C.s2).attr('stroke-width', 2).selectAll('line').data(tips).join('line')
    .attr('x1', x(0)).attr('y1', y(0)).attr('x2', (d) => d.x2).attr('y2', (d) => d.y2).attr('marker-end', 'url(#skill-tip)')
  f.g.append('g').selectAll('text').data(tips).join('text').attr('class', 'halo strong').style('font-size', '12px')
    .attr('text-anchor', 'middle').attr('x', (d) => d.tx).attr('y', (d) => d.ty).text((d) => d.name)
  const taken = tips.flatMap((d) => d3.cross(d3.range(-d.half, d.half + 1, 8), [-12, -5, 2]).map(([dx, dy]) => ({ px: d.tx + dx, py: d.ty + dy })))   // keeps robot names off the skill names
  const at = (d) => d.px ?? px(d), up = (d) => d.py ?? py(d)
  labelPoints(f, d3.sort(rows, (d) => -d.x), { x: at, y: up, r, text: (d) => d.team, max: narrow ? 4 : 9, avoid: [...rows, ...taken] })
  nearest(f, rows, { x: px, y: py, r }, (d) => ({ title: String(d.team), rows: names.map((n) => [n, n === 'Accuracy' || n === 'Defence' ? fmt.pct(d[n]) : fmt.one(d[n])]) }))
}

export function takeaway(rows) {
  const { arrows, explained } = rows[0], far = d3.greatest(rows, (d) => d.x)
  const against = side(arrows, 'x', -1), other = side(arrows, 'y', -1)
  return `The first difference is ${side(arrows, 'x', 1)}${against ? ` against ${against}` : ''}: it explains ${fmt.pct(explained[0])} of the variety, and ${far.team} is furthest along. The second (${fmt.pct(explained[1])}) is ${side(arrows, 'y', 1)}${other ? ` against ${other}` : ''}.`
}
