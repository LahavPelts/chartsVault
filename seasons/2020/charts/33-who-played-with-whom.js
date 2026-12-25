import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2020-33',
  title: 'How soon is every team connected?',
  question: 'After how many matches does a chain of shared partners link every team at the event with every other?',
  form: 'Force-directed network',
  family: 'flow',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Israel district event 1, 2020: 32 teams, 59 qualification matches; the picture shows the first matches only',
  shape: '[{ team, name, x, y, partners, after, matches }] one row per team; x and y are 0 to 1, after = matches played when all teams are connected',
  read: 'Each dot is a team. A line means that the two were partners in one of the first matches. Partners pull each other close and all other teams push apart, so only the lines matter, not left or right. The orange chain joins two teams that are as far apart as possible, by the shortest way between them. This matters for OPR, a rating that splits alliance scores between the robots: it can only compare teams that are linked like this, and it needs at least as many scores as there are robots.',
  adapt: 'Change EVENT. For another network, for example who scouted with whom, fill partners with your own lists.',
}

const EVENT = '2020isde1'

/** Steps from one team to every other, and the team before it on the way. */
function steps(start, partners) {
  const seen = new Map([[start, { far: 0, from: null }]])
  for (const [team] of seen) for (const next of partners.get(team)) if (!seen.has(next)) seen.set(next, { far: seen.get(team).far + 1, from: team })
  return seen
}

export function prepare({ matches, teams }) {
  const list = teams.filter((t) => t.event === EVENT), quals = sortBy(matches.filter((r) => r.event === EVENT && r.level === 'qm'), 'num')
  const partners = new Map(list.map((t) => [t.team, new Set()]))
  let after = 0
  do {
    after++
    for (const r of quals.filter((q) => q.num === after)) {
      const three = [r.team1, r.team2, r.team3]
      for (const [a, b] of d3.cross(three, three)) if (a !== b) partners.get(a).add(b)
    }
  } while (steps(list[0].team, partners).size < list.length && after < quals.at(-1).num)

  // the layout starts from fixed places, so the picture is always the same
  const nodes = list.map((t) => ({ id: t.team })), links = [...partners].flatMap(([a, set]) => [...set].filter((b) => b > a).map((b) => ({ source: a, target: b })))
  d3.forceSimulation(nodes).stop().force('link', d3.forceLink(links).id((d) => d.id).distance(34).strength(0.7)).force('push', d3.forceManyBody().strength(-170))
    .force('x', d3.forceX().strength(0.035)).force('y', d3.forceY().strength(0.07)).force('room', d3.forceCollide(17)).tick(500)
  const x = d3.scaleLinear(d3.extent(nodes, (d) => d.x), [0, 1]), y = d3.scaleLinear(d3.extent(nodes, (d) => d.y), [0, 1])
  return list.map((t, i) => ({ team: t.team, name: t.name, x: x(nodes[i].x), y: y(nodes[i].y), partners: [...partners.get(t.team)], after,
    matches: quals.at(-1).num }))
}

/** All distances between two teams, and the longest chain. */
function chains(rows) {
  const partners = new Map(rows.map((d) => [d.team, d.partners]))
  const pairs = rows.flatMap((d) => [...steps(d.team, partners)].filter(([, s]) => s.far).map(([to, s]) => ({ from: d.team, to, far: s.far })))
  const longest = d3.greatest(pairs, (p) => p.far), way = steps(longest.from, partners), path = [longest.to]
  while (path.at(-1) !== longest.from) path.push(way.get(path.at(-1)).from)
  return { average: d3.mean(pairs, (p) => p.far), path, pairs }
}

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 500, r = small ? 11 : 16, f = frame(el, { height: small ? 520 : 480, margin: { top: 22, bottom: 22, left: 24, right: 24 } })
  const x = (d) => d.x * f.w, y = (d) => d.y * f.h, at = new Map(rows.map((d) => [d.team, d])), { path, pairs } = chains(rows)
  legend(f, [{ label: 'Team', color: C.muted, shape: 'dot' }, { label: 'Were partners', color: C.axis, shape: 'line' },
    { label: 'Longest chain', color: C.s2, shape: 'line' }])
  const onPath = new Set(path.slice(1).flatMap((t, i) => [`${t}-${path[i]}`, `${path[i]}-${t}`]))
  const links = rows.flatMap((d) => d.partners.filter((p) => p > d.team).map((p) => ({ a: d, b: at.get(p), hot: onPath.has(`${d.team}-${p}`) })))
  f.g.append('g').selectAll('line').data(d3.sort(links, (l) => l.hot)).join('line').attr('x1', (l) => x(l.a)).attr('y1', (l) => y(l.a)).attr('x2', (l) => x(l.b))
    .attr('y2', (l) => y(l.b))
    .attr('stroke', (l) => (l.hot ? C.s2 : C.axis)).attr('stroke-width', (l) => (l.hot ? 4 : 1.5))
  const node = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${x(d)},${y(d)})`)
  node.append('circle').attr('r', r).attr('fill', (d) => (path.includes(d.team) ? C.s2 : C.muted)).attr('stroke', C.surface).attr('stroke-width', 2)
  node.append('text').attr('text-anchor', 'middle').attr('y', 4).style('font-size', small ? '9.5px' : '11px').style('font-weight', 600)
    .style('fill', (d) => (path.includes(d.team) ? 'var(--on-light)' : C.ink)).text((d) => d.team)
  tip(node, (d) => ({ title: `${d.team} ${d.name}`, rows: [['Different partners so far', d.partners.length],
    ['Average steps to the others', fmt.one(d3.mean(pairs.filter((p) => p.from === d.team), (p) => p.far))]] }))
}

export function takeaway(rows) {
  const { average, path } = chains(rows), d = rows[0]
  return `After only ${d.after} of ${d.matches} matches every team is linked to every other through shared partners. It still takes ${fmt.one(average)} steps on average and ${path.length - 1} at most. ${2 * d.after < rows.length ? `And ${d.after} matches give only ${2 * d.after} scores for ${rows.length} robots, too few to calculate an OPR` : 'From here on an OPR can be calculated, but it is still shaky'}.`
}
