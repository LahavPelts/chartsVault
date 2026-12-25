import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, top } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2019-34',
  title: 'Which robots want the same targets?',
  question: 'If two of these robots were partners, would they need the same places to score?',
  form: 'Bipartite graph',
  family: 'flow',
  data: 'scouting_6135_ontario.csv',
  scope: 'Ontario championship 2019, Science division, the 12 robots that placed the most pieces in 80 qualification matches',
  shape: '[{ team, matches, target, value, favourite }] one row per robot and target; favourite marks the robot’s highest value, or two if they are equal',
  read: 'Robots are on the left, places to score on the right. A thicker line means more pieces per match. The coloured line goes to the place where the robot scores most pieces, its favourite; two equal places are both coloured. Grey lines are its other places, and very rare ones are left out. Point at a robot or a target to see only its lines. Counted by scouts, who miss some cargo.',
  adapt: 'List next season’s targets and their columns in TARGETS. LEAST hides lines that would only add clutter.',
}

const EVENT = '2019oncmp1', SHOW = 12, LEAST = 0.3
const TARGETS = {   // name: [column without ss_ or tele_, piece]
  'Ship cargo': ['ship_cargo', 'cargo'], 'Ship panels': ['ship_hatch', 'panel'],
  'Low rocket panels': ['rocket_hatch_low', 'panel'], 'Middle rocket panels': ['rocket_hatch_mid', 'panel'], 'High rocket panels': ['rocket_hatch_high', 'panel'],
  'Low rocket cargo': ['rocket_cargo_low', 'cargo'], 'Middle rocket cargo': ['rocket_cargo_mid', 'cargo'], 'High rocket cargo': ['rocket_cargo_high', 'cargo'],
}
const color = (target) => (TARGETS[target][1] === 'panel' ? C.s1 : C.s2)

export function prepare({ scouting_6135_ontario }) {
  const robots = [...groupBy(scouting_6135_ontario.filter((r) => r.event === EVENT), 'team')].map(([team, g]) => {
    const values = Object.entries(TARGETS).map(([target, [column]]) => ({ target, value: mean(g.map((r) => r['ss_' + column] + r['tele_' + column])) }))
    return { team, matches: g.length, values, total: d3.sum(values, (v) => v.value), most: d3.greatest(values, (v) => v.value).target }
  })
  // robots with the same favourite stand together, so their lines run side by side
  const order = d3.sort(top(robots, SHOW, 'total'), (d) => Object.keys(TARGETS).indexOf(d.most), (d) => -d.total)
  return order.flatMap((d) => d.values.map((v) => ({ team: d.team, matches: d.matches, ...v, favourite: v.value === d3.max(d.values, (o) => o.value) })))
}

export function draw(el, rows) {
  const wide = el.clientWidth >= 500
  const f = frame(el, { height: 470, margin: { top: 30, left: 52, right: wide ? 142 : 132, bottom: 8 } })
  const teams = [...new Set(rows.map((d) => d.team))], targets = Object.keys(TARGETS)
  const left = d3.scalePoint(teams, [8, f.h - 8]), right = d3.scalePoint(targets, [8, f.h - 8]), width = d3.scaleLinear([0, d3.max(rows, (d) => d.value)], [0, 13])
  legend(f, [{ label: 'Favourite, hatch panels', color: C.s1, shape: 'line' }, { label: 'Favourite, cargo', color: C.s2, shape: 'line' },
      { label: 'Other places', color: C.muted, shape: 'line' }])

  const link = d3.linkHorizontal().source((d) => [9, left(d.team)]).target((d) => [f.w - 9, right(d.target)])
  const links = d3.sort(rows.filter((d) => d.value >= LEAST), (d) => d.favourite)
  const paint = (hot) => lines.attr('stroke', (d) => (hot ? hot(d) : d.favourite) ? color(d.target) : C.muted)
    .attr('stroke-opacity', (d) => (hot ? (hot(d) ? 0.9 : 0.12) : d.favourite ? 0.9 : 0.4))
  const lines = f.g.append('g').attr('fill', 'none').selectAll('path').data(links).join('path').attr('d', link).attr('stroke-width', (d) => width(d.value))
  paint()
  tip(lines, (d) => ({ title: `Team ${d.team}`, rows: [[d.target, `${fmt.one(d.value)} per match`, color(d.target)], ['Matches scouted', d.matches]] }))

  const end = (names, x, pos, side, key, content, text) => {
    const g = f.g.append('g').selectAll('g').data(names).join('g').attr('transform', (n) => `translate(${x},${pos(n)})`)
    g.append('rect').attr('x', side < 0 ? -50 : -9).attr('y', -13).attr('width', side < 0 ? 59 : f.margin.right + 7).attr('height', 26).attr('fill', 'transparent')
    g.append('circle').attr('r', 5).attr('fill', C.ink2)
    g.append('text').attr('class', side < 0 ? 'strong' : '').attr('x', side * 12).attr('y', 4).attr('text-anchor', side < 0 ? 'end' : 'start').text(text)
    tip(g, content).on('pointerenter.hot focus.hot', (e, n) => paint((d) => d[key] === n)).on('pointerleave.hot blur.hot', () => paint())
  }
  const listed = (d, name) => [name, fmt.one(d.value)]
  end(teams, 0, left, -1, 'team', (t) => ({ title: `Team ${t}, pieces per match`,
      rows: rows.filter((d) => d.team === t).map((d) => [...listed(d, d.target), color(d.target)]) }), String)
  end(targets, f.w, right, 1, 'target', (t) => ({ title: `${t}, pieces per match`,
      rows: rows.filter((d) => d.target === t).map((d) => listed(d, String(d.team))) }), String)
  f.g.append('text').attr('class', 'soft').attr('x', -f.margin.left + 2).attr('y', -16).text('Robot')
  f.g.append('text').attr('class', 'soft').attr('x', f.w).attr('y', -16).text('Place to score')
}

export function takeaway(rows) {
  const count = d3.rollups(rows.filter((d) => d.favourite), (g) => g.length, (d) => d.target).sort((a, b) => b[1] - a[1])
  const [[name, robots], second] = count, all = new Set(rows.map((d) => d.team)).size, unused = Object.keys(TARGETS).length - count.length
  return `${robots} of these ${all} robots score most in the same place: ${name.toLowerCase()}. ${second ? `For ${second[1]} it is ${second[0].toLowerCase()}. Two partners from the same group have to share. ` : ''}${unused} of the ${Object.keys(TARGETS).length} places are nobody’s favourite.`
}
