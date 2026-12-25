import { d3, frame, tip, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2023-23',
  title: 'Where exactly do 100 points come from?',
  question: 'If a Championship alliance scored exactly 100 points, how many would come from each part of the game?',
  form: 'Decomposition tree',
  family: 'composition',
  data: 'matches.csv',
  scope: 'The 8 Championship divisions 2023, qualification matches, average of all alliances, official scores',
  shape: '{ name, points, average, children: [...] } as one row: a tree, points add up to 100',
  read: 'Start on the left and follow the lines to the right. Each box splits into its parts, the biggest on top. A thicker line means more points. The coloured path always follows the biggest part. A link is three filled nodes side by side in one row. The official data does not split endgame points further.',
  adapt: 'Rewrite TREE with next season’s parts: a name with either a list of parts or a function that gives the points.',
}

const inEvent = (r) => r.week === 8 && r.level === 'qm'
// auto_charge_points = 3 per robot that left the community + 8 (docked) or 12 (level); only one split fits each value
const charge = (r) => [12, 8, 0].find((c) => r.auto_charge_points >= c && (r.auto_charge_points - c) % 3 === 0 && r.auto_charge_points - c <= 9)
const TREE = ['Total', [
  ['Teleop', [['Game pieces', (r) => r.teleop_grid_points], ['Links', (r) => 5 * r.links]]],
  ['Auto', [['Game pieces', (r) => r.auto_grid_points], ['Charge station', charge], ['Leaving the community', (r) => r.auto_charge_points - charge(r)]]],
  ['Endgame', [['Charge and parking', (r) => r.endgame]]],
  ['Opponent fouls', (r) => r.foul],
]]

export function prepare({ matches }) {
  const list = matches.filter((r) => inEvent(r) && r.score > 0), all = d3.mean(list, (r) => r.score)
  const build = ([name, parts]) => {
    if (typeof parts === 'function') { const average = d3.mean(list, parts); return { name, average, points: (100 * average) / all } }
    const children = parts.map(build).sort((a, b) => b.points - a.points)
    return { name, average: d3.sum(children, (c) => c.average), points: d3.sum(children, (c) => c.points), children }
  }
  return [build(TREE)]
}

export function draw(el, [tree]) {
  const small = (el.clientWidth || 720) < 520
  const f = frame(el, { height: 470, margin: { top: 10, right: 4, bottom: 10, left: 4 } })
  const root = d3.hierarchy(tree), depth = root.height, leaves = root.leaves(), k = small ? 0.62 : 0.8   // pixels per point
  const slot = f.h / leaves.length, bw = small ? 88 : 168
  const tall = (d) => Math.max(small ? 52 : 46, k * d.data.points)
  leaves.forEach((d, i) => { d.y = slot * (i + 0.5) })
  root.eachAfter((d) => { d.x = (d.depth * (f.w - bw)) / depth; if (d.children) d.y = d3.mean(d3.extent(d.children, (c) => c.y)) })
  for (let d = root; d; d = d.children?.[0]) d.main = true

  // lines leave a box stacked on top of each other, so their widths together equal the box's own share
  const links = root.descendants().filter((d) => d.children).flatMap((p) => {
    let at = p.y - (k * p.data.points) / 2
    return p.children.map((c) => { const size = k * c.data.points, from = at + size / 2; at += size; return { from: [p.x + bw, from], to: [c.x, c.y], size, main: c.main } })
  })
  f.g.append('g').attr('fill', 'none').selectAll('path').data(d3.sort(links, (l) => !!l.main)).join('path')
    .attr('d', (l) => d3.linkHorizontal()({ source: l.from, target: l.to })).attr('stroke', (l) => (l.main ? C.s1 : C.muted))
    .attr('stroke-width', (l) => Math.max(1.5, l.size)).attr('stroke-opacity', 0.55)

  const box = f.g.append('g').selectAll('g').data(root.descendants()).join('g').attr('transform', (d) => `translate(${d.x},${d.y - tall(d) / 2})`)
  box.append('rect').attr('width', bw).attr('height', tall).attr('rx', 4).attr('fill', C.surface).attr('stroke', (d) => (d.main ? C.s1 : C.axis))
    .attr('stroke-width', (d) => (d.main ? 2 : 1))
  box.append('rect').attr('x', 8).attr('y', (d) => tall(d) - 11).attr('width', bw - 16).attr('height', 5).attr('rx', 2.5).attr('fill', C.faint)
  box.append('rect').attr('x', 8).attr('y', (d) => tall(d) - 11).attr('width', (d) => Math.max(2, ((bw - 16) * d.data.points) / 100)).attr('height', 5)
    .attr('rx', 2.5).attr('fill', (d) => (d.main ? C.s1 : C.muted))
  if (small) {
    box.append('text').attr('x', 8).attr('y', 16).text((d) => SHORT[d.data.name] ?? d.data.name)
    box.append('text').attr('class', 'strong').attr('x', 8).attr('y', 33).style('font-size', '14px').text((d) => fmt.one(d.data.points))
  } else {
    box.append('text').attr('x', 8).attr('y', (d) => tall(d) / 2 - 1).text((d) => d.data.name)
    box.append('text').attr('class', 'strong').attr('x', bw - 8).attr('y', (d) => tall(d) / 2).attr('text-anchor', 'end').style('font-size', '15px')
      .text((d) => fmt.auto(+d.data.points.toFixed(1)))
  }
  tip(box, (d) => ({
    title: d.data.name,
    rows: [
      ['Of every 100 points', fmt.one(d.data.points)], ['Average per match', fmt.one(d.data.average)],
      ...(d.parent ? [[`Share of ${d.parent.data.name.toLowerCase()}`, fmt.pct(d.data.points / d.parent.data.points)]] : []),
    ],
  }))
}
const SHORT = { 'Leaving the community': 'Leaving', 'Charge and parking': 'Charge, park', 'Opponent fouls': 'Fouls' }

export function takeaway([tree]) {
  const [first] = tree.children, find = (a, b) => tree.children.find((c) => c.name === a)?.children?.find((c) => c.name === b)?.points ?? 0
  const pieces = find('Teleop', 'Game pieces') + find('Auto', 'Game pieces'), links = find('Teleop', 'Links')
  return `${first.name} gives ${fmt.int(first.points)} of every 100 points. Placing cones and cubes pays ${fmt.int(pieces)} directly, and their links add ${fmt.int(links)} more, so ${fmt.int(pieces + links)} of 100 points start with a game piece.`
}
