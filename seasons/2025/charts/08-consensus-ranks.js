import { d3, frame, xAxis, yAxis, tip, cat, roomFor, C } from '../../../lib/vault.js'
import { groupBy, rank, sortBy } from '../../../lib/data.js'
import { median } from '../../../lib/stats.js'

export const meta = {
  id: '2025-08',
  title: 'Do all rating systems agree?',
  question: 'Which robots are strong whichever way you rate them, and which depend on the method?',
  form: 'Consensus rank dots',
  family: 'ranking',
  data: 'teams.csv',
  scope: 'Israel district championship 2025, 20 of 45 robots',
  shape: '[{ team, name, middle, spread, ranks: { "Official": 1, ... } }] one row per robot, best middle rank first',
  read: 'Each row is a robot with its place in four rankings, 1 is the best. A short line means the rankings agree. Marks for the same place sit next to each other. Official is the real qualification ranking. EPA is a rating that is updated after every match. OPR divides every alliance score between its three robots. CCWM does the same with the winning margin. Rows are sorted by the middle of the four places.',
  adapt: 'Add your own pick list to SYSTEMS as a function where higher is better. Four systems are the most that stay readable.',
}

const EVENT = '2025iscmp'
const ROBOTS = 20
const SYSTEMS = { 'Official': (t) => -t.rank, 'EPA': (t) => t.epa, 'OPR': (t) => t.opr, 'CCWM': (t) => t.ccwm }
const SHAPES = [d3.symbolDiamond, d3.symbolCircle, d3.symbolSquare, d3.symbolTriangle]

export function prepare({ teams }) {
  const names = Object.keys(SYSTEMS)
  let here = teams.filter((t) => t.event === EVENT)
  for (const n of names) here = rank(here, SYSTEMS[n], { name: `place ${n}` })
  const rows = here.map((t) => {
    const ranks = Object.fromEntries(names.map((n) => [n, t[`place ${n}`]])), places = Object.values(ranks)
    return { team: t.team, name: t.name, middle: median(places), spread: d3.max(places) - d3.min(places), ranks }
  })
  return sortBy(rows, (d) => d.middle + d3.sum(Object.values(d.ranks)) / 1000).slice(0, ROBOTS)   // the sum only breaks ties
}

// marks on the same place stand side by side, four of them in a square
const side = (i, n) => (n === 1 ? [0, 0] : n === 2 ? [i ? 1 : -1, 0] : n === 3 ? [i - 1, i === 1 ? -1 : 1] : [i % 2 ? 1 : -1, i < 2 ? -1 : 1])

export function draw(el, rows) {
  const names = Object.keys(rows[0].ranks), color = cat(names), wide = el.clientWidth > 500, area = wide ? 72 : 40, nudge = wide ? 5.5 : 3.8
  const f = frame(el, { height: 74 + rows.length * 28, margin: { top: 30, left: roomFor(rows.map((d) => d.team)), right: 18 } })
  const x = d3.scaleLinear([0.5, d3.max(rows, (d) => d3.max(Object.values(d.ranks))) + 0.5], [0, f.w]), y = d3.scaleBand(rows.map((d) => d.team), [0, f.h])
  const mark = (name) => d3.symbol(SHAPES[names.indexOf(name)], area)()
  xAxis(f, x, { label: 'Place in the ranking (1 is best)', values: [1, ...d3.range(5, x.domain()[1], 5)], grid: true })
  yAxis(f, y)

  const key = f.g.append('g').attr('transform', 'translate(8,-18)').selectAll('g').data(names).join('g').attr('transform', (n, i) => `translate(${i * (wide ? 90 : 70)},0)`)
  key.append('path').attr('d', mark).attr('fill', color)
  key.append('text').attr('x', 9).attr('y', 4).text((n) => n)

  const row = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(0,${y(d.team) + y.bandwidth() / 2})`)
  row.append('rect').attr('y', -12).attr('width', f.w).attr('height', 24).attr('fill', 'transparent')
  row.append('line').attr('x1', (d) => x(d3.min(Object.values(d.ranks)))).attr('x2', (d) => x(d3.max(Object.values(d.ranks)))).attr('stroke', C.axis).attr('stroke-width', 2)
  row.selectAll('path').data((d) => [...groupBy(names, (n) => d.ranks[n])].flatMap(([place, g]) => g.map((name, i) => ({ name, place, at: side(i, g.length) })))).join('path')
    .attr('transform', (m) => `translate(${x(m.place) + m.at[0] * nudge},${m.at[1] * nudge})`).attr('d', (m) => mark(m.name)).attr('fill', (m) => color(m.name))
    .attr('stroke', C.surface)
  tip(row, (d) => ({ title: `${d.team} ${d.name}`, rows: names.map((n) => [n, d.ranks[n], color(n)]).concat([['Middle place', d.middle]]) }))
}

export function takeaway(rows) {
  const same = rows.filter((d) => d.spread === 0).map((d) => d.team), wide = d3.greatest(rows, (d) => d.spread), [low, high] = d3.extent(Object.values(wide.ranks))
  const system = Object.keys(wide.ranks).find((n) => wide.ranks[n] === high)
  const agree = same.length ? `All four systems give ${same.join(' and ')} the same place` : 'No robot gets the same place from all four systems'
  return `${agree}. They disagree most about ${wide.team}: ${high} in ${system === 'Official' ? 'the official ranking' : system}, but as high as ${low} in another. A wide row is a good reason to watch that robot’s next match yourself.`
}
