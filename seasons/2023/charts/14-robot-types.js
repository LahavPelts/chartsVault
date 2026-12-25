import { d3, frame, xAxis, yAxis, nearest, labelPoints, cat, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { mean, zScores, kmeans } from '../../../lib/stats.js'

export const meta = {
  id: '2023-14',
  title: 'Can a computer find the robot types for us?',
  question: 'If a computer sorts the robots into three groups by what they do, do the groups make sense?',
  form: 'Cluster scatter',
  family: 'relationship',
  data: 'scouting_wildstang.csv',
  scope: 'Seven Rivers Regional 2023, 54 robots, about 10 qualification matches each',
  shape: '[{ team, type, skills: { "Low row": 1.2, ... }, x, y }] one row per robot; x and y name the two skills on the axes',
  read: 'Each mark is a robot. The computer compared six skills and put robots that play alike in one group, a method called k-means. Each group is named after the skill where it is furthest above the average robot. The axes are the two skills that separate the groups best, and the big mark is the middle of a group; robots between two groups could belong to either. The number in brackets is the number of robots. Numbers were collected by scouts.',
  adapt: 'Change SKILLS and the number of groups, TYPES. Try two, three and four groups and keep the number that you can explain in words.',
}

const EVENT = '2023wila', TYPES = 3
const SKILLS = {   // name: [unit for the axis, how to count it]
  'Low row': ['pieces per match', (r) => r.tele_low],
  'Middle row': ['pieces per match', (r) => r.tele_mid_cones + r.tele_mid_cubes],
  'Top row': ['pieces per match', (r) => r.tele_high_cones + r.tele_high_cubes],
  'Auto': ['pieces per match', (r) => r.auto_pieces],
  'End balance': ['share of matches', (r) => +(r.endgame === 'engaged')],
  'Defense': ['percent of the match', (r) => r.defense_percent],
}
const NAMES = Object.keys(SKILLS)

export function prepare({ scouting_wildstang }) {
  const robots = [...groupBy(scouting_wildstang.filter((r) => r.event === EVENT), 'team')].map(([team, g]) => ({ team, matches: g.length, skills: Object.fromEntries(NAMES.map((n) => [n, mean(g.map(SKILLS[n][1]))])) }))
  const columns = NAMES.map((n) => zScores(robots.map((d) => d.skills[n]))), { labels, centers } = kmeans(robots.map((d, i) => columns.map((c) => c[i])), TYPES)
  const telling = NAMES.map((name, j) => ({ name, spread: d3.sum(labels, (l) => centers[l][j] ** 2) })).sort((a, b) => b.spread - a.spread)   // how far the groups are apart in each skill
  const type = centers.map((c) => NAMES[d3.maxIndex(c)])
  return robots.map((d, i) => ({ ...d, type: type[labels[i]], x: telling[0].name, y: telling[1].name }))
}

export function draw(el, rows) {
  const { x: across, y: up } = rows[0], groups = [...groupBy(rows, 'type')].sort((a, b) => b[1].length - a[1].length), names = groups.map(([n]) => n)
  const color = cat(names), shape = d3.scaleOrdinal(names, [d3.symbolCircle, d3.symbolSquare2, d3.symbolTriangle]), narrow = el.clientWidth < 500
  const f = frame(el, { height: 460, margin: { top: 26, left: 40, right: 16 } })
  const range = (key) => [0, d3.max(rows, (d) => d.skills[key])], x = d3.scaleLinear(range(across), [8, f.w]).nice(), y = d3.scaleLinear(range(up), [f.h - 8, 6]).nice()
  const px = (d) => x(d.skills[across]), py = (d) => y(d.skills[up])
  xAxis(f, x, { label: `${across}, ${SKILLS[across][0]}` })
  yAxis(f, y, { label: `${up}, ${SKILLS[up][0]}` })

  const middles = groups.map(([type, g]) => ({ type, robots: g.length, skills: Object.fromEntries(NAMES.map((n) => [n, mean(g.map((d) => d.skills[n]))])) }))
  const center = new Map(middles.map((d) => [d.type, d]))
  f.g.append('g').selectAll('line').data(rows).join('line').attr('x1', px).attr('y1', py).attr('x2', (d) => px(center.get(d.type))).attr('y2', (d) => py(center.get(d.type))).attr('stroke', (d) => color(d.type)).attr('opacity', 0.35)
  f.g.append('g').selectAll('path').data(rows).join('path').attr('transform', (d) => `translate(${px(d)},${py(d)})`)
    .attr('d', (d) => d3.symbol(shape(d.type), narrow ? 60 : 90)()).attr('fill', (d) => color(d.type)).attr('stroke', C.surface).attr('stroke-width', 1)
  f.g.append('g').selectAll('path').data(middles).join('path').attr('transform', (d) => `translate(${px(d)},${py(d)})`)
    .attr('d', (d) => d3.symbol(shape(d.type), 420)()).attr('fill', (d) => color(d.type)).attr('fill-opacity', 0.5).attr('stroke', C.ink).attr('stroke-width', 2.5)
  labelPoints(f, middles, { x: px, y: py, r: 18, size: 14, text: (d) => `${d.type} (${d.robots})`, avoid: rows, cls: 'strong' })
  const show = (n, v) => (n === 'End balance' ? `${fmt.pct(v)} of matches` : n === 'Defense' ? `${fmt.int(v)}% of the match` : `${fmt.one(v)} per match`)
  nearest(f, rows, { x: px, y: py, r: 5 }, (d) => ({ title: `Team ${d.team}: ${d.type.toLowerCase()} group`, rows: NAMES.map((n) => [n, show(n, d.skills[n])]) }))
}

export function takeaway(rows) {
  const groups = [...groupBy(rows, 'type')].sort((a, b) => b[1].length - a[1].length), { x } = rows[0], avg = (g) => mean(g.map((d) => d.skills[x]))
  const [name, small] = d3.greatest(groups, ([, g]) => avg(g)), rest = avg(rows.filter((d) => d.type !== name))
  return `Yes: the ${groups.length} groups are ${groups.map(([n, g]) => `${n.toLowerCase()} (${g.length} robots)`).join(', ')}. The ${name.toLowerCase()} group is the clearest, with ${fmt.one(avg(small))} pieces there per match against ${fmt.one(rest)} for the others.`
}
