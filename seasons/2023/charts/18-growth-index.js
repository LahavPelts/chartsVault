import { d3, frame, xAxis, yAxis, refLine, endLabels, crosshair, cat, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2023-18',
  title: 'Which part of the game improved fastest?',
  question: 'How much did auto, teleop and endgame points grow from week 1 to the Championship?',
  form: 'Indexed lines',
  family: 'time',
  data: 'season_matches.csv',
  scope: 'Official matches of 2023 in the whole world, 16,296 with known parts, playoffs included',
  shape: '[{ week, matches, auto, teleop, endgame }] average points per alliance, one row per week',
  read: 'All three lines start at 100 in week 1, so you compare growth and not size. 200 means twice as many points as in week 1. The endgame has the least room to grow: three level robots give 30 points and no alliance can get more. No events were played in week 7. Later weeks also have stronger teams, because only the best qualify, so this is not only practice.',
  adapt: 'Works for any set of numbers over time. List the parts in PARTS; the first row is always the 100.',
}

const PARTS = { Auto: 'auto', Teleop: 'teleop', Endgame: 'endgame' }
const CHAMPIONSHIP = 8

export function prepare({ season_matches }) {
  const known = season_matches.filter((r) => r.red_auto !== null && r.blue_auto !== null)
  const average = (g, part) => d3.mean(g.flatMap((r) => [r[`red_${part}`], r[`blue_${part}`]]))
  const parts = (g) => Object.fromEntries(Object.values(PARTS).map((p) => [p, average(g, p)]))
  return sortBy([...groupBy(known, 'week')].map(([week, g]) => ({ week, matches: g.length, ...parts(g) })), 'week')
}

const index = (rows, d, key) => (100 * d[key]) / rows[0][key]

export function draw(el, rows) {
  const names = Object.keys(PARTS), color = cat(names)
  const f = frame(el, { height: 400, margin: { top: 26, right: 96 } })
  const lines = names.map((name) => ({ name, color: color(name), points: rows.map((d) => ({ week: d.week, value: index(rows, d, PARTS[name]) })) }))
  const values = lines.flatMap((l) => l.points.map((p) => p.value))
  const x = d3.scaleLinear(d3.extent(rows, (d) => d.week), [0, f.w]), y = d3.scaleLinear([Math.min(80, d3.min(values)), d3.max(values) * 1.06], [f.h, 0])
  const line = d3.line((p) => x(p.week), (p) => y(p.value))

  xAxis(f, x, { label: 'Competition week', values: rows.map((d) => d.week), format: (w) => (w === CHAMPIONSHIP ? 'Championship' : w) })
  yAxis(f, y, { label: 'Points per alliance, week 1 = 100' })
  refLine(f, { y: 100, scale: y, label: 'week 1 level', dy: 14 })
  f.g.append('g').attr('fill', 'none').selectAll('path').data(lines).join('path').attr('d', (l) => line(l.points)).attr('stroke', (l) => l.color)
    .attr('stroke-width', 2.5).attr('stroke-linejoin', 'round')
  f.g.append('g').selectAll('circle').data(lines.flatMap((l) => l.points.map((p) => ({ ...p, color: l.color })))).join('circle')
    .attr('cx', (p) => x(p.week)).attr('cy', (p) => y(p.value)).attr('r', 4).attr('fill', (p) => p.color).attr('stroke', C.surface).attr('stroke-width', 1.5)
  endLabels(f, lines, { y: (l) => y(l.points.at(-1).value), color: (l) => l.color, text: (l) => `${l.name} ${fmt.int(l.points.at(-1).value)}` }).selectAll('text')
    .attr('class', 'strong')
  crosshair(f, { xs: rows.map((d) => d.week), x, dots: (w, i) => lines.map((l) => ({ y: y(l.points[i].value), color: l.color })) }, (w, i) => ({
    title: w === CHAMPIONSHIP ? 'Championship' : `Week ${w}`,
    rows: [...names.map((n, k) => [n, `${fmt.int(lines[k].points[i].value)} (${fmt.one(rows[i][PARTS[n]])} points)`, color(n)]), ['Matches', fmt.int(rows[i].matches)]],
  }))
}

export function takeaway(rows) {
  const first = rows[0], last = rows.at(-1), growth = Object.entries(PARTS).map(([name, key]) => ({ name, key, value: index(rows, last, key) }))
    .sort((a, b) => b.value - a.value)
  const best = growth[0], least = growth.at(-1)
  return `${best.name} grew most: from ${fmt.one(first[best.key])} to ${fmt.one(last[best.key])} points, ${fmt.one(best.value / 100)} times week 1. ${least.name} grew only ${fmt.int(least.value - 100)}%, from ${fmt.one(first[least.key])} to ${fmt.one(last[least.key])} points.`
}
