import { d3, frame, xAxis, yAxis, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { correlation, mean } from '../../../lib/stats.js'

export const meta = {
  id: '2023-21',
  title: 'Does a good match predict the next one?',
  question: 'If a robot scores many pieces in one match, how many does it score in its next match?',
  form: 'Lag plot',
  family: 'time',
  data: 'scouting_wildstang.csv',
  scope: 'Archimedes division 2023, 77 robots, 697 pairs of matches in a row',
  shape: '[{ now, next, count }] one row per combination: pieces in a match, pieces in the same robot’s next match, how often',
  read: 'A bigger dot means it happened more often. Dots on the diagonal line are robots that repeated their match exactly. The orange line is the average next match. Where it is below the diagonal, the next match is usually worse; where it is above, better. r says how strong the link is, from 0 to 1. Teleop pieces, counted by scouts.',
  adapt: 'Works for any whole number per robot per match. Change EVENT and VALUE.',
}

const EVENT = '2023arc'
const VALUE = 'tele_pieces'
const ENOUGH = 10   // an average needs at least this many matches behind it

export function prepare({ scouting_wildstang }) {
  const robots = groupBy(sortBy(scouting_wildstang.filter((r) => r.event === EVENT && r[VALUE] !== null), 'match_number'), 'team')
  const pairs = [...robots.values()].flatMap((g) => d3.pairs(g, (a, b) => ({ now: a[VALUE], next: b[VALUE] })))
  return d3.flatRollup(pairs, (g) => g.length, (d) => d.now, (d) => d.next).map(([now, next, count]) => ({ now, next, count })).sort((a, b) => b.count - a.count)
}

const unfold = (rows) => rows.flatMap((d) => Array.from({ length: d.count }, () => d))
const averages = (rows) => d3.sort(groupBy(unfold(rows), 'now'), ([now]) => now).map(([now, g]) => ({ now, next: mean(g.map((d) => d.next)), n: g.length }))
  .filter((d) => d.n >= ENOUGH)

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 500
  const f = frame(el, { height: small ? 380 : 500, margin: { top: 26, left: 40 } })
  const most = d3.max(rows, (d) => Math.max(d.now, d.next))
  const x = d3.scaleLinear([-0.6, most + 0.6], [0, f.w]), y = d3.scaleLinear([-0.6, most + 0.6], [f.h, 0])
  const r = d3.scaleSqrt([0, d3.max(rows, (d) => d.count)], [0, Math.min(x(1) - x(0), y(0) - y(1)) * 0.52]), ticks = d3.range(0, most + 1, small ? 2 : 1)

  legend(f, [
    { label: 'Pairs of matches (bigger is more)', color: C.s1, shape: 'dot' },
    { label: 'Average next match', color: C.s2, shape: 'line' },
    { label: 'Same again', color: C.ink2, shape: 'dash' },
  ])
  xAxis(f, x, { label: 'Teleop pieces in this match', values: ticks, format: d3.format('d'), grid: true })
  yAxis(f, y, { label: 'Teleop pieces in the next match', values: ticks, format: d3.format('d') })
  f.g.append('line').attr('class', 'ref').attr('x1', x(0)).attr('y1', y(0)).attr('x2', x(most)).attr('y2', y(most))
  const dots = f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.now)).attr('cy', (d) => y(d.next)).attr('r', (d) => r(d.count))
    .attr('fill', C.s1).attr('fill-opacity', 0.75)

  const avg = averages(rows), line = f.g.append('g').style('pointer-events', 'none')
  for (const [color, width] of [[C.surface, 6], [C.s2, 3]]) line.append('path').attr('fill', 'none').attr('stroke', color).attr('stroke-width', width)
    .attr('stroke-linejoin', 'round').attr('d', d3.line((d) => x(d.now), (d) => y(d.next))(avg))
  line.selectAll('circle').data(avg).join('circle').attr('cx', (d) => x(d.now)).attr('cy', (d) => y(d.next)).attr('r', 4.5).attr('fill', C.s2)
    .attr('stroke', C.surface).attr('stroke-width', 1.5)
  const pairs = unfold(rows)
  f.g.append('text').attr('class', 'soft halo').attr('x', f.w - 6).attr('y', y(0) + 4).attr('text-anchor', 'end')
    .text(`r = ${fmt.two(correlation(pairs.map((d) => d.now), pairs.map((d) => d.next)))}${small ? '' : ' (0 is no link, 1 is perfect)'}`)
  tip(dots, (d) => ({ title: `${d.now} pieces, then ${d.next}`, rows: [['Times', d.count]] }))
}

export function takeaway(rows) {
  const avg = averages(rows), good = avg.at(-1), weak = avg[0]
  const pull = good.next < good.now && weak.next > weak.now ? 'Good robots stay good, but extreme matches rarely repeat.' : 'Good robots stay good.'
  return `After a match with ${good.now} pieces the next one averages ${fmt.one(good.next)}. After a match with ${weak.now} it averages ${fmt.one(weak.next)}. ${pull} Use several matches, not only the last one.`
}
