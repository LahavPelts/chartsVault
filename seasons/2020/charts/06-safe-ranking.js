import { d3, frame, xAxis, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, rank } from '../../../lib/data.js'
import { rateInterval, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2020-06',
  title: 'Who can we trust to hang?',
  question: 'Which climbers have shown it often enough, and which only look perfect because they tried a few times?',
  form: 'Lower-bound ranking',
  family: 'ranking',
  data: 'scouting_6328_chezy2021.csv',
  scope: 'Chezy Champs, an off-season event in October 2021 with the 2020 game: 65 qualification matches, robots that finished at least 80% of their climbs',
  shape: '[{ team, climbs, tries, rate, low, place, oldPlace, climbers }] one row per robot, safest first. climbers = robots in the ranking',
  read: 'The empty circle is the plain success rate: climbs done out of climbs tried, from scouting. The full dot is the safe value, the lowest rate that still fits what we saw (the bottom of a 95% Wilson range). Few tries pull it far down. The list is sorted by the safe value; By rate (on wide screens) is the place the plain rate would give. Places count every robot that tried to climb. Robots under 80% are not shown, so some numbers are missing.',
  adapt: 'Use it for any yes or no skill: autos that worked, shots, parks. Change the two columns in prepare().',
}

const MIN_RATE = 0.8
const BIG_DROP = 5   // places lost before a robot gets the second colour

export function prepare({ scouting_6328_chezy2021: scouting }) {
  const robots = [...groupBy(scouting, 'team')].map(([team, g]) => {
    const climbs = sum(g.map((r) => r.climbed)), tries = sum(g.map((r) => r.climb_attempted))
    return { team, climbs, tries, ...rateInterval(climbs, tries) }
  }).filter((d) => d.tries)
  // rank first and hide later, so a place is a place among all climbers
  return rank(rank(robots, 'rate', { name: 'oldPlace' }), 'low', { name: 'place' })
    .filter((d) => d.rate >= MIN_RATE).map((d) => ({ ...d, climbers: robots.length }))
}

export function draw(el, rows) {
  const narrow = el.clientWidth < 500
  const f = frame(el, { height: 22 + rows.length * 21 + 44, margin: { top: 22, left: 78, right: narrow ? 58 : 104 } })
  const x = d3.scaleLinear([0, 1], [0, f.w]), y = d3.scalePoint(d3.range(rows.length), [0, f.h]).padding(0.6), color = (d) => (d.place - d.oldPlace >= BIG_DROP ? C.s2 : C.s1)

  legend(f, [{ label: 'Safe value', color: C.s1, shape: 'dot' }, { label: `Safe value, ${BIG_DROP} or more places lower`, color: C.s2, shape: 'dot' }, { label: 'Plain success rate', color: C.ink2, shape: 'ring' }])
  xAxis(f, x, { label: 'Climbs that worked', format: fmt.pct, ticks: 5, grid: true })
  const text = (d, anchor, at, fn, cls = '') => f.g.append('g').selectAll('text').data(d).join('text').attr('class', cls).attr('text-anchor', anchor).attr('x', at).attr('y', (r, i) => y(i) + 4).text(fn)
  text(rows, 'end', -62, (d) => d.place, 'soft')
  text(rows, 'start', -52, (d) => d.team, 'strong')
  text(rows, 'start', f.w + 14, (d) => `${d.climbs} of ${d.tries}`)
  if (!narrow) text(rows, 'end', f.w + 98, (d) => fmt.nth(d.oldPlace), 'soft')
  f.g.append('g').selectAll('text').data([[-78, 'start', 'Place'], [f.w + 14, 'start', 'Climbs'], ...(narrow ? [] : [[f.w + 100, 'end', 'By rate']])]).join('text')
    .attr('class', 'soft').attr('x', (d) => d[0]).attr('text-anchor', (d) => d[1]).attr('y', -8).text((d) => d[2])

  f.g.append('g').selectAll('line').data(rows).join('line').attr('x1', (d) => x(d.low)).attr('x2', (d) => x(d.rate) - 5).attr('y1', (d, i) => y(i)).attr('y2', (d, i) => y(i)).attr('stroke', color).attr('stroke-width', 2).attr('opacity', 0.45)
  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.rate)).attr('cy', (d, i) => y(i)).attr('r', 4).attr('fill', C.surface).attr('stroke', C.ink2).attr('stroke-width', 1.5)
  const marks = f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.low)).attr('cy', (d, i) => y(i)).attr('r', 6).attr('fill', color)
  tip(marks, (d) => ({ title: d.team, rows: [['Safe value', fmt.pct(d.low), color(d)], ['Plain rate', `${fmt.pct(d.rate)} (${d.climbs} of ${d.tries})`], ['Place by plain rate', fmt.nth(d.oldPlace)]] }))
}

export function takeaway(rows) {
  const first = rows.filter((d) => d.place === 1), fallen = d3.greatest(rows, (d) => d.place - d.oldPlace), perfect = rows.filter((d) => d.rate === 1).length
  const lead = first.length > 1 ? `Only ${first.length} of them climbed ${first[0].climbs} times and share first place` : `Only ${first[0].team} did it ${first[0].climbs} times and takes first place`
  return `${perfect} robots never failed a climb. ${lead}. ${fallen.team} was also perfect on paper, but with ${fallen.tries} ${fallen.tries === 1 ? 'try' : 'tries'} its safe value is ${fmt.pct(fallen.low)} and it drops to ${fmt.nth(fallen.place)} of ${fallen.climbers}.`
}
