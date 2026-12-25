import { d3, frame, yAxis, crosshair, cat, inkOn, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'

export const meta = {
  id: '2025-21',
  title: 'Scores doubled. Did the mix change?',
  question: 'Do later weeks get a different share of their points from auto, teleop, endgame and fouls?',
  form: '100% stacked area',
  family: 'time',
  data: 'season_matches.csv',
  scope: 'All 17,800 matches of 2025 with two scores above zero, by competition week',
  shape: '[{ week, points, parts: { Teleop: 54.6, ... } }] one row per week, points per alliance per match',
  read: 'Each colour is one part of the match and its height is the share of all points that week, so the bands always add up to 100%. The numbers under the weeks show how many points an alliance scored on average. Week 7 had no events, week 8 is the championship. Teleop does not include the endgame. Official scores.',
  adapt: 'Works for any parts that add up to a whole. Put the biggest, steadiest part at the bottom, because only that one has a flat base line.',
}

const PARTS = ['Teleop', 'Auto', 'Endgame', 'Fouls']

export function prepare({ season_matches }) {
  const games = season_matches.filter((m) => m.red > 0 && m.blue > 0)
  return [...groupBy(games, 'week')].sort((a, b) => a[0] - b[0]).map(([week, g]) => {
    const per = (part) => d3.sum(g, (m) => m['red_' + part] + m['blue_' + part]) / (2 * g.length), points = d3.sum(g, (m) => m.red + m.blue) / (2 * g.length)
    const parts = { Teleop: per('teleop'), Auto: per('auto'), Endgame: per('endgame') }
    return { week, points, parts: { ...parts, Fouls: points - d3.sum(Object.values(parts)) } }   // what is left came from the opponent's fouls
  })
}

const share = (d, part) => d.parts[part] / d.points

export function draw(el, rows) {
  const f = frame(el, { height: 420, margin: { top: 30, left: 42, right: 26, bottom: 46 } }), color = cat(PARTS)
  const x = d3.scaleLinear(d3.extent(rows, (d) => d.week), [0, f.w]), y = d3.scaleLinear([0, 1], [f.h, 0])
  yAxis(f, y, { format: fmt.pct, ticks: 4, grid: false })
  const layers = d3.stack().keys(PARTS).value((d, part) => share(d, part))(rows), area = d3.area((p) => x(p.data.week), (p) => y(p[0]), (p) => y(p[1]))
  f.g.append('g').selectAll('path').data(layers).join('path').attr('d', area).attr('fill', (l) => color(l.key)).attr('stroke', C.surface).attr('stroke-width', 1.5)

  const ticks = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${x(d.week)},${f.h})`)
  ticks.append('text').attr('y', 18).attr('text-anchor', 'middle').attr('class', 'strong').text((d) => (f.w < 500 ? `W${d.week}` : `Week ${d.week}`))
  ticks.append('text').attr('y', 34).attr('text-anchor', 'middle').attr('class', 'soft').text((d) => (f.w < 500 ? fmt.int(d.points) : `${fmt.int(d.points)} points`))

  // names in the middle of the bands, shares at both ends
  const big = layers.filter((l) => l.key !== 'Fouls'), mid = (p) => y((p[0] + p[1]) / 2) + 4
  f.g.append('g').selectAll('text').data(big).join('text').attr('class', 'strong').attr('x', f.w / 2).attr('y', (l) => mid(l[3])).attr('text-anchor', 'middle')
    .style('font-size', '13px').style('fill', (l) => inkOn(color(l.key))).text((l) => l.key)
  for (const [i, dx, anchor] of [[0, 8, 'start'], [rows.length - 1, -8, 'end']]) {
    f.g.append('g').selectAll('text').data(big).join('text').attr('x', x(rows[i].week) + dx).attr('y', (l) => mid(l[i])).attr('text-anchor', anchor)
      .style('font-size', '12px').style('fill', (l) => inkOn(color(l.key))).text((l) => fmt.pct(share(rows[i], l.key)))
    f.g.append('text').attr('x', x(rows[i].week)).attr('y', -9).attr('text-anchor', anchor).text(`${i ? '' : 'Fouls '}${fmt.pct(share(rows[i], 'Fouls'))}`)
  }
  f.g.append('text').attr('class', 'soft').attr('x', f.w / 2).attr('y', -9).attr('text-anchor', 'middle')
    .text(f.w < 500 ? '' : 'thin band on top: points from the opponent’s fouls')
  crosshair(f, { xs: rows.map((d) => d.week), x }, (_, i) => ({ title: `Week ${rows[i].week}: ${fmt.one(rows[i].points)} points per alliance`, rows: [...PARTS].reverse().map((p) => [p, `${fmt.pct(share(rows[i], p))}, ${fmt.one(rows[i].parts[p])} points`, color(p)]) }))
}

export function takeaway(rows) {
  const first = rows[0], last = rows.at(-1), moves = PARTS.map((p) => ({ part: p.toLowerCase(), by: share(last, p) - share(first, p) })),
    most = d3.greatest(moves, (d) => Math.abs(d.by))
  return `Scores went from ${fmt.int(first.points)} to ${fmt.int(last.points)} points, but the mix hardly moved: teleop gave ${fmt.pct(share(first, 'Teleop'))} at the start and ${fmt.pct(share(last, 'Teleop'))} at the end. The biggest change is ${most.part}: ${fmt.pct1(share(first, most.part[0].toUpperCase() + most.part.slice(1)))} became ${fmt.pct1(share(last, most.part[0].toUpperCase() + most.part.slice(1)))}.`
}
