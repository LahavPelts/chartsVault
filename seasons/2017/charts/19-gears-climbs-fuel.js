import { d3, frame, xAxis, yAxis, labelPoints, tip, inkOn, C, fmt } from '../../../lib/vault.js'
import { join, summarise } from '../../../lib/data.js'
import { mean, quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2017-19',
  title: 'Which robots do both jobs well?',
  question: 'Who delivers gears, climbs, and is part of high scores, all at once?',
  form: 'Bubble chart',
  family: 'relationship',
  data: ['scouting_calb4201.csv', 'pit_calb4201.csv'],
  scope: 'Los Angeles Regional 2017, scouted in qualification matches 1 to 56, robots with at least one gear per match',
  shape: '[{ team, matches, gears, climb, opr, both }] one row per robot',
  read: 'Right means more gears, up means more climbs, both counted by scouts in 4 to 6 matches per robot. A bigger bubble means a higher OPR: the points a robot adds to its alliance, calculated from official scores. Orange robots are in the best third for gears and for climbing. Bubbles on the same spot are pushed apart a little.',
  adapt: 'Any three numbers per robot work. Put the two you care about most on the axes; people compare sizes badly, so the bubble is only for the third.',
}

const MIN_GEARS = 1
const BEST = 2 / 3        // orange = above this share of the robots shown, on both axes

export function prepare({ scouting_calb4201, pit_calb4201 }) {
  const robots = summarise(scouting_calb4201, 'team', {
    matches: (g) => g.length,
    gears: (g) => mean(g.map((r) => r.auto_gear + r.teleop_gears)),
    climb: (g) => mean(g.map((r) => r.climb)),
  }).filter((d) => d.gears >= MIN_GEARS)
  const gears = quantile(robots.map((d) => d.gears), BEST), climb = quantile(robots.map((d) => d.climb), BEST)
  return join(robots, pit_calb4201, 'team')
    .map((d) => ({ team: d.team, matches: d.matches, gears: d.gears, climb: d.climb, opr: d.tba_opr, both: d.gears >= gears && d.climb >= climb }))
    .sort((a, b) => b.opr - a.opr)
}

export function draw(el, rows) {
  const f = frame(el, { height: 480, margin: { top: 34, right: 26, left: 48 } })
  const size = d3.scaleSqrt([0, d3.max(rows, (d) => d.opr)], [0, f.w < 500 ? 13 : 21])
  const x = d3.scaleLinear([MIN_GEARS, d3.max(rows, (d) => d.gears)], [16, f.w - 16]), y = d3.scaleLinear([0, 1], [f.h - 18, 6])

  const key = [40, 80, 120], wide = 2 * size(key.at(-1))
  const box = f.head.append('div').attr('class', 'vc-legend')
  box.append('b').text('OPR')
  const k = box.append('svg').attr('width', key.length * (wide + 34)).attr('height', wide + 2).selectAll('g').data(key).join('g').attr('transform', (d, i) => `translate(${i * (wide + 34) + wide / 2 + 1},${wide / 2 + 1})`)
  k.append('circle').attr('r', size).attr('fill', C.muted)
  k.append('text').attr('x', (d) => size(d) + 5).attr('y', 4).text((d) => d)
  const good = box.append('span')
  good.append('i').attr('class', 'dot').style('--k', C.s2)
  good.append('em').style('font-style', 'normal').text('best third for both')

  xAxis(f, x, { label: 'Gears delivered per match', format: fmt.one, values: d3.range(MIN_GEARS, x.domain()[1] + 0.01, 0.5) })
  yAxis(f, y, { label: 'Matches with a climb', format: fmt.pct, values: [0, 0.25, 0.5, 0.75, 1] })
  // robots with the same numbers would hide each other, so push them apart a little
  const dots = rows.map((d) => ({ ...d, x: x(d.gears), y: y(d.climb) }))
  d3.forceSimulation(dots).force('x', d3.forceX((d) => x(d.gears)).strength(0.5)).force('y', d3.forceY((d) => y(d.climb)).strength(0.5))
    .force('apart', d3.forceCollide((d) => size(d.opr) * 0.9)).stop().tick(120)
  const named = [...dots.filter((d) => d.both), ...dots.slice(0, 5).filter((d) => !d.both)]
  const marks = f.g.append('g').selectAll('circle').data(dots).join('circle').attr('cx', (d) => d.x).attr('cy', (d) => d.y).attr('r', (d) => size(d.opr))
    .attr('fill', (d) => (d.both ? C.s2 : C.s1)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  if (f.w < 500) labelPoints(f, named, { x: (d) => d.x, y: (d) => d.y, r: 11, text: (d) => d.team })
  else f.g.append('g').style('pointer-events', 'none').selectAll('text').data(named).join('text').attr('class', 'strong').attr('x', (d) => d.x).attr('y', (d) => d.y + 4)
    .attr('text-anchor', 'middle').style('fill', (d) => inkOn(d.both ? C.s2 : C.s1)).text((d) => d.team)
  tip(marks, (d) => ({ title: `Team ${d.team}`, rows: [['Gears per match', fmt.one(d.gears)], ['Climbs', `${Math.round(d.climb * d.matches)} of ${d.matches} matches`], ['OPR', fmt.one(d.opr)]] }))
}

export function takeaway(rows) {
  const both = rows.filter((d) => d.both), rest = rows.filter((d) => !d.both), lead = rows[0]
  if (!both.length) return 'No robot is in the best third for gears and for climbing.'
  const story = `${both.length} of ${rows.length} robots ${both.length === 1 ? 'is' : 'are'} in the best third for gears and for climbing. Their average OPR is ${fmt.int(mean(both.map((d) => d.opr)))}, against ${fmt.int(mean(rest.map((d) => d.opr)))} for the others.`
  return lead.both ? story : `${story} The highest OPR of all, ${fmt.int(lead.opr)}, belongs to ${lead.team}, which is not one of them.`
}
