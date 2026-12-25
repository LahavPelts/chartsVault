import { d3, frame, legend, labelPoints, tip, cat, C, fmt } from '../../../lib/vault.js'
import { summarise, top } from '../../../lib/data.js'
import { mean, zScores, distance, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2026-14',
  title: 'Who plays like many others, and who is special?',
  question: 'If we link every robot to one that plays like it, who sits in the middle and who at the ends?',
  form: 'Minimum spanning tree',
  family: 'relationship',
  data: 'scouting_3128.csv',
  scope: 'Curie division 2026, 124 qualification matches, the 40 robots that score the most fuel',
  shape: '[{ team, role, skills: { "Teleop fuel": 190 }, to, length, x, y }] one row per robot; to is the robot it is linked to',
  read: 'Each dot is a robot and each line joins two robots that play alike. The lines connect all robots with the smallest possible total length, so there is no circle in the picture. A longer line means less alike, but the lengths are only roughly to scale, because the tree has to fit on the page; the tooltip has the exact distance. Follow the lines: the change is small from step to step. Robots with many lines have several others that play like them. Robots at the end of a long line are special. Colour shows the skill where a robot is furthest above the others. Only the lines count; the empty space between branches means nothing.',
  adapt: 'Change the list in SKILLS. More than about 50 robots become hard to read, so SHOW keeps the best ones.',
}

const SHOW = 40, HUB = 4
const SKILLS = {
  'Teleop fuel': (r) => r.tele_fuel_scored_est,
  'Auto fuel': (r) => r.auto_fuel_scored_est,
  'Fuel passed': (r) => r.auto_feeds + r.tele_feeds,
  'Seconds defending': (r) => r.defending_seconds,
}
const NAMES = Object.keys(SKILLS), ROLES = ['Scoring', 'Passing', 'Defending'], ROLE_OF = ['Scoring', 'Scoring', 'Passing', 'Defending']

export function prepare({ scouting_3128 }) {
  const averages = (value) => Object.fromEntries(NAMES.map((n) => [n, (g) => mean(g.map(value(n)))]))
  const perMatch = summarise(scouting_3128, ['team', 'match'], averages((n) => SKILLS[n]))   // two scouts on one robot count once
  const all = summarise(perMatch, 'team', averages((n) => (r) => r[n])).map(({ team, ...skills }) => ({ team, skills }))
  const robots = top(all, SHOW, (d) => d.skills['Teleop fuel']), columns = NAMES.map((n) => zScores(robots.map((r) => r.skills[n]))), z = robots.map((_, i) => columns.map((c) => c[i]))
  // Prim's method: start with one robot and always add the closest robot that is not in the tree yet
  const links = [], inside = new Set([0])
  while (inside.size < robots.length) {
    const next = d3.least([...inside].flatMap((a) => robots.flatMap((_, b) => (inside.has(b) ? [] : [{ a, b, length: distance(z[a], z[b]) }]))), (d) => d.length)
    links.push(next); inside.add(next.b)
  }
  const place = layout(robots.length, links), into = new Map(links.map((l) => [l.b, l]))
  return robots.map((r, i) => ({ ...r, role: ROLE_OF[d3.greatestIndex(z[i])], to: into.has(i) ? robots[into.get(i).a].team : null, length: into.get(i)?.length ?? null, ...place[i] }))
}

/** Places the tree on a flat sheet, 0 to 1 both ways: first as a fan, so no lines cross, then springs pull each line to its length. */
function layout(n, links) {
  const root = d3.tree().size([2 * Math.PI, 1])(d3.stratify().id(String).parentId((i) => links.find((l) => l.b === i)?.a.toString() ?? null)(d3.range(n)))
  const nodes = d3.sort(root.descendants(), (d) => +d.id).map((d) => ({ x: 320 * d.y * Math.cos(d.x), y: 320 * d.y * Math.sin(d.x) })), typical = d3.mean(links, (l) => l.length)
  d3.forceSimulation(nodes).stop().force('link', d3.forceLink(links.map((l) => ({ source: l.a, target: l.b, length: l.length }))).distance((l) => 8 + (36 * l.length) / typical).strength(1).iterations(8))
    .force('push', d3.forceManyBody().strength(-190)).force('apart', d3.forceCollide(17)).force('flat', d3.forceY().strength(0.09)).force('centre', d3.forceX().strength(0.03)).tick(500)
  const [x, y] = ['x', 'y'].map((k) => d3.scaleLinear(d3.extent(nodes, (d) => d[k]), [0, 1]))
  return nodes.map((d) => ({ x: x(d.x), y: y(d.y) }))
}

const linksOf = (rows, d) => rows.filter((r) => r.to === d.team).length + (d.to === null ? 0 : 1)

export function draw(el, rows) {
  const narrow = (el.clientWidth || 720) < 500, f = frame(el, { height: narrow ? 520 : 480, margin: { top: 28, left: 34, right: 34, bottom: 24 } }), color = cat(ROLES), at = new Map(rows.map((d) => [d.team, d]))
  const px = (d) => f.w * (narrow ? d.y : d.x), py = (d) => f.h * (narrow ? d.x : d.y), r = (d) => (linksOf(rows, d) >= HUB ? 10 : 7) - (narrow ? 1.5 : 0)
  legend(f, ROLES.map((n) => ({ label: n, color: color(n), shape: 'dot' })), { title: 'Stands out in' })
  f.g.append('g').attr('stroke', C.axis).attr('stroke-width', 2).selectAll('line').data(rows.filter((d) => d.to !== null)).join('line')
    .attr('x1', px).attr('y1', py).attr('x2', (d) => px(at.get(d.to))).attr('y2', (d) => py(at.get(d.to)))
  const marks = f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', px).attr('cy', py).attr('r', r).attr('fill', (d) => color(d.role)).attr('stroke', C.surface).attr('stroke-width', 2)
  // names keep clear of the dots and of five points along every line
  const along = rows.filter((d) => d.to !== null).flatMap((d) => d3.range(0.15, 1, 0.17).map((t) => ({ x: d.x + t * (at.get(d.to).x - d.x), y: d.y + t * (at.get(d.to).y - d.y) })))
  labelPoints(f, d3.sort(rows, (d) => -linksOf(rows, d)), { x: px, y: py, r: narrow ? 5 : 7, text: (d) => d.team, avoid: [...rows, ...along] })
  tip(marks, (d) => ({ title: String(d.team), rows: [...NAMES.map((n) => [n, fmt.int(d.skills[n])]), ['Lines', linksOf(rows, d)], ...(d.to === null ? [] : [[`Distance to ${d.to}`, fmt.two(d.length)]])] }))
}

export function takeaway(rows) {
  const most = d3.max(rows, (d) => linksOf(rows, d)), hubs = rows.filter((d) => linksOf(rows, d) === most).map((d) => d.team), links = rows.filter((d) => d.to !== null), usual = sum(links.map((d) => d.length)) / links.length
  const special = d3.greatest(rows.filter((d) => linksOf(rows, d) === 1), (d) => d.length ?? links.find((r) => r.to === d.team).length), long = special.length ?? links.find((r) => r.to === special.team).length
  const names = hubs.length > 1 ? `${hubs.slice(0, -1).join(', ')} and ${hubs.at(-1)} have` : `${hubs[0]} has`
  return `${names} the most similar neighbours, ${most}${hubs.length > 1 ? ' each' : ''}. ${special.team} is the most special end: its line is ${fmt.one(long / usual)} times as long as an average one, so no other robot plays quite like it.`
}
