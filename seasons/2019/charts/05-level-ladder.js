import { d3, frame, legend, tip, C, inkOn, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2019-05',
  title: 'Who can score at the top of the rocket?',
  question: 'Which robots reach the middle and high rocket levels, and which stay low?',
  form: 'Level ladder',
  family: 'comparison',
  data: 'scouting_6135_ontario.csv',
  scope: 'Ontario championship 2019, Science division, the 8 of 40 robots that used the high level most',
  shape: '[{ team, matches, low, middle, high }] pieces per match at each rocket level, most at the high level first',
  read: 'Each column is a robot and each rung is a level of the rocket. A bigger circle means more hatch panels and cargo placed there per match. A small grey dot means none. A complete rocket, worth a ranking point, needs pieces on all three levels. Counted by scouts in 9 to 11 matches per robot. The cargo ship is not shown.',
  adapt: 'Works for any target with levels: name the levels and their columns in LEVELS, lowest first.',
}

const EVENT = '2019oncmp1', SHOW = 8
const LEVELS = { low: 'low', middle: 'mid', high: 'high' }   // name on the chart: ending of the column names
const at = (r, ending) => d3.sum(Object.keys(r).filter((k) => /^(ss|tele)_rocket/.test(k) && k.endsWith(ending)), (k) => r[k])

export function prepare({ scouting_6135_ontario }) {
  const rows = [...groupBy(scouting_6135_ontario.filter((r) => r.event === EVENT), 'team')].map(([team, g]) => (
    { team, matches: g.length, ...Object.fromEntries(Object.entries(LEVELS).map(([name, ending]) => [name, mean(g.map((r) => at(r, ending)))])) }))
  return sortBy(sortBy(rows, 'middle', 'desc'), 'high', 'desc').slice(0, SHOW)
}

export function draw(el, rows) {
  const names = Object.keys(LEVELS)
  const f = frame(el, { height: 390, margin: { top: 12, left: 58, right: 10, bottom: 34 } })
  const x = d3.scalePoint(rows.map((d) => d.team), [0, f.w]).padding(0.5), y = d3.scalePoint(names, [f.h, 0]).padding(0.5)
  const r = d3.scaleSqrt([0, d3.max(rows, (d) => d3.max(names, (n) => d[n]))], [0, Math.min(x.step(), y.step()) / 2 - 3])
  legend(f, [{ label: 'High level', color: C.s2, shape: 'dot' }, { label: 'Low and middle level', color: C.s1, shape: 'dot' }])

  // two rails per robot and one rung per level
  const half = x.step() * 0.36, ladder = f.g.append('g').attr('stroke', C.grid).attr('stroke-width', 1.5)
  ladder.selectAll('path').data(rows).join('path').attr('fill', 'none')
    .attr('d', (d) => [-half, half].map((s) => `M${x(d.team) + s},0V${f.h}`).join('') + names.map((n) => `M${x(d.team) - half},${y(n)}h${2 * half}`).join(''))
  f.g.append('g').selectAll('text').data(names).join('text').attr('class', 'strong').attr('x', -14).attr('y', (n) => y(n) + 4).attr('text-anchor', 'end')
    .text((n) => n[0].toUpperCase() + n.slice(1))
  f.g.append('g').selectAll('text').data(rows).join('text').attr('x', (d) => x(d.team)).attr('y', f.h + 20).attr('text-anchor', 'middle').text((d) => d.team)

  const cells = rows.flatMap((d) => names.map((level) => ({ ...d, level, value: d[level], color: level === names.at(-1) ? C.s2 : C.s1 })))
  const marks = f.g.append('g').selectAll('circle').data(cells).join('circle').attr('cx', (c) => x(c.team)).attr('cy', (c) => y(c.level))
    .attr('r', (c) => (c.value ? Math.max(4, r(c.value)) : 3)).attr('fill', (c) => (c.value ? c.color : C.muted)).attr('stroke', C.surface).attr('stroke-width', 2)
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(cells.filter((c) => r(c.value) > 12)).join('text')
    .attr('x', (c) => x(c.team)).attr('y', (c) => y(c.level) + 4).attr('text-anchor', 'middle').style('fill', (c) => inkOn(c.color)).text((c) => fmt.one(c.value))
  tip(marks, (c) => ({ title: `Team ${c.team}, ${c.level} level`,
    rows: [['Pieces per match', fmt.one(c.value), c.color], ['All three levels', fmt.one(d3.sum(names, (n) => c[n]))], ['Matches scouted', c.matches]] }))
}

export function takeaway(rows) {
  const [first, second] = rows, total = d3.sum(rows, (d) => d.low + d.middle + d.high)
  return `${first.team} and ${second.team} place ${fmt.one(first.high)} and ${fmt.one(second.high)} pieces a match on the high level. Even among these ${rows.length} high scorers, only ${fmt.pct(d3.sum(rows, (d) => d.high) / total)} of rocket pieces go to the top; ${fmt.pct(d3.sum(rows, (d) => d.low) / total)} stay low.`
}
