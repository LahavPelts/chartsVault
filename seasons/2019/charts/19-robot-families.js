import { d3, frame, xAxis, tip, cat, C, fmt } from '../../../lib/vault.js'
import { groupBy, top } from '../../../lib/data.js'
import { cluster, mean, zScores } from '../../../lib/stats.js'

export const meta = {
  id: '2019-19',
  title: 'Which robots play alike?',
  question: 'Can we sort the strongest robots into a few families by what they do?',
  form: 'Dendrogram',
  family: 'relationship',
  data: 'scouting_4611_ohcl.csv',
  scope: 'Buckeye Regional 2019, the 24 robots that placed the most points in game pieces, 90 qualification matches',
  shape: '[{ team, "Hatch panels": 4.0, Cargo: 4.2, ... }] one row per robot, one column per skill',
  read: 'Start at the team numbers and move left. Two robots that play alike join early; the further left they join, the more different they are. Cutting the tree at the dashed line gives the families. Each family is named after the skill where it is furthest above the average of these robots, and the number is its average in that skill. Counted by scouts.',
  adapt: 'List your own columns in SKILLS as [name, family name, value for one match], and pick how many FAMILIES you want.',
}

const ROBOTS = 24, FAMILIES = 4, CLIMB = [0, 3, 6, 12]
const placed = (r, test) => d3.sum(Object.keys(r).filter((k) => /^(ss|tele)_/.test(k) && test.test(k)), (k) => r[k])
const SKILLS = [
  ['Hatch panels', 'Panel specialists', (r) => placed(r, /hatch/)],
  ['Cargo', 'Cargo robots', (r) => placed(r, /cargo/)],
  ['Upper rocket pieces', 'High reachers', (r) => placed(r, /mid|high/)],
  ['Climb points', 'Climbers', (r) => CLIMB[r.climb_level]],
]
const nameOf = new Map(SKILLS)

export function prepare({ scouting_4611_ohcl }) {
  const robots = [...groupBy(scouting_4611_ohcl.filter((r) => r.showed_up), 'team')].map(([team, g]) => ({ team, ...Object.fromEntries(SKILLS.map(([name, , value]) => [name, mean(g.map(value))])) }))
  return top(robots, ROBOTS, (d) => 2 * d['Hatch panels'] + 3 * d['Cargo'])
}

/** The tree, the height where it falls into FAMILIES parts, and those parts from top to bottom. */
function grow(rows) {
  const skills = Object.keys(rows[0]).filter((k) => k !== 'team'), z = skills.map((s) => zScores(rows.map((d) => d[s])))
  const root = cluster(rows.map((_, i) => z.map((c) => c[i]))), joins = [], families = []
  const walk = (n) => { if (n.left) { joins.push(n); walk(n.left); walk(n.right) } }
  walk(root)
  const heights = d3.sort(joins, (n) => -n.height).map((n) => n.height), cut = (heights[FAMILIES - 2] + heights[FAMILIES - 1]) / 2
  const split = (n) => { if (n.height >= cut) { split(n.left); split(n.right) } else { const skill = d3.greatest(skills, (s) => mean(n.items.map((i) => z[skills.indexOf(s)][i]))); families.push({ node: n, items: n.items, skill, name: nameOf.get(skill) ?? skill, value: mean(n.items.map((i) => rows[i][skill])) }) } }
  split(root)
  return { root, joins, cut, families, skills }
}

export function draw(el, rows) {
  const { root, joins, cut, families, skills } = grow(rows), narrow = el.clientWidth < 500, color = cat(families)
  const f = frame(el, { height: rows.length * 20 + 70, margin: { top: 24, left: 12, right: narrow ? 164 : 210, bottom: 44 } })
  const x = d3.scaleLinear([0, root.height * 1.04], [f.w, 0]), y = d3.scalePoint(root.items, [8, f.h - 8])
  const at = (n) => (n.at ??= n.left ? (at(n.left) + at(n.right)) / 2 : y(n.index)), familyOf = (n) => families.find((q) => n.items.every((i) => q.items.includes(i)))
  xAxis(f, x, { label: narrow ? 'How different' : 'How different two groups are (0 = the same)', ticks: narrow ? 4 : 6 })

  // each join is a bracket: from the left child's end, up to the join, down to the right child's end
  const elbow = (n) => `M${x(n.left.height)},${at(n.left)}H${x(n.height)}V${at(n.right)}H${x(n.right.height)}`
  const links = f.g.append('g').attr('fill', 'none').attr('stroke-width', 2).selectAll('path').data(joins).join('path').attr('d', elbow).attr('stroke', (n) => (familyOf(n) ? color(familyOf(n)) : C.ink2))
  f.g.append('path').attr('d', `M${x(root.height)},${at(root)}H0`).attr('stroke', C.ink2).attr('stroke-width', 2)
  f.g.append('g').attr('stroke-width', 2).selectAll('line').data(families.filter((q) => !q.node.left)).join('line').attr('x1', f.w).attr('x2', x(cut)).attr('y1', (q) => at(q.node)).attr('y2', (q) => at(q.node)).attr('stroke', color)
  f.g.append('line').attr('class', 'ref').attr('x1', x(cut)).attr('x2', x(cut)).attr('y1', -8).attr('y2', f.h)
  f.g.append('text').attr('class', 'soft').attr('x', x(cut)).attr('y', -12).attr('text-anchor', 'middle').text('cut here')

  const names = f.g.append('g').selectAll('text').data(root.items).join('text').attr('x', f.w + 8).attr('y', (i) => y(i) + 4).text((i) => rows[i].team)
  const side = f.g.append('g').selectAll('g').data(families).join('g').attr('transform', (q) => `translate(${f.w + 46},${(y(q.items[0]) + y(q.items.at(-1))) / 2})`)
  side.append('rect').attr('width', 4).attr('rx', 2).attr('y', (q) => (y(q.items[0]) - y(q.items.at(-1))) / 2 - 7).attr('height', (q) => y(q.items.at(-1)) - y(q.items[0]) + 14).attr('fill', color)
  side.append('text').attr('class', 'strong').attr('x', 12).attr('y', -3).style('font-size', '13px').text((q) => q.name)
  side.append('text').attr('class', 'soft').attr('x', 12).attr('y', 13).text((q) => `${fmt.one(q.value)} ${narrow ? q.skill.toLowerCase().split(' ').slice(-1) : q.skill.toLowerCase()}`)
  const averages = (items) => skills.map((s) => [s, fmt.one(mean(items.map((i) => rows[i][s])))])
  tip(names, (i) => ({ title: `Team ${rows[i].team}`, rows: averages([i]) }))
  tip(links, (n) => ({ title: `${n.items.length} robots, difference ${fmt.one(n.height)}`, rows: averages(n.items) }))
}

export function takeaway(rows) {
  const { families } = grow(rows), size = d3.sort(families, (q) => -q.items.length), small = size.at(-1), s = small.items.length === 1 ? '' : 's'
  return `The biggest family is ${size[0].items.length} ${size[0].name.toLowerCase()} with ${fmt.one(size[0].value)} ${size[0].skill.toLowerCase()} a match. The smallest is ${small.name.toLowerCase()}: team${s} ${small.items.map((i) => rows[i].team).join(' and ')}, with ${fmt.one(small.value)} ${small.skill.toLowerCase()}. Pick from different families to cover every job.`
}
