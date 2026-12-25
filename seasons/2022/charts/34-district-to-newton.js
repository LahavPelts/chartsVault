import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy, matchOrder, countBy } from '../../../lib/data.js'
import { median } from '../../../lib/stats.js'

export const meta = {
  id: '2022-34',
  title: 'Do robots climb as high as they promise?',
  question: 'Which rung did teams name before the event, and where did their robots really hang?',
  form: 'Alluvial diagram',
  family: 'flow',
  data: ['pit_wildstang.csv', 'scouting_wildstang.csv'],
  scope: 'Newton division 2022, all 76 robots in their first 10 qualification matches',
  shape: '[{ said, early, late, robots }] one row per path; rungs from 0 (no climb) to 4 (traversal), robots is how many took it',
  read: 'Follow the bands from left to right. A thicker band means more robots. The left column is what teams told the scouts in the pit, their work area. The other columns are the usual climb in matches 1 to 5 and in matches 6 to 10: the middle one of the five results. '
    + 'Coloured bands are robots that promised the highest rung. A failed climb counts as no climb.',
  adapt: 'Needs one row per robot and one level per stage, for example week 1, week 5 and championship. Change LEVELS and the three stages in prepare().',
}

const EVENT = '2022new', HALF = 5
const LEVELS = ['No climb', 'Low', 'Mid', 'High', 'Traversal'], RUNG = { none: 0, failed: 0, low: 1, mid: 2, high: 3, traversal: 4 }, TOP = LEVELS.length - 1
const STAGES = [['said', 'Said in the pit'], ['early', `Matches 1 to ${HALF}`], ['late', `Matches ${HALF + 1} to ${2 * HALF}`]]

export function prepare({ pit_wildstang, scouting_wildstang }) {
  const matches = groupBy(scouting_wildstang.filter((r) => r.event === EVENT), 'team')
  const paths = pit_wildstang.filter((r) => r.event === EVENT && r.climb_capability !== null && matches.has(r.team)).map((r) => {
    const climbs = sortBy(matches.get(r.team), (m) => matchOrder(m.match)).map((m) => RUNG[m.climb])
    return [RUNG[r.climb_capability], median(climbs.slice(0, HALF)), median(climbs.slice(HALF, 2 * HALF))].join()
  })
  return Object.entries(countBy(paths, (p) => p)).map(([path, robots]) => { const [said, early, late] = path.split(',').map(Number); return { said, early, late, robots } })
}

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 520, node = small ? 12 : 16, gap = 14
  const f = frame(el, { height: 440, margin: { top: 34, bottom: 8, left: small ? 76 : 88, right: small ? 78 : 90 } })
  const total = d3.sum(rows, (d) => d.robots), k = (f.h - gap * TOP) / total, x = STAGES.map((s, i) => (i * (f.w - node)) / (STAGES.length - 1))
  legend(f, [{ label: 'promised the traversal rung', color: C.s1 }, { label: 'promised a lower rung', color: C.muted }])

  // every stage: levels from the top rung down, as tall as their number of robots
  const nodes = STAGES.map(([key], s) => {
    let y = 0
    return d3.range(TOP, -1, -1).map((level) => { const n = d3.sum(rows.filter((d) => d[key] === level), (d) => d.robots), at = { s, key, level, n, y }; y += n * k + (n ? gap : 0); return at }).filter((d) => d.n)
  })
  const at = (s, level) => nodes[s].find((n) => n.level === level).y
  const bands = [0, 1].flatMap((s) => {
    const a = STAGES[s][0], b = STAGES[s + 1][0], out = {}, into = {}
    const flows = d3.flatRollup(rows, (g) => d3.sum(g, (d) => d.robots), (d) => d.said === TOP, (d) => d[a], (d) => d[b]).map(([promised, from, to, n]) => ({ s, promised, from, to, n }))
    const order = (first, second) => d3.sort(flows, (p, q) => q[first] - p[first] || q.promised - p.promised || q[second] - p[second])
    for (const d of order('from', 'to')) { d.y0 = at(s, d.from) + (out[d.from] ?? 0); out[d.from] = (out[d.from] ?? 0) + d.n * k }
    for (const d of order('to', 'from')) { d.y1 = at(s + 1, d.to) + (into[d.to] ?? 0); into[d.to] = (into[d.to] ?? 0) + d.n * k }
    return flows
  })
  const ribbon = (d) => {
    const x0 = x[d.s] + node + 1, x1 = x[d.s + 1] - 1, m = (x0 + x1) / 2, h = d.n * k
    return `M${x0},${d.y0}C${m},${d.y0} ${m},${d.y1} ${x1},${d.y1}v${h}C${m},${d.y1 + h} ${m},${d.y0 + h} ${x0},${d.y0 + h}z`
  }
  const marks = f.g.append('g').selectAll('path').data(d3.sort(bands, (d) => d.promised)).join('path').attr('d', ribbon)
    .attr('fill', (d) => (d.promised ? C.s1 : C.muted)).attr('fill-opacity', 0.6).attr('stroke', C.surface).attr('stroke-width', 0.8)
  tip(marks, (d) => ({ title: `${LEVELS[d.from]} to ${LEVELS[d.to].toLowerCase()}`, rows: [['Robots', d.n], ['Promised', d.promised ? 'traversal' : 'a lower rung']] }))

  const all = nodes.flat()
  f.g.append('g').selectAll('rect').data(all).join('rect').attr('x', (d) => x[d.s]).attr('y', (d) => d.y).attr('width', node).attr('height', (d) => d.n * k).attr('fill', C.ink2)
  f.g.append('g').selectAll('text').data(STAGES).join('text').attr('class', 'strong').attr('x', (d, s) => (s === 0 ? -f.margin.left + 4 : s === 1 ? x[1] + node / 2 : f.w + f.margin.right - 4)).attr('y', -16)
    .attr('text-anchor', (d, s) => ['start', 'middle', 'end'][s]).style('font-size', small ? '11px' : '13px').text((d) => d[1])
  const outer = all.filter((d) => d.s !== 1), left = (d) => d.s === 0
  const names = f.g.append('g').selectAll('text').data(outer).join('text').attr('x', (d) => (left(d) ? -7 : f.w + 7)).attr('y', (d) => d.y + (d.n * k) / 2 + 4).attr('text-anchor', (d) => (left(d) ? 'end' : 'start'))
  names.append('tspan').attr('class', 'strong').style('font-weight', 650).text((d) => d.n)
  names.append('tspan').text((d) => ` ${LEVELS[d.level]}`)
  f.g.append('g').selectAll('text').data(nodes[1]).join('text').attr('class', 'strong halo').attr('x', x[1] + node + 5).attr('y', (d) => d.y + (d.n * k) / 2 + 4).text((d) => (small ? d.n : `${d.n} ${LEVELS[d.level]}`))
}

export function takeaway(rows) {
  const count = (test) => d3.sum(rows.filter((d) => d.said === TOP && test(d)), (d) => d.robots), all = count(() => true), early = count((d) => d.early === TOP), late = count((d) => d.late === TOP)
  return `${late < all ? 'Not always. ' : ''}${all} robots promised the ${LEVELS[TOP].toLowerCase()} rung. It was the usual climb of ${early} of them in the first ${HALF} matches, and of ${late} (${fmt.pct(late / all)}) in the next ${HALF}. Ask what a robot can do, then watch what it does.`
}
