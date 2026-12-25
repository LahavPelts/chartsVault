import { d3, frame, xAxis, yAxis, nearest, C, fmt } from '../../../lib/vault.js'
import { rank } from '../../../lib/data.js'

export const meta = {
  id: '2022-12',
  title: 'How fast does strength fall down the ranking?',
  question: 'How much weaker is the 10th, 100th or 1000th best team in the world than the best one?',
  form: 'Rank-size plot',
  family: 'distribution',
  data: 'season_teams.csv',
  scope: 'The whole world in 2022, all 3,053 teams at the end of the season',
  shape: '[{ rank, team, name, value }] one row per team, best first; team and name are empty in the lower half',
  read: 'Teams stand in order of their rating, best on the left. The rating is EPA, the points a robot adds to its alliance in one match. '
    + 'The scale at the bottom is special: each big step multiplies the place by ten, so the first ten teams get as much room as places 100 to 1,000.',
  adapt: 'Works for any long ranking with a few big values: ratings, awards, points scored. Change value in prepare() and the places in MARKS.',
}

const MARKS = [1, 10, 100, 1000]
const NAMED = 3

export function prepare({ season_teams }) {
  const order = rank(season_teams, 'epa')
  return order.map((t, i) => ({ rank: i + 1, ...(i < order.length / 2 ? { team: t.team, name: t.name } : { team: null, name: null }), value: t.epa }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 420, margin: { top: 30, left: 40, right: 24 } })
  const x = d3.scaleLog([1, rows.length], [14, f.w]), y = d3.scaleLinear([Math.min(0, d3.min(rows, (d) => d.value)), d3.max(rows, (d) => d.value) + 5], [f.h, 0]).nice()
  const px = (d) => x(d.rank), py = (d) => y(d.value), marks = MARKS.map((n) => rows[n - 1])

  xAxis(f, x, { label: 'Place in the world, each step is ten times more teams', values: MARKS, format: fmt.int })
  yAxis(f, y, { label: 'Points a robot adds per match (EPA)' })
  f.g.append('g').selectAll('line').data(marks).join('line').attr('x1', px).attr('x2', px).attr('y1', py).attr('y2', f.h).attr('stroke', C.axis)
  f.g.append('path').attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 2).attr('d', d3.line(px, py)(rows))
  f.g.append('g').selectAll('circle').data(rows.slice(0, 20)).join('circle').attr('cx', px).attr('cy', py).attr('r', 4).attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 1)
  f.g.append('g').selectAll('circle').data(marks).join('circle').attr('cx', px).attr('cy', py).attr('r', 7).attr('fill', C.s2).attr('stroke', C.surface).attr('stroke-width', 2)

  f.g.append('g').selectAll('text').data(marks).join('text').attr('class', 'strong halo').attr('x', (d) => px(d) + 9).attr('y', (d) => py(d) - 9).style('font-size', '15px').text((d) => fmt.one(d.value))
  f.g.append('g').selectAll('text').data(rows.slice(0, NAMED)).join('text').attr('class', 'halo').attr('text-anchor', 'middle')
    .attr('x', px).attr('y', (d) => py(d) + (d.rank % 3 ? 19 : -10)).text((d) => d.team)
  nearest(f, rows, { x: px, y: py, r: 5 }, (d) => ({ title: d.team ? `${d.team} ${d.name}` : 'One team', rows: [['Place', fmt.int(d.rank)], ['EPA', fmt.one(d.value)]] }))
}

export function takeaway(rows) {
  const [best, ten, hundred, thousand] = MARKS.map((n) => rows[n - 1])
  return `${best.team} leads with ${fmt.one(best.value)} points a match. Only nine places later it is ${fmt.one(ten.value)}. Place 100 still adds ${fmt.pct(hundred.value / best.value)} of the best robot’s points, but place 1,000 only ${fmt.pct(thousand.value / best.value)}.`
}
