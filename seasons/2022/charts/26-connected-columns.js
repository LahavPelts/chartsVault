import { d3, frame, legend, tip, cat, inkOn, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2022-26',
  title: 'Did the mix of points change as robots got better?',
  question: 'When scores went up during the season, did every part of the match grow equally?',
  form: 'Stacked columns with connectors',
  family: 'composition',
  data: 'season_matches.csv',
  scope: 'The whole world in 2022, every qualification match of weeks 1 to 8, penalty points left out',
  shape: '[{ week, total, points: { Auto: 10.7, ... } }] one row per week, average points of an alliance',
  read: 'Each column is one week and always adds up to 100% of the points robots scored. The pale bands connect the same part of the match in neighbouring weeks: a band that gets wider is a part that became more important. '
    + 'The number on top is the average points behind the 100%. Week 8 is the championship. Official results.',
  adapt: 'Works for any parts of a whole over time. List next season’s parts in PARTS, from the bottom up.',
}

const PARTS = { 'Cargo in teleop': 'teleop', Auto: 'auto', Hangar: 'endgame' }
const CHAMPIONSHIP = 8

export function prepare({ season_matches }) {
  const alliances = season_matches.filter((m) => m.level === 'qm').flatMap((m) => ['red', 'blue'].map((a) => ({ week: m.week, score: m[a], auto: m[a + '_auto'], teleop: m[a + '_teleop'], endgame: m[a + '_endgame'] })))
  const played = alliances.filter((a) => a.score > 0 && a.teleop !== null)   // a score of 0 is a no-show or a disqualification
  return [...groupBy(played, 'week')].sort((a, b) => a[0] - b[0]).map(([week, g]) => {
    const points = Object.fromEntries(Object.entries(PARTS).map(([name, column]) => [name, mean(g.map((a) => a[column]))]))
    return { week, total: d3.sum(Object.values(points)), points }
  })
}

export function draw(el, rows) {
  const names = Object.keys(PARTS), color = cat(names), f = frame(el, { height: 420, margin: { top: 40, left: 4, right: 4, bottom: 36 } }), narrow = f.w < 500
  const x = d3.scaleBand(rows.map((d) => d.week), [0, f.w]).paddingInner(narrow ? 0.28 : 0.42), y = d3.scaleLinear([0, 1], [f.h, 0]), wide = x.bandwidth(), label = narrow ? '10px' : '13px'
  const blocks = rows.flatMap((d) => {
    let from = 0
    return names.map((name) => { const share = d.points[name] / d.total, b = { ...d, name, share, from, to: from + share }; from = b.to; return b })
  })
  const bands = names.flatMap((name) => d3.pairs(blocks.filter((b) => b.name === name)))

  legend(f, names.map((n) => ({ label: n, color: color(n) })))
  f.g.append('g').selectAll('path').data(bands).join('path').attr('fill', ([a]) => color(a.name)).attr('fill-opacity', 0.28).attr('stroke', C.surface)
    .attr('d', ([a, b]) => `M${x(a.week) + wide},${y(a.to)}L${x(b.week)},${y(b.to)}V${y(b.from)}L${x(a.week) + wide},${y(a.from)}Z`)
  const marks = f.g.append('g').selectAll('rect').data(blocks).join('rect').attr('x', (b) => x(b.week)).attr('y', (b) => y(b.to) + 1).attr('width', wide).attr('height', (b) => y(b.from) - y(b.to) - 2).attr('fill', (b) => color(b.name))
  const write = (data, cls, size, at, text) => f.g.append('g').attr('text-anchor', 'middle').style('pointer-events', 'none').selectAll('text').data(data).join('text').attr('class', cls)
    .style('font-size', size).attr('x', (d) => x(d.week) + wide / 2).attr('y', at).text(text)
  write(blocks, 'strong', label, (b) => y((b.from + b.to) / 2) + 4, (b) => fmt.pct(b.share)).style('fill', (b) => inkOn(color(b.name)))
  write(rows, 'strong', label, -8, (d) => fmt.int(d.total))
  write(rows, '', '11px', f.h + 17, (d) => (d.week === CHAMPIONSHIP ? 'Champs' : narrow ? d.week : `Week ${d.week}`))
  f.g.append('text').attr('class', 'soft').attr('y', -27).text('Average points of an alliance')
  if (narrow) f.g.append('text').attr('class', 'soft').attr('y', f.h + 31).text('Competition week')
  tip(marks, (b) => ({ title: b.week === CHAMPIONSHIP ? 'Championship' : `Week ${b.week}`, rows: names.map((n) => [n, `${fmt.one(b.points[n])} (${fmt.pct(b.points[n] / b.total)})`, color(n)]) }))
}

export function takeaway(rows) {
  const a = rows[0], b = rows.at(-1), share = (d, n) => d.points[n] / d.total, names = Object.keys(a.points)
  const most = d3.greatest(names, (n) => share(b, n) - share(a, n)), times = names.map((n) => b.points[n] / a.points[n]), slowest = names[d3.leastIndex(times)]
  return `${d3.min(times) > 1 ? 'Every part grew, but not equally' : 'Not every part grew'}. ${most} went from ${fmt.pct(share(a, most))} to ${fmt.pct(share(b, most))} of the points. It became ${fmt.one(b.points[most] / a.points[most])} times as big between week ${a.week} and week ${b.week}, while ${slowest.toLowerCase()} points became ${fmt.one(d3.min(times))} times as big.`
}
