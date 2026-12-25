import { d3, frame, labelPoints, nearest, cat, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { mean, median, zScores, distance } from '../../../lib/stats.js'

export const meta = {
  id: '2025-15',
  title: 'Which robots are neighbours in style?',
  question: 'If the robot you want is already picked, which one plays most like it?',
  form: 'Similarity map (MDS)',
  family: 'relationship',
  data: 'scouting_195.csv',
  scope: 'Hartford event 2025, 39 robots, 10 to 12 scouted qualification matches each',
  shape: '[{ team, kind, points, x, y, skills, twin, second, gap }] one row per robot, best scorer first',
  read: 'Each dot is a robot. Close together means they do the same things, far apart means they play differently. Left, right, up and down mean nothing. The computer compares nine skills counted by scouts and finds the flat map that keeps the distances best (multidimensional scaling, MDS). A flat map is never perfect, so a thin line joins each robot to the one that is really most like it.',
  adapt: 'List next season’s skills in SKILLS and your own robot types in KINDS and kindOf(). Every skill counts the same.',
}

const SKILLS = {
  'Auto coral': (r) => r.auto_coral,
  'Coral L1': (r) => r.tele_coral_l1,
  'Coral L2 and L3': (r) => r.tele_coral_l2 + r.tele_coral_l3,
  'Coral L4': (r) => r.tele_coral_l4,
  'Algae removed': (r) => r.tele_algae_removed,
  'Algae in processor': (r) => r.tele_algae_processor,
  'Algae in net': (r) => r.tele_algae_net,
  'Deep climbs': (r) => +(r.endgame === 'deep'),
  'Played defence': (r) => r.played_defense,
}
const KINDS = ['Coral on the branches', 'Algae robots', 'Level 1 coral or defence']
/** The type is where most teleop points come from. L2 gives 3 points and L3 gives 4, so 3.5 for the two together. */
function kindOf(s) {
  const branches = 3.5 * s['Coral L2 and L3'] + 5 * s['Coral L4'], algae = 6 * s['Algae in processor'] + 4 * s['Algae in net']
  return algae > branches ? KINDS[1] : branches > 2 * s['Coral L1'] ? KINDS[0] : KINDS[2]
}

/** Classical MDS: squared distances, centred, then the two strongest directions by power iteration. */
function mds(D, dims = 2) {
  const n = D.length, sq = D.map((r) => r.map((d) => d * d)), row = sq.map(mean), all = mean(row)
  const B = sq.map((r, i) => r.map((v, j) => -0.5 * (v - row[i] - row[j] + all)))
  return d3.range(dims).map((k) => {
    let v = d3.range(n).map((i) => Math.sin(i + k + 1)), size = 0
    for (let step = 0; step < 300; step++) { v = B.map((r) => d3.sum(r, (b, j) => b * v[j])); size = Math.hypot(...v); v = v.map((a) => a / size) }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) B[i][j] -= size * v[i] * v[j]   // take this direction out before looking for the next
    return v.map((a) => a * Math.sqrt(size))
  })
}

export function prepare({ scouting_195 }) {
  const seen = scouting_195.filter((r) => r.tele_coral !== null && !r.no_show)
  const robots = [...groupBy(seen, 'team')].map(([team, g]) => {
    const skills = Object.fromEntries(Object.entries(SKILLS).map(([name, f]) => [name, mean(g.map(f))]))
    return { team, kind: kindOf(skills), points: mean(g.map((r) => r.scouted_auto_points + r.scouted_tele_points)), skills }
  }).sort((a, b) => b.points - a.points)
  const columns = Object.keys(SKILLS).map((k) => zScores(robots.map((d) => d.skills[k])))
  const Z = robots.map((_, i) => columns.map((c) => c[i])), D = Z.map((a) => Z.map((b) => distance(a, b))), [x, y] = mds(D)
  return robots.map((d, i) => {
    const [first, second] = d3.sort(d3.range(robots.length).filter((j) => j !== i), (j) => D[i][j])
    return { ...d, x: x[i], y: y[i], twin: robots[first].team, second: robots[second].team, gap: D[i][first] }
  })
}

