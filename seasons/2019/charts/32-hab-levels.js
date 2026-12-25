import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2019-32',
  title: 'Where do robots end the match?',
  question: 'How many robots finish on each level of the HAB platform, and what is that worth?',
  form: 'HAB platform diagram',
  family: 'field',
  data: 'scouting_6135_ontario.csv',
  scope: 'Ontario championship 2019, Science division, 419 robot reports from 80 qualification matches',
  shape: '[{ level, name, points, robots, share, earned }] one row per level, floor first',
  read: 'The HAB is the platform where robots start and where they climb back at the end. This is a side view: every little robot stands for 5 real ones that finished on that step. The points are what one robot earns there; the line below is that level’s part of all climb points. The steps are not drawn to scale. Counted by scouts, who missed about one robot in eight.',
  adapt: 'Works for any climb with a few levels. Set the names, points and step heights in LEVELS.',
}

const EVENT = '2019oncmp1', EACH = 5
const LEVELS = [   // step: height of the step in the drawing
  { level: 0, name: 'Not on the HAB', points: 0, step: 0 },
  { level: 1, name: 'Level 1', points: 3, step: 16 },
  { level: 2, name: 'Level 2', points: 6, step: 44 },
  { level: 3, name: 'Level 3', points: 12, step: 96 },
]

export function prepare({ scouting_6135_ontario }) {
  const seen = scouting_6135_ontario.filter((r) => r.event === EVENT && r.climb_level !== null)
  return LEVELS.map(({ level, name, points }) => {
    const robots = seen.filter((r) => r.climb_level === level).length
    return { level, name, points, robots, share: robots / seen.length, earned: robots * points }
  })
}

export function draw(el, rows) {
  const wide = el.clientWidth >= 500, perRow = wide ? 6 : 4, cell = Math.min(27, ((el.clientWidth - 8) / rows.length - 10) / perRow)
  const pile = (d) => Math.ceil(Math.round(d.robots / EACH) / perRow) * cell   // height of the robots on one step
  const f = frame(el, { height: d3.max(rows, (d) => LEVELS[d.level].step + pile(d)) + 112, margin: { top: 10, left: 4, right: 4, bottom: 70 } })
  const x = d3.scaleBand(rows.map((d) => d.level), [0, f.w]), top = (d) => f.h - LEVELS[d.level].step
  legend(f, [{ label: `One robot here = ${EACH} real robots`, color: C.s1 }])

  f.g.append('line').attr('x2', f.w).attr('y1', f.h).attr('y2', f.h).attr('stroke', C.axis)
  f.g.append('g').selectAll('rect').data(rows.filter((d) => d.level)).join('rect').attr('x', (d) => x(d.level)).attr('y', top)
    .attr('width', x.bandwidth()).attr('height', (d) => LEVELS[d.level].step).attr('fill', C.grid).attr('stroke', C.axis)

  const group = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${x(d.level) + x.bandwidth() / 2},${top(d)})`)
  const spot = (i) => `translate(${((i % perRow) - (perRow - 1) / 2) * cell},${-Math.floor(i / perRow) * cell})`
  // a small robot: two wheels, a frame and an arm
  const robot = 'M-11,-7.5v-9h13v-7h8v3h-4v4h5v9zM-9.5,-3a3,3 0 1 0 6,0a3,3 0 1 0 -6,0M3.5,-3a3,3 0 1 0 6,0a3,3 0 1 0 -6,0'
  group.append('g').selectAll('path').data((d) => d3.range(Math.round(d.robots / EACH))).join('path')
    .attr('transform', (d, i) => `${spot(i)} scale(${cell / 29})`).attr('d', robot).attr('fill', C.s1)
  group.append('text').attr('class', 'strong').attr('text-anchor', 'middle').style('font-size', '18px')
    .attr('y', (d) => -pile(d) - 10).text((d) => fmt.pct(d.share))
  const label = f.g.append('g').attr('text-anchor', 'middle').selectAll('g').data(rows).join('g')
    .attr('transform', (d) => `translate(${x(d.level) + x.bandwidth() / 2},${f.h})`)
  label.append('text').attr('class', 'strong').attr('y', 20).text((d) => (wide || d.level ? d.name : 'Floor'))
  label.append('text').attr('class', 'soft').attr('y', 37).text((d) => `${d.points} points${wide ? ' each' : ''}`)
  const all = d3.sum(rows, (d) => d.earned)
  label.append('text').attr('class', 'soft').attr('y', 54).text((d) => (d.earned ? `${fmt.pct(d.earned / all)} of ${wide ? 'all climb ' : ''}points` : ''))

  const cover = f.g.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.level)).attr('width', x.bandwidth()).attr('height', f.h)
    .attr('fill', 'transparent')
  tip(cover, (d) => ({ title: d.name, rows: [['Robots', d.robots, C.s1], ['Share of robots', fmt.pct(d.share)], ['Points for one robot', d.points],
      ['Points for all of them', fmt.int(d.earned)]] }))
}

export function takeaway(rows) {
  const best = rows.at(-1), common = d3.greatest(rows, (d) => d.robots), all = d3.sum(rows, (d) => d.earned)
  return `The most common place to end is ${common.level ? common.name : 'off the platform'}, with ${fmt.pct(common.share)} of robots. Only ${fmt.pct(best.share)} reach ${best.name}, but they bring in ${fmt.pct(best.earned / all)} of all climb points.`
}
