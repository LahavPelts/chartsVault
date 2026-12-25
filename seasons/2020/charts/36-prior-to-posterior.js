import { d3, frame, xAxis, legend, choose, slider, memory, crosshair, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { sum, mean, variance } from '../../../lib/stats.js'

export const meta = {
  id: '2020-36',
  title: 'How does each climb change our belief?',
  question: 'How sure can we be about a robot’s climb after a few tries, if we also know the other robots?',
  form: 'Prior, data, posterior',
  family: 'prediction',
  data: 'scouting_6328_chezy2021.csv',
  scope: 'Chezy Champs, an off-season event in 2021: 36 robots that tried to climb, 283 tries; the robots above the event average to choose from',
  shape: '[{ team, tries, before }] one row per robot; tries like [1, 1, 0] in match order, before = [a, b] of the starting curve',
  read: 'A curve is high where the real climb rate probably is. Grey is what we believe before the first try: this robot is like the others at the event (statisticians call it the prior). Orange is what its own tries say alone. Teal joins both (the posterior). Move the slider to add tries. The number is the average of the teal curve.',
  adapt: 'Works for every yes or no question: climbs, autonomous routines, broken robots. The starting curve is calculated from the other robots, so it fits any event.',
}

const START = 2135, FIRST_TRIES = 3   // the robot and the number of tries shown first
const ENOUGH = 5   // a robot needs this many tries to be on the list

/** The starting curve: a beta curve with the average and the true spread of the other robots. */
function startingCurve(robots) {
  const rate = sum(robots.map((d) => sum(d.tries))) / sum(robots.map((d) => d.tries.length)), often = robots.filter((d) => d.tries.length >= ENOUGH)
  const luck = mean(often.map((d) => (rate * (1 - rate)) / d.tries.length)), real = Math.max(0.001, variance(often.map((d) => mean(d.tries))) - luck)
  const size = Math.max(1, (rate * (1 - rate)) / real - 1)
  return [rate * size, (1 - rate) * size]
}

export function prepare({ scouting_6328_chezy2021 }) {
  const robots = [...groupBy(scouting_6328_chezy2021.filter((r) => r.climb_attempted), 'team')]
    .map(([team, g]) => ({ team, tries: sortBy(g, 'match_number').map((r) => r.climbed) }))
  const average = mean(robots.flatMap((d) => d.tries))
  return d3.sort(robots.filter((d) => d.tries.length >= ENOUGH && mean(d.tries) > average), (d) => d.team !== START, (d) => d.team)
    .map((d) => ({ ...d, before: startingCurve(robots.filter((r) => r !== d)) }))
}

const GRID = d3.range(0.0025, 1, 0.005)
/** Beta curve with hits a and misses b, drawn so that the area under it is 1. */
function beta(a, b) {
  const logs = GRID.map((p) => (a - 1) * Math.log(p) + (b - 1) * Math.log(1 - p))
  const top = d3.max(logs), heights = logs.map((l) => Math.exp(l - top)), area = d3.sum(heights) * 0.005
  return heights.map((h) => h / area)
}
const after = ([a, b], tries) => { const hits = sum(tries); return [a + hits, b + tries.length - hits] }
const centre = ([a, b]) => a / (a + b)

export function draw(el, rows) {
  const state = memory(el, { team: rows[0].team, n: FIRST_TRIES }), d = rows.find((r) => r.team === state.team)
  state.n = Math.min(state.n, d.tries.length)
  const f = frame(el, { height: 400, margin: { top: 62, left: 14, right: 14 } }), x = d3.scaleLinear([0, 1], [0, f.w])
  choose(f, { label: 'Robot', options: rows.map((r) => r.team).sort((a, b) => a - b), value: d.team }, (v) => { state.team = v; draw(el, rows) })
  slider(f, { label: 'Tries seen', max: d.tries.length, step: 1, value: state.n, format: fmt.int }, (n) => { state.n = n; update() })
  const kinds = [{ key: 'before', label: 'Before any try', color: C.muted }, { key: 'data', label: 'Its own tries', color: C.s2 },
    { key: 'after', label: 'Both together', color: C.s1 }]
  legend(f, kinds.map((k) => ({ ...k, shape: 'line' })))
  xAxis(f, x, { label: 'Real climb rate: share of tries that work', format: fmt.pct })

  // one scale for every slider position; the highest curve can come before the last try
  const highest = d3.max(d3.range(d.tries.length + 1), (n) => d3.max([d.before, [1, 1]], (start) => d3.max(beta(...after(start, d.tries.slice(0, n))))))
  const y = d3.scaleLinear([0, highest], [f.h, 0])
  const line = d3.line((v, i) => x(GRID[i]), (v) => y(v)), fill = d3.area((v, i) => x(GRID[i]), f.h, (v) => y(v))
  const shade = f.g.append('path').attr('fill', C.s1).attr('fill-opacity', 0.14)
  const curves = f.g.append('g').attr('fill', 'none').attr('stroke-width', 2.5)
    .selectAll('path').data(kinds).join('path').attr('stroke', (k) => k.color)
  const mark = f.g.append('line').attr('class', 'ref').attr('y2', f.h)
  const number = f.g.append('text').attr('class', 'strong').attr('text-anchor', 'middle')
    .attr('y', -8).style('font-size', '20px')
  const log = f.g.append('g').attr('transform', 'translate(0,-46)')
  let now = {}
  crosshair(f, { xs: GRID, x, dots: (p, i) => kinds.map((k) => ({ y: y(now[k.key][i]), color: k.color })) },
    (p) => ({ title: `Climb rate above ${fmt.pct(p)}`,
      rows: kinds.map((k) => [k.label, `${fmt.pct(d3.sum(now[k.key].filter((v, i) => GRID[i] > p)) * 0.005)} sure`, k.color]) }))

  function update() {
    const seen = d.tries.slice(0, state.n), belief = after(d.before, seen)
    now = { before: beta(...d.before), data: beta(...after([1, 1], seen)), after: beta(...belief) }
    curves.attr('d', (k) => line(now[k.key]))
    shade.attr('d', fill(now.after))
    mark.attr('x1', x(centre(belief))).attr('x2', x(centre(belief)))
    number.attr('x', Math.min(f.w - 24, x(centre(belief)))).text(fmt.pct(centre(belief)))
    const tick = log.selectAll('g').data(d.tries).join((enter) => {
      const g = enter.append('g')
      g.append('circle').attr('r', 7).attr('stroke-width', 1.5)
      g.append('path').attr('fill', 'none').attr('stroke-width', 2)
      return g
    })
      .attr('transform', (t, i) => `translate(${8 + i * 19},0)`)
    tick.select('circle').attr('fill', (t, i) => (i < state.n && t ? C.s2 : C.surface)).attr('stroke', (t, i) => (i < state.n ? C.s2 : C.axis))
    tick.select('path').attr('d', (t, i) => (i < state.n ? (t ? 'M-3,0L-1,3L4,-3' : 'M-3,-3L3,3M3,-3L-3,3') : null)).attr('stroke', (t) => (t ? C.surface : C.ink))
  }
  f.g.append('text').attr('class', 'soft').attr('x', 8 + d.tries.length * 19).attr('y', -42)
    .text(f.w < 400 ? 'its climb tries' : 'its climb tries in order: tick = worked, cross = failed')
  update()
}

export function takeaway(rows) {
  const d = rows[0], seen = d.tries.slice(0, FIRST_TRIES), own = mean(seen), belief = centre(after(d.before, seen))
  return `${d.team} climbed in ${sum(seen)} of its first ${FIRST_TRIES} tries. That alone says ${fmt.pct(own)}, and a typical robot here manages ${fmt.pct(centre(d.before))}, so a fair belief is ${fmt.pct(belief)}. After all ${d.tries.length} tries it is ${fmt.pct(centre(after(d.before, d.tries)))}.`
}