/** Turns the map to the angle that fills the frame best. Turning does not change any distance. */
function fitMap(rows, w, h) {
  const turns = d3.range(0, 180, 5).map((angle) => {
    const c = Math.cos(angle * Math.PI / 180), s = Math.sin(angle * Math.PI / 180), px = (d) => c * d.x - s * d.y, py = (d) => s * d.x + c * d.y
    const [x0, x1] = d3.extent(rows, px), [y0, y1] = d3.extent(rows, py)
    return { px, py, x0, x1, y0, y1, k: Math.min(w / (x1 - x0), h / (y1 - y0)) }   // one scale for both directions, or distances would lie
  })
  return d3.greatest(turns, (t) => t.k)
}

export function draw(el, rows) {
  const color = cat(KINDS), f = frame(el, { height: 480, margin: { top: 14, left: 14, right: 14, bottom: 26 } })
  const r = f.w < 500 ? 5 : 6.5, m = fitMap(rows, f.w - 50, f.h - 90)
  const x = (d) => f.w / 2 + m.k * (m.px(d) - (m.x0 + m.x1) / 2), y = (d) => f.h / 2 + m.k * (m.py(d) - (m.y0 + m.y1) / 2)

  f.svg.append('rect').attr('x', 1).attr('y', 1).attr('width', f.width - 2).attr('height', f.height - 22).attr('rx', 4).attr('fill', 'none').attr('stroke', C.grid)
    .lower()
  f.svg.append('text').attr('class', 'soft').attr('x', f.width - 2).attr('y', f.height - 5).attr('text-anchor', 'end')
    .text('No axes: only the distance between dots has a meaning')

  const groups = KINDS.map((name) => {
    const g = rows.filter((d) => d.kind === name), top = d3.min(g, y) - 19, below = d3.mean(g, y) > f.h / 2   // the name goes on the side that faces the edge
    return { name, n: g.length, hull: d3.polygonHull(g.map((d) => [x(d), y(d)])), tx: d3.mean(d3.extent(g, x)), ty: below ? d3.max(g, y) + 29 : top }
  }).filter((d) => d.hull)
  f.g.append('g').selectAll('path').data(groups).join('path').attr('d', (d) => `M${d.hull.join('L')}Z`)
    .attr('fill', (d) => color(d.name)).attr('stroke', (d) => color(d.name)).attr('stroke-width', 26).attr('stroke-linejoin', 'round').attr('opacity', 0.12)
  const at = new Map(rows.map((d) => [d.team, d]))
  f.g.append('g').attr('stroke', C.muted).selectAll('line').data(rows).join('line').attr('x1', x).attr('y1', y)
    .attr('x2', (d) => x(at.get(d.twin))).attr('y2', (d) => y(at.get(d.twin)))
  f.g.append('g').selectAll('text').data(groups).join('text').attr('class', 'strong').attr('x', (d) => d.tx).attr('y', (d) => d.ty).attr('text-anchor', 'middle')
    .style('font-size', '12px').text((d) => `${d.name} (${d.n})`)
  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', x).attr('cy', y).attr('r', r)
    .attr('fill', (d) => color(d.kind)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  labelPoints(f, rows, { x, y, r, text: (d) => d.team, max: f.w < 500 ? 7 : 10 })
  nearest(f, rows, { x, y, r }, (d) => ({
    title: `${d.team}: ${d.kind.toLowerCase()}`,
    rows: [['Plays most like', d.twin], ['Points per match', fmt.one(d.points)],
      ...Object.entries(d.skills).filter(([, v]) => v >= 0.05).map(([name, v]) => [name, fmt.one(v)])],
  }))
}

export function takeaway(rows) {
  const [lead] = rows, n = (kind) => rows.filter((d) => d.kind === kind).length, far = lead.gap / median(rows.map((d) => d.gap))
  const close = far > 1.5 ? `but it is hard to replace: it stands ${fmt.one(far)} times as far from its nearest neighbour as a normal robot does` : 'and it is a close match'
  return `${n(KINDS[0])} of ${rows.length} robots score mostly on the reef branches, only ${n(KINDS[1])} mostly with algae. If ${lead.team}, the top scorer, is already picked, ${lead.twin} and ${lead.second} play most like it, ${close}.`
}
