import { d3, frame, legend, tip, textWidth, C, fmt } from '../../../lib/vault.js'
import { groupBy, uniqueBy } from '../../../lib/data.js'
import { mean, correlation } from '../../../lib/stats.js'

export const meta = {
  id: '2023-12',
  title: 'Which skills travel together?',
  question: 'If a robot is good at one thing, what else is it usually good at?',
  form: 'Correlation network',
  family: 'relationship',
  data: 'scouting_phoenix5654.csv',
  scope: 'Israel district championship 2023, averages of 45 robots',
  shape: '[{ a, b, r, x1, y1, x2, y2 }] one row per pair of skills; positions are 0 to 1',
  read: 'Each circle is a skill. A line means that the two skills are linked across the 45 robots, and a thicker line means a stronger link. Solid green: robots that do more of one also do more of the other. Dashed orange: more of one goes with less of the other. The number is the correlation, from -1 to 1. Links weaker than 0.35 are not drawn. A link is not a cause: a good scorer may simply have no time left to balance.',
  adapt: 'Put your own columns in SKILLS. Leave out skills that count the same piece twice, or you will find links that mean nothing. With fewer than about 30 robots raise STRONG.',
}

const EVENT = '2023iscmp', STRONG = 0.35
const WORKED = ['disrupted_opponent', 'defended_and_harassed', 'stopped_opponent_scoring', 'gave_alliance_advantage']
const SKILLS = {
  'Top row': (r) => r.tele_high_cones + r.tele_high_cubes,
  'Middle row': (r) => r.tele_mid_cones + r.tele_mid_cubes,
  'Low row': (r) => r.tele_low_cones + r.tele_low_cubes,
  'Auto pieces': (r) => r.auto_pieces,
  'Leaves in auto': (r) => r.mobility,
  'Auto balance': (r) => +(r.auto_charge === 'engaged'),
  'End balance': (r) => +(r.endgame === 'engaged'),
  'Defense': (r) => +WORKED.includes(r.defense_rating),
}
const report = (r) => `${r.match} ${r.team}`   // some robots were scouted twice in one match, the last report counts

