import { d3, frame, tip, C, fmt, inkOn } from '../../../lib/vault.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2018-04',
  title: 'Where does the score come from, layer by layer?',
  question: 'How does an average score split into match periods, and each period into single actions?',
  form: 'Icicle chart',
  family: 'composition',
  data: 'matches.csv',
  scope: 'Houston championship finals (Einstein) 2018, average of 34 alliance scores, official data',
  shape: '[{ period, source, points }] one row per action, in match order',
  read: 'The top bar is the whole score. The layer below cuts it into periods, and the last layer cuts each period into actions. Width is points, so any two blocks can be compared. Climbs include the free climb from the Levitate power-up. The thin block beside them is parking.',
  adapt: 'List next season’s actions in SOURCES as [period, name, points in one match].',
}

const EVENT = '2018cmptx'
const climbs = (m) => 30 * Math.floor(m.endgame / 30)   // endgame points are 30 per climb plus 5 per parked robot
const SOURCES = [
  ['Auto', 'Cross the line', (m) => m.auto_run_points],
  ['Auto', 'Switch', (m) => 2 * m.auto_switch_secs],
  ['Auto', 'Scale', (m) => 2 * m.auto_scale_secs],
  ['Teleop', 'Own switch', (m) => m.teleop_switch_secs],
  ['Teleop', 'Scale', (m) => m.teleop_scale_secs],
  ['Teleop', 'Vault', (m) => m.vault_points],
  ['Endgame', 'Climbs', climbs],
  ['Endgame', 'Parking', (m) => m.endgame - climbs(m)],
  ['Fouls', 'Opponent’s fouls', (m) => m.foul],
]
const COLORS = { Auto: C.s1, Teleop: C.s2, Endgame: C.s3, Fouls: C.muted }

export function prepare({ matches }) {
  const played = matches.filter((m) => m.event === EVENT && m.vault_points !== null)
  return SOURCES.map(([period, source, points]) => ({ period, source, points: mean(played.map(points)) }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 340, margin: { top: 2, right: 1, bottom: 2, left: 1 } })
  const tree = d3.hierarchy([null, d3.group(rows, (d) => d.period)], (d) => (d[1] instanceof Map ? [...d[1]] : Array.isArray(d[1]) ? d[1] : null)).sum((d) => d.points ?? 0)
  d3.partition().size([f.w, 1])(tree)
  const top = [0, 58, 154, f.h], total = tree.value
  const cells = tree.descendants().map((n) => ({
    depth: n.depth, points: n.value, x: n.x0, w: n.x1 - n.x0, y: top[n.depth], h: top[n.depth + 1] - top[n.depth],
    name: ['Average score', n.data[0], n.data.source][n.depth], period: [null, n.data[0], n.data.period][n.depth],
  }))

  const marks = f.g.append('g').selectAll('rect').data(cells).join('rect')
    .attr('x', (d) => d.x + 1).attr('y', (d) => d.y + 1).attr('width', (d) => Math.max(1, d.w - 2)).attr('height', (d) => d.h - 2).attr('rx', 2)
    .attr('fill', (d) => (d.depth ? COLORS[d.period] : C.faint)).attr('fill-opacity', (d) => [1, 1, 0.38][d.depth])
  tip(marks, (d) => ({ title: d.depth === 2 ? `${d.period}: ${d.name.toLowerCase()}` : d.name, rows: [['Points', fmt.one(d.points), COLORS[d.period]], ['Share of the score', fmt.pct1(d.points / total)]] }))

  // wide blocks: name with the points underneath; narrow blocks: one line turned upright; the thinnest only answer to the tooltip
  const label = f.g.append('g').style('pointer-events', 'none').selectAll('text').data(cells.filter((d) => d.w >= 15)).join('text')
    .attr('text-anchor', 'middle').attr('transform', (d) => `translate(${d.x + d.w / 2},${d.y + d.h / 2})${d.w < 62 ? 'rotate(-90)' : ''}`).style('fill', (d) => (d.depth === 1 ? inkOn(COLORS[d.period]) : null))
  label.append('tspan').attr('x', 0).attr('y', (d) => (d.w < 62 ? 4 : -4)).text((d) => d.name)
  label.append('tspan').attr('class', 'strong').style('font-weight', 650).style('font-size', (d) => (d.w < 62 ? null : d.depth ? '14px' : '18px'))
    .attr('x', (d) => (d.w < 62 ? null : 0)).attr('y', (d) => (d.w < 62 ? null : 15)).attr('dx', (d) => (d.w < 62 ? 5 : null)).text((d) => fmt.int(d.points))
}

export function takeaway(rows) {
  const total = d3.sum(rows, (d) => d.points), [first, second] = d3.sort(rows, (d) => -d.points), auto = d3.sum(rows.filter((d) => d.period === 'Auto'), (d) => d.points)
  return `${first.source} (${fmt.int(first.points)} points) and ${second.source.toLowerCase()} (${fmt.int(second.points)}) make ${fmt.pct((first.points + second.points) / total)} of an average ${fmt.int(total)}-point score. Auto adds only ${fmt.int(auto)} points.`
}
