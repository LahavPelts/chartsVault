import { d3, frame, rampLegend, diverge, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { mean, zScores, cluster } from '../../../lib/stats.js'

export const meta = {
  id: '2023-13',
  title: 'What types of robots came to Archimedes?',
  question: 'Which robots at a Championship division play alike, and what does each group do best?',
  form: 'Clustered heat map',
  family: 'relationship',
  data: 'scouting_wildstang.csv',
  scope: 'Archimedes division 2023, 77 robots in 129 qualification matches',
  shape: '[{ order, team, values: [...], scores: [...], group, tree }] one row per robot in tree order; scores are distances from the average',
  read: 'Each thin line across is one robot and each column is one skill. Green is more than the average robot, orange is less. Robots that play alike are placed next to each other. The tree on the left shows how: branches that join close to the colours are almost the same robot, branches that join far to the left are very different. Groups of fewer than 5 robots have no name. Point at a cell to see the team. Numbers were counted by scouts.',
  adapt: 'Use five to eight skills in SKILLS. CUT decides how many groups get a name: a lower number gives more and smaller groups.',
}

const EVENT = '2023arc'
const CUT = 2.75, NAMED = 5   // where the tree is cut, and the smallest group that gets a name
const SKILLS = {
  'Low row': (r) => r.tele_low,
  'Middle cones': (r) => r.tele_mid_cones,
  'Middle cubes': (r) => r.tele_mid_cubes,
  'Top cones': (r) => r.tele_high_cones,
  'Top cubes': (r) => r.tele_high_cubes,
  'Auto pieces': (r) => r.auto_pieces,
  'End balance': (r) => +(r.endgame === 'engaged'),
}
const NAMES = Object.keys(SKILLS)

export function prepare({ scouting_wildstang }) {
  const robots = [...groupBy(scouting_wildstang.filter((r) => r.event === EVENT), 'team')].map(([team, g]) => ({ team, values: NAMES.map((n) => mean(g.map(SKILLS[n]))) }))
  const columns = NAMES.map((n, j) => zScores(robots.map((d) => d.values[j])))
  robots.forEach((d, i) => { d.scores = columns.map((c) => c[i]) })

  // walk down the tree with the busier branch first; every joint gets a place halfway between its two branches
  const rows = [], joints = [], busy = (node) => mean(node.items.map((i) => mean(robots[i].scores)))
  const walk = (node, group) => {
    if (node.index !== undefined) { rows.push({ order: rows.length, ...robots[node.index], group }); return rows.length - 0.5 }
    const branches = [node.left, node.right].sort((a, b) => busy(b) - busy(a))
    const at = branches.map((b) => walk(b, group ?? (b.height < CUT ? rows.length : undefined)))
    joints.push({ height: node.height, from: at[0], to: at[1], heights: branches.map((b) => b.height) })
    return (at[0] + at[1]) / 2
  }
  walk(cluster(robots.map((d) => d.scores)))
  rows[0].tree = joints   // the whole tree travels with the first row
  return rows
}

const groupsOf = (rows) => [...groupBy(rows, 'group').values()].map((g) => {
  const average = NAMES.map((name, j) => ({ name, score: mean(g.map((d) => d.scores[j])) })), strong = d3.sort(average.filter((s) => s.score > 0.45), (s) => -s.score).slice(0, 2)
  return { from: g[0].order, to: g.at(-1).order + 1, robots: g.length, strong: strong.map((s) => s.name.toLowerCase()) }
}).filter((g) => g.robots >= NAMED)

export function draw(el, rows) {
  const narrow = el.clientWidth < 500, f = frame(el, { height: 600, margin: { top: 34, bottom: 6, left: narrow ? 34 : 110, right: narrow ? 84 : 152 } })
  const x = d3.scaleBand(NAMES, [0, f.w]), y = (v) => (v / rows.length) * f.h, color = diverge([-2.2, 0, 2.2]), joints = rows[0].tree
  const deep = d3.scaleLinear([0, d3.max(joints, (j) => j.height)], [-5, -f.margin.left + 4])
  rampLegend(f, color, { label: 'Compared with the average robot', format: (v) => (v < 0 ? 'much less' : 'much more') })

  f.g.append('path').attr('fill', 'none').attr('stroke', C.ink2).attr('d', joints.map((j) => `M${deep(j.heights[0])},${y(j.from)}H${deep(j.height)}V${y(j.to)}H${deep(j.heights[1])}`).join(''))
  const cells = rows.flatMap((d) => NAMES.map((name, j) => ({ d, name, value: d.values[j], score: d.scores[j] })))
  const marks = f.g.append('g').selectAll('rect').data(cells).join('rect').attr('fill', (c) => color(c.score))
    .attr('x', (c) => x(c.name) + 0.5).attr('y', (c) => y(c.d.order)).attr('width', x.bandwidth() - 1).attr('height', y(1) - 0.6)
  const head = f.g.append('g').selectAll('text').data(NAMES).join('text').attr('text-anchor', 'middle').style('font-weight', 600).style('font-size', narrow ? '10px' : '11px')
  head.selectAll('tspan').data((n) => n.split(' ').map((w) => [w, x(n) + x.bandwidth() / 2])).join('tspan').attr('x', ([, at]) => at).attr('y', (w, i) => -20 + 13 * i).text(([w]) => w)

  const side = f.g.append('g').selectAll('g').data(groupsOf(rows)).join('g').attr('transform', (g) => `translate(${f.w + 7},0)`)
  side.append('path').attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 1.5).attr('d', (g) => `M0,${y(g.from) + 1.5}h5V${y(g.to) - 2}h-5`)
  const name = side.append('text').attr('y', (g) => y((g.from + g.to) / 2) - 3)
  name.append('tspan').attr('x', 11).style('font-weight', 650).text((g) => `${g.robots} robots`)
  name.append('tspan').attr('x', 11).attr('dy', 14).style('fill', C.ink2).text((g) => (g.strong.length ? g.strong.slice(0, narrow ? 1 : 2).join(', ') : 'fewer pieces'))
  const usual = new Map(NAMES.map((name, j) => [name, mean(rows.map((d) => d.values[j]))])), show = (name, v) => (name === 'End balance' ? `${fmt.pct(v)} of matches` : `${fmt.one(v)} per match`)
  tip(marks, (c) => ({ title: `Team ${c.d.team}: ${c.name.toLowerCase()}`, rows: [['This robot', show(c.name, c.value), color(c.score)], ['Average robot', show(c.name, usual.get(c.name))]] }))
}

export function takeaway(rows) {
  const groups = d3.sort(groupsOf(rows), (g) => -g.robots), big = groups[0], special = groups.filter((g) => g.strong.length && g !== big).at(-1)
  return `The biggest group has ${big.robots} of the ${rows.length} robots and is above average mainly in ${big.strong.join(' and ')}. A small group of ${special.robots} is very different: it stands out only in ${special.strong.join(' and ')}.`
}
