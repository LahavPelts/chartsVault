import { d3, frame, legend, labelPoints, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, uniqueBy } from '../../../lib/data.js'
import { distance, kmeans, mean, sum, zScores } from '../../../lib/stats.js'

export const meta = {
  id: '2024-14',
  title: 'If our first choice is gone, who plays alike?',
  question: 'Which robots do the same jobs as the one we wanted to pick?',
  form: 'Similarity network',
  family: 'relationship',
  data: ['scouting_wildstang.csv', 'teams.csv'],
  scope: 'Newton division 2024, all 75 robots, qualification matches, scouted by people',
  shape: '[{ team, name, kind, strength, x, y, links: [team, team], skills: { ... } }] one row per robot',
  read: 'Each dot is a robot, joined by a line to the two robots that play most like it. Alike means close in all five skills together: auto, speaker, amp, passes and climbing. Follow the lines from your favourite to find a second choice. Only neighbours matter here; up, down, left and right mean nothing.',
  adapt: 'Change WANTED to the robot you want, and SKILLS to the numbers that describe a robot next season.',
}

const EVENT = '2024new'
const WANTED = 254
const NEIGHBOURS = 2
const SKILLS = {
  'Auto notes': (r) => r.auto_speaker_made + r.auto_amp_made,
  'Speaker notes': (r) => r.tele_speaker_made,
  'Amp notes': (r) => r.tele_amp_made,
  'Passes': (r) => r.passes,
  'Climb rate': (r) => +(r.endgame === 'climbed'),
}
const KINDS = { 'Mostly scorers': C.s1, 'Mostly passers': C.s2, 'Other robots': C.muted }

export function prepare({ scouting_wildstang, teams }) {
  const names = new Map(uniqueBy(teams, 'team').map((t) => [t.team, t.name])), keys = Object.keys(SKILLS)
  const robots = [...groupBy(scouting_wildstang.filter((r) => r.event === EVENT && !r.set_aside_by_team), 'team')]
    .map(([team, g]) => ({ team, name: names.get(team), skills: Object.fromEntries(keys.map((k) => [k, mean(g.map(SKILLS[k]))])) }))
  const columns = keys.map((k) => zScores(robots.map((d) => d.skills[k]))), points = robots.map((_, i) => columns.map((c) => c[i]))   // same weight for every skill
  const { labels, centers } = kmeans(points, 3), scorers = d3.greatestIndex(centers, (c) => c[1] + c[2]), passers = d3.greatestIndex(centers, (c) => (c === centers[scorers] ? -Infinity : c[3]))
  const kinds = Object.keys(KINDS), kind = (i) => (labels[i] === scorers ? kinds[0] : labels[i] === passers ? kinds[1] : kinds[2])
  const near = points.map((p, i) => d3.sort(points.map((q, j) => ({ j, far: distance(p, q) })).filter((d) => d.j !== i), (d) => d.far).slice(0, NEIGHBOURS))

  const nodes = robots.map((d, i) => ({ i })), links = near.flatMap((list, i) => list.map(({ j, far }) => ({ source: i, target: j, far })))
  d3.forceSimulation(nodes).force('link', d3.forceLink(links).distance((l) => 26 + 10 * l.far).strength(0.6)).force('push', d3.forceManyBody().strength(-110).distanceMax(260))
    .force('x', d3.forceX().strength(0.06)).force('y', d3.forceY().strength(0.1)).force('room', d3.forceCollide(19)).stop().tick(500)
  return robots.map((d, i) => ({ ...d, kind: kind(i), strength: sum(points[i]), x: nodes[i].x, y: nodes[i].y, links: near[i].map(({ j }) => robots[j].team) })).sort((a, b) => b.strength - a.strength)
}

export function draw(el, rows) {
  const narrow = (el.clientWidth || 720) < 560, f = frame(el, { height: narrow ? 460 : 540, margin: { top: 16, right: 24, bottom: 12, left: 24 } })
  const x = d3.scaleLinear(d3.extent(rows, (d) => d.x), [0, f.w]), y = d3.scaleLinear(d3.extent(rows, (d) => d.y), [0, f.h]), r = narrow ? 5 : 7
  const px = (d) => x(d.x), py = (d) => y(d.y), of = new Map(rows.map((d) => [d.team, d])), star = of.get(WANTED), second = star.links.map((t) => of.get(t))
  const lines = rows.flatMap((a) => a.links.map((t) => ({ a, b: of.get(t), main: a === star }))).sort((p, q) => p.main - q.main)

  legend(f, Object.entries(KINDS).map(([label, color]) => ({ label, color, shape: 'dot' })))
  f.g.append('g').selectAll('line').data(lines).join('line').attr('x1', (l) => px(l.a)).attr('y1', (l) => py(l.a)).attr('x2', (l) => px(l.b)).attr('y2', (l) => py(l.b))
    .attr('stroke', (l) => (l.main ? C.ink : C.axis)).attr('stroke-width', (l) => (l.main ? 3 : 1.25))
  const dots = f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', px).attr('cy', py).attr('r', (d) => (d === star ? r + 3 : r))
    .attr('fill', (d) => KINDS[d.kind]).attr('stroke', (d) => (d === star || second.includes(d) ? C.ink : C.surface)).attr('stroke-width', (d) => (d === star || second.includes(d) ? 2.5 : 1.5))
  labelPoints(f, [star, ...second, ...rows.filter((d) => d !== star && !second.includes(d))], { x: px, y: py, r: r + 4, cls: 'strong', text: (d) => d.team, max: narrow ? 14 : 26, avoid: rows })
  tip(dots, (d) => ({ title: `${d.team} ${d.name}`, rows: [...Object.entries(d.skills).map(([k, v]) => [k, k === 'Climb rate' ? fmt.pct(v) : fmt.one(v)]), ['Plays most like', d.links.join(', ')]] }))
}

export function takeaway(rows) {
  const star = rows.find((d) => d.team === WANTED), [a, b] = star.links.map((t) => rows.find((d) => d.team === t)), notes = (d) => fmt.one(d.skills['Speaker notes'])
  return `If ${star.team} is gone, look at ${a.team} and ${b.team}. They play most like it: ${notes(a)} and ${notes(b)} speaker notes a match against ${notes(star)}, with similar amp, passing, auto and climbing numbers.`
}
