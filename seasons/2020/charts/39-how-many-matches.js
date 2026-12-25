import { d3, frame, xAxis, yAxis, legend, crosshair, C, fmt } from '../../../lib/vault.js'
import { groupBy, top } from '../../../lib/data.js'
import { mean, random } from '../../../lib/stats.js'

export const meta = {
  id: '2020-39',
  title: 'How many matches must we scout?',
  question: 'How much better do we know a robot after each extra match that we watch?',
  form: 'Accuracy-by-sample-size curve',
  family: 'quality',
  data: 'scouting_6328_chezy2021.csv',
  scope: 'Chezy Champs, an off-season event in 2021: the robots with 10 scouted qualification matches, 1,000 random draws for each robot',
  shape: '[{ matches, all, best, robots }] one row per number of matches watched; all and best are typical misses in points',
  read: 'For each robot we took some random matches as “watched”, used their average as a guess, and compared it with the average of three other matches. The line shows how far off the guess was on average. With zero matches the guess is simply the event average. The line never reaches zero, because every robot has good and bad matches that nobody can predict.',
  adapt: 'Any number per match works: change VALUE. Keep TEST matches aside that the guess never sees, or the result looks too good.',
}

const VALUE = 'robot_points', MATCHES = 10, TEST = 3, BEST = 8, DRAWS = 1000
const WORTH = 1   // a new match is worth watching if it makes the guess better by this many points

export function prepare({ scouting_6328_chezy2021 }) {
  const robots = [...groupBy(scouting_6328_chezy2021, 'team').values()].filter((g) => g.length >= MATCHES)
    .map((g) => ({ points: g.map((r) => r[VALUE]), average: mean(g.map((r) => r[VALUE])) }))
  const event = mean(robots.map((d) => d.average)), rng = random(2021), most = MATCHES - TEST, best = new Set(top(robots, BEST, 'average'))
  const shuffle = d3.shuffler(rng)
  for (const d of robots) {
    d.miss = d3.range(most + 1).map(() => 0)
    for (let i = 0; i < DRAWS; i++) {
      const order = shuffle([...d.points]), real = d3.mean(order.slice(most))
      d.miss.forEach((m, n) => { d.miss[n] += Math.abs((n ? d3.mean(order.slice(0, n)) : event) - real) / DRAWS })
    }
  }
  return d3.range(most + 1).map((matches) => ({ matches, all: mean(robots.map((d) => d.miss[matches])),
    best: mean(robots.filter((d) => best.has(d)).map((d) => d.miss[matches])), robots: robots.length }))
}

/** The last match that still made the guess clearly better. */
const enough = (rows) => (rows.findIndex((d, i) => i && rows[i - 1].all - d.all < WORTH) + rows.length) % rows.length - 1

export function draw(el, rows) {
  const f = frame(el, { height: 400, margin: { top: 28, right: 24 } }), last = rows.at(-1).matches, stop = rows[enough(rows)]
  const x = d3.scaleLinear([0, last], [0, f.w]), y = d3.scaleLinear([0, d3.max(rows, (d) => Math.max(d.all, d.best))], [f.h, 0]).nice()
  const lines = [{ key: 'best', label: `The ${BEST} best scorers`, color: C.s2 }, { key: 'all', label: `All ${rows[0].robots} robots`, color: C.s1 }]
  legend(f, lines.map((l) => ({ ...l, shape: 'line' })))
  f.g.append('rect').attr('x', x(stop.matches)).attr('width', f.w - x(stop.matches)).attr('height', f.h).attr('fill', C.faint)
  f.g.append('text').attr('class', 'soft').attr('x', f.w - 8).attr('y', 18).attr('text-anchor', 'end').text(f.w < 420 ? `each helps by less than ${WORTH} point` : `each match here helps by less than ${WORTH} point`)
  xAxis(f, x, { label: 'Matches watched before we guess', values: rows.map((d) => d.matches), format: d3.format('d') })
  yAxis(f, y, { label: 'Typical miss of the guess, points per match' })

  for (const l of lines) {
    f.g.append('path').attr('d', d3.line((d) => x(d.matches), (d) => y(d[l.key]))(rows)).attr('fill', 'none').attr('stroke', l.color).attr('stroke-width', 2.5)
    f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.matches)).attr('cy', (d) => y(d[l.key])).attr('r', 4.5).attr('fill', l.color)
      .attr('stroke', C.surface).attr('stroke-width', 2)
    const up = l.key === 'best'
    f.g.append('g').selectAll('text').data(rows.filter((d) => [0, f.w < 420 ? 0 : 1, stop.matches, last].includes(d.matches))).join('text')
      .attr('class', 'strong halo').attr('text-anchor', (d) => (d.matches === last ? 'end' : d.matches && !up ? 'middle' : 'start'))
      .attr('x', (d) => x(d.matches) + (d.matches === last || (d.matches && !up) ? 0 : !d.matches && up ? 9 : 3))
      .attr('y', (d) => y(d[l.key]) + (d.matches ? (up ? -11 : 20) : up ? 4 : -9)).style('font-size', '13px')
      .text((d) => fmt.one(d[l.key]))
  }
  crosshair(f, { xs: rows.map((d) => d.matches), x, dots: (m, i) => lines.map((l) => ({ y: y(rows[i][l.key]), color: l.color })) },
    (m, i) => ({ title: m ? `${m} match${m === 1 ? '' : 'es'} watched` : 'Nothing watched: guess the event average',
      rows: lines.map((l) => [l.label, `${fmt.one(rows[i][l.key])} points off`, l.color]) }))
}

export function takeaway(rows) {
  const n = enough(rows), stop = rows[n], end = rows.at(-1)
  return `After ${n} match${n === 1 ? '' : 'es'} the guess misses by ${fmt.one(stop.all)} points instead of ${fmt.one(rows[0].all)} with no scouting at all. ${end.matches - n} more matches only bring it down to ${fmt.one(end.all)}, so ${n} good reports on every robot beat ${end.matches} on a few.`
}
