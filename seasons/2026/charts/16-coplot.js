import { d3, frame, xAxis, yAxis, nearest, C, fmt } from '../../../lib/vault.js'
import { summarise } from '../../../lib/data.js'
import { mean, loess } from '../../../lib/stats.js'

export const meta = {
  id: '2026-16',
  title: 'Shoot more often, or aim better?',
  question: 'Does one more burst of shots bring fuel for every robot, or only for the accurate ones?',
  form: 'Conditioned scatter',
  family: 'relationship',
  data: 'scouting_4089.csv',
  scope: 'Pacific Northwest championship 2026, 87 qualification matches, robots with up to 40 bursts in a match',
  shape: '[{ team, match, group, volleys, fuel }] one row per robot and match',
  read: 'The robots are split into four panels by how accurate the scouts judged them, from low on the left to high on the right. The small strip on top shows which part of the accuracy scale a panel covers. Every dot is one robot in one match. Right means more volleys (bursts of shots), up means more fuel. All panels use the same scales, so you can compare the lines directly. The line is a moving average of the dots (loess): where it climbs, more bursts go with more fuel, and a higher line means more fuel from the same number of bursts. The orange dot marks 15 volleys in every panel. A panel with few dots, like the first one, is only a rough hint. Robots differ in how many balls one burst has, so a robot with 35 short bursts is not better than one with 15 long ones. Counts by scouts, averaged over 1 to 6 reports. Matches without an accuracy grade are left out.',
  adapt: 'Swap in any two numbers, and split by a third one in GROUPS. Three to six panels work best.',
}

// accuracy_level goes from 1 to 5, which the scouting app reads as 55, 65, 75, 85 and 95%; 0 means nobody chose one
const GROUPS = [[1, 2.5, 'Up to 70%'], [2.5, 3.5, '70 to 80%'], [3.5, 4.25, '80 to 88%'], [4.25, 5, '88 to 95%']], MOST = 40, SOME = 15, MANY = 30, ENOUGH = 40   // most volleys drawn, two numbers of volleys to compare, dots a panel needs for the takeaway

export function prepare({ scouting_4089 }) {
  const rated = scouting_4089.filter((r) => r.accuracy_level > 0)
  return summarise(rated, ['match', 'team'], { volleys: (g) => mean(g.map((r) => r.scoring_volleys)), fuel: (g) => mean(g.map((r) => r.tele_fuel)), level: (g) => mean(g.map((r) => r.accuracy_level)) })
    .filter((r) => r.volleys > 0 && r.volleys <= MOST)
    .map(({ level, ...r }) => ({ ...r, group: GROUPS.findLast(([low]) => level >= low)[2] }))
}

const smooth = (rows) => GROUPS.map(([low, high, name]) => {
  const g = rows.filter((d) => d.group === name), level = (at) => loess(g.map((d) => d.volleys), g.map((d) => d.fuel), { span: 0.6, at })
  return { low, high, name, g, level }
})

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 560, columns = wide ? 4 : 2, gap = wide ? 14 : 16, lines = GROUPS.length / columns, high = wide ? 330 : 190, step = high + 62
  const f = frame(el, { height: step * lines + 44, margin: { top: 62, right: 12, left: 44 } }), width = (f.w - gap * (columns - 1)) / columns
  const x = d3.scaleLinear([0, MOST], [0, width]), y = d3.scaleLinear([0, d3.max(rows, (d) => d.fuel) * 1.22], [high, 0]), strip = d3.scaleLinear([1, 5], [0, width])

  smooth(rows).forEach(({ low, high: up, name, g, level }, i) => {
    const p = { ...f, w: width, h: high, g: f.g.append('g').attr('transform', `translate(${(i % columns) * (width + gap)},${Math.floor(i / columns) * step})`) }
    p.g.append('rect').attr('y', -20).attr('width', width).attr('height', 7).attr('rx', 2).attr('fill', C.faint)
    p.g.append('rect').attr('x', strip(low)).attr('y', -20).attr('width', strip(up) - strip(low)).attr('height', 7).attr('rx', 2).attr('fill', C.s2)
    p.g.append('text').attr('class', 'strong').attr('y', -27).style('font-size', '12px').text(name)
    xAxis(p, x, { values: [0, 20, 40], grid: true })
    const axis = yAxis(p, y, { ticks: 5, format: i % columns ? () => '' : undefined })
    if (!(i % columns)) axis.append('text').attr('class', 'axis-label').attr('x', -f.margin.left + 2).attr('y', -48).attr('text-anchor', 'start')
      .text(i ? '' : 'Teleop fuel, by accuracy the scouts gave')
    p.g.append('g').selectAll('circle').data(g).join('circle').attr('cx', (d) => x(d.volleys)).attr('cy', (d) => y(d.fuel)).attr('r', wide ? 4 : 3.5).attr('fill', C.s1)
      .attr('fill-opacity', 0.5)
    const at = d3.range(1, d3.max(g, (d) => d.volleys)), curve = level(at), [typical] = level([SOME])
    p.g.append('path').attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 2.5).attr('d', d3.line((v, k) => x(at[k]), (v) => y(Math.max(0, v)))(curve))
    p.g.append('circle').attr('cx', x(SOME)).attr('cy', y(typical)).attr('r', 5.5).attr('fill', C.s2).attr('stroke', C.surface).attr('stroke-width', 2)
    p.g.append('text').attr('class', 'strong halo').attr('x', 5).attr('y', 13).text(`${fmt.int(typical)} fuel at ${SOME} volleys`)
    p.g.append('text').attr('class', 'soft halo').attr('x', 5).attr('y', 28).text(`${g.length} dots`)
    nearest(p, g, { x: (d) => x(d.volleys), y: (d) => y(d.fuel), r: 4 }, (d) => ({ title: `${d.team} in ${d.match}`,
      rows: [['Volleys', fmt.auto(d.volleys)], ['Teleop fuel', fmt.int(d.fuel)]] }))
  })
  f.g.append('text').attr('class', 'soft').attr('x', f.w).attr('y', f.h + 34).attr('text-anchor', 'end').text('Volleys (bursts of shots) in teleop')
}

export function takeaway(rows) {
  const all = smooth(rows).map((d) => { const [some, many] = d.level([SOME, MANY]); return { name: d.name, n: d.g.length, some, many } }).filter((d) => d.n >= ENOUGH), low = all[0], top = all.at(-1)
  const flat = all.filter((d) => d.many < d.some * 1.1)
  return `With the same ${SOME} volleys, robots judged ${top.name} accurate score about ${fmt.int(top.some)} fuel, and robots judged ${low.name} accurate about ${fmt.int(low.some)}. ` +
    (flat.length ? `In ${flat.length} of the ${all.length} groups with enough dots, robots with ${MANY} volleys score hardly more than robots with ${SOME}.` : `More volleys go with more fuel in every group, even from ${SOME} to ${MANY}.`)
}