export function prepare({ scouting_phoenix5654 }) {
  const played = uniqueBy(scouting_phoenix5654.filter((r) => r.event === EVENT && r.team_matches_schedule !== 0 && r.role !== 'no_show'), report, 'last')
  const robots = [...groupBy(played, 'team').values()], names = Object.keys(SKILLS)
  const column = Object.fromEntries(names.map((n) => [n, robots.map((g) => mean(g.map(SKILLS[n])))]))
  const pairs = names.flatMap((a, i) => names.slice(i + 1).map((b) => ({ a, b, r: correlation(column[a], column[b]) })))

  // springs pull skills that go together close and push opposites apart; the start is a circle, so the picture is always the same
  const links = pairs.filter((p) => Math.abs(p.r) >= STRONG).map((p) => ({ source: p.a, target: p.b, r: p.r })), linked = new Set(links.flatMap((l) => [l.source, l.target]))
  const nodes = names.filter((n) => linked.has(n)).map((id, i, all) => ({ id, x: Math.cos((2 * Math.PI * i) / all.length), y: Math.sin((2 * Math.PI * i) / all.length) }))
  d3.forceSimulation(nodes).stop().force('link', d3.forceLink(links).id((d) => d.id).distance((l) => (l.r > 0 ? 1 : 1.9)).strength(0.6)).force('push', d3.forceManyBody().strength(-0.3)).tick(400)
  const sx = d3.scaleLinear(d3.extent(nodes, (d) => d.x), [0, 1]), sy = d3.scaleLinear(d3.extent(nodes, (d) => d.y), [0, 0.76])
  const px = new Map(nodes.map((d) => [d.id, sx(d.x)])), py = new Map(nodes.map((d) => [d.id, sy(d.y)]))
  names.filter((n) => !linked.has(n)).forEach((n, i, alone) => { px.set(n, (i + 1) / (alone.length + 1)); py.set(n, 1) })   // skills without a strong link wait below
  return pairs.map((p) => ({ ...p, x1: px.get(p.a), y1: py.get(p.a), x2: px.get(p.b), y2: py.get(p.b) }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 34, bottom: 40, left: 60, right: 60 } })
  const x = (v) => v * f.w, y = (v) => v * f.h, links = d3.sort(rows.filter((d) => Math.abs(d.r) >= STRONG), (d) => Math.abs(d.r)), wide = d3.scaleLinear([STRONG, 1], [2, 14])
  const nodes = [...new Map(rows.flatMap((d) => [[d.a, { id: d.a, x: d.x1, y: d.y1 }], [d.b, { id: d.b, x: d.x2, y: d.y2 }]])).values()]
  for (const n of nodes) n.links = links.filter((d) => d.a === n.id || d.b === n.id)
  legend(f, [{ label: 'Go together', color: C.s1, shape: 'line' }, { label: 'More of one, less of the other', color: C.s2, shape: 'dash' }])

  const line = f.g.append('g').selectAll('line').data(links).join('line').attr('x1', (d) => x(d.x1)).attr('y1', (d) => y(d.y1)).attr('x2', (d) => x(d.x2)).attr('y2', (d) => y(d.y2))
    .attr('stroke', (d) => (d.r > 0 ? C.s1 : C.s2)).attr('stroke-width', (d) => wide(Math.abs(d.r))).attr('stroke-dasharray', (d) => (d.r > 0 ? null : '9 5'))
  tip(line, (d) => ({ title: `${d.a} and ${d.b.toLowerCase()}`, rows: [['Correlation', fmt.signed(d.r, 2)]] }))
  const size = (d) => 9 + 2 * d.links.length, under = (d) => d.y > 0.38, labelY = (d) => (under(d) ? size(d) + 16 : -size(d) - 7)
  const box = (d, half, top, bottom) => [x(d.x) - half, y(d.y) + top, x(d.x) + half, y(d.y) + bottom]
  const taken = nodes.flatMap((d) => [box(d, size(d), -size(d), size(d)), box(d, textWidth(d.id, 13, 650) / 2, labelY(d) - 11, labelY(d) + 3)])
  const free = (p) => taken.every((b) => p[0] + 18 < b[0] || p[0] - 18 > b[2] || p[1] + 6 < b[1] || p[1] - 10 > b[3])
  const crossed = (d, p) => links.some((o) => o !== d && d3.range(0, 1.01, 0.02).some((t) => Math.abs(x(o.x1 + t * (o.x2 - o.x1)) - p[0]) < 22 && Math.abs(y(o.y1 + t * (o.y2 - o.y1)) - p[1] + 4) < 9))
  const numbers = links.toReversed().map((d) => {   // slide each number along its line, then beside it, until nothing is in the way
    const dx = x(d.x2 - d.x1), dy = y(d.y2 - d.y1), long = Math.hypot(dx, dy)
    const spots = [0, 14, -14, 20, -20].flatMap((off) => [0.5, 0.44, 0.56, 0.38, 0.62, 0.32, 0.68, 0.26, 0.74].map((t) => [x(d.x1) + t * dx - (off * dy) / long, y(d.y1) + t * dy + 4 + (off * dx) / long]))
    const spot = spots.find((p) => free(p) && !crossed(d, p)) ?? spots.find(free)
    if (spot) taken.push([spot[0] - 18, spot[1] - 10, spot[0] + 18, spot[1] + 4])
    return { ...d, spot }
  }).filter((d) => d.spot)
  f.g.append('g').style('pointer-events', 'none').selectAll('rect').data(numbers).join('rect').attr('x', (d) => d.spot[0] - 18).attr('y', (d) => d.spot[1] - 11).attr('width', 36).attr('height', 15).attr('fill', C.surface)
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(numbers).join('text').attr('class', 'strong halo').attr('text-anchor', 'middle')
    .attr('x', (d) => d.spot[0]).attr('y', (d) => d.spot[1]).text((d) => fmt.signed(d.r, 2))

  if (nodes.some((d) => !d.links.length)) f.g.append('text').attr('class', 'soft').attr('x', -f.margin.left + 2).attr('y', f.h + 4).text('No strong link:')
  const node = f.g.append('g').selectAll('g').data(nodes).join('g').attr('transform', (d) => `translate(${x(d.x)},${y(d.y)})`)
  node.append('circle').attr('r', size).attr('fill', (d) => (d.links.length ? C.ink2 : C.muted)).attr('stroke', C.surface).attr('stroke-width', 3)
  node.append('text').attr('class', 'strong halo').attr('text-anchor', 'middle').attr('y', labelY).style('font-size', '13px').text((d) => d.id)
  tip(node, (d) => ({ title: d.id, rows: d.links.length ? d.links.map((l) => [l.a === d.id ? l.b : l.a, fmt.signed(l.r, 2), l.r > 0 ? C.s1 : C.s2]) : [['Strong links', 'none']] }))
}

export function takeaway(rows) {
  const up = d3.greatest(rows, (d) => d.r), down = d3.least(rows, (d) => d.r), names = [...new Set(rows.flatMap((d) => [d.a, d.b]))]
  const alone = names.filter((n) => !rows.some((d) => (d.a === n || d.b === n) && Math.abs(d.r) >= STRONG)).map((n) => n.toLowerCase())
  const rest = alone.length ? ` No strong link: ${alone.join(' and ')}.` : ''
  return `Strongest pair: ${up.a.toLowerCase()} and ${up.b.toLowerCase()} (${fmt.signed(up.r, 2)}). The clearest opposites are ${down.a.toLowerCase()} and ${down.b.toLowerCase()} (${fmt.signed(down.r, 2)}): robots that do a lot of one usually do little of the other.${rest}`
}
