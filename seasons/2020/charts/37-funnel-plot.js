import { d3, frame, xAxis, yAxis, refLine, legend, labelPoints, nearest, C, fmt } from '../../../lib/vault.js'
import { summarise, sortBy } from '../../../lib/data.js'
import { sum } from '../../../lib/stats.js'

export const meta = {
  id: '2020-37',
  title: 'Is this robot accurate, or just lucky?',
  question: 'Which robots hit so often that luck cannot explain it, when we also look at how many shots they took?',
  form: 'Funnel plot',
  family: 'prediction',
  data: 'scouting_6328_chezy2021.csv',
  scope: 'Chezy Champs, an off-season event in 2021: 39 robots, 5,653 shots counted in 65 qualification matches',
  shape: '[{ team, shots, hits, rate, average, place }] one row per robot; place is above, inside or below the funnel',
  read: 'Each dot is a robot: to the right it took more shots, higher up it hit more of them. The funnel shows how far a completely average robot can land from the average by luck alone (19 times out of 20). It is wide on the left because a few shots prove little. It treats every shot as equally hard, so a robot can also leave the funnel because it shoots from an easier place. A robot above the funnel hits more often than luck can explain. Scored cells and misses were counted by scouts.',
  adapt: 'Works for every success rate: climbs, cycles, autonomous routines. Change HITS and TRIES to your own columns.',
}

const HITS = 'cells', TRIES = 'shots', LIMIT = 1.96   // 1.96 standard errors hold 95% of pure luck

export function prepare({ scouting_6328_chezy2021 }) {
  const robots = summarise(scouting_6328_chezy2021, 'team', { shots: (g) => sum(g.map((r) => r[TRIES])), hits: (g) => sum(g.map((r) => r[HITS])) }).filter((d) => d.shots)
  const average = sum(robots.map((d) => d.hits)) / sum(robots.map((d) => d.shots))
  return sortBy(robots.map((d) => {
    const rate = d.hits / d.shots, luck = funnel(average, d.shots)
    return { ...d, rate, average, place: rate > average + luck ? 'above' : rate < average - luck ? 'below' : 'inside' }
  }), 'rate', 'desc')
}
const funnel = (average, tries) => LIMIT * Math.sqrt((average * (1 - average)) / tries)

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 26, right: 20 } }), { average } = rows[0], small = f.w < 420
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.shots)], [0, f.w]).nice(), y = d3.scaleLinear([0, 1], [f.h, 0])
  const kinds = { above: { label: 'Better than luck', color: C.s1 }, inside: { label: 'Could be an average robot', color: C.ink2 },
    below: { label: 'Below the funnel', color: C.muted } }
  legend(f, [...Object.values(kinds).map((k) => ({ ...k, shape: 'dot' })), { label: 'Room for luck', color: C.grid },
    { label: `Event average ${fmt.pct(average)}`, color: C.ink2, shape: 'dash' }])
  xAxis(f, x, { label: 'Shots taken at the event' })
  yAxis(f, y, { label: 'Share of shots that went in', format: fmt.pct })

  const tries = d3.range(1, x.domain()[1] + 1), high = (n) => y(Math.min(1, average + funnel(average, n))), low = (n) => y(Math.max(0, average - funnel(average, n)))
  f.g.append('path').attr('d', d3.area((n) => x(n), low, high)(tries)).attr('fill', C.grid).attr('fill-opacity', 0.75)
  for (const edge of [high, low]) f.g.append('path').attr('d', d3.line((n) => x(n), edge)(tries)).attr('fill', 'none').attr('stroke', C.ink2)
  refLine(f, { y: average, scale: y })

  const px = (d) => x(d.shots), py = (d) => y(d.rate), r = small ? 4 : 5.5
  f.g.append('g').selectAll('circle').data(d3.sort(rows, (d) => ['below', 'inside', 'above'].indexOf(d.place))).join('circle').attr('cx', px).attr('cy', py).attr('r', r)
    .attr('fill', (d) => kinds[d.place].color).attr('stroke', C.surface).attr('stroke-width', 1.5)
  labelPoints(f, d3.sort(rows.filter((d) => d.place === 'above'), (d) => -d.shots), { x: px, y: py, r, text: (d) => d.team, avoid: rows, cls: 'strong' })
  nearest(f, rows, { x: px, y: py, r }, (d) => ({ title: `Team ${d.team}`,
    rows: [['Went in', `${d.hits} of ${d.shots}`], ['Accuracy', fmt.pct(d.rate)], ['Luck reaches up to', fmt.pct(Math.min(1, average + funnel(average, d.shots)))]] }))
}

export function takeaway(rows) {
  const above = rows.filter((d) => d.place === 'above'), few = d3.least(above, (d) => d.shots), many = d3.greatest(above, (d) => d.shots)
  if (!above.length) return `No robot is above the funnel, so all high rates here could be luck around the average of ${fmt.pct(rows[0].average)}.`
  return `${above.length} robot${above.length === 1 ? ' is' : 's are'} better than luck can explain. ${few.team} proves it with only ${few.shots} shots because it hit ${fmt.pct(few.rate)}; ${many.team} hit ${fmt.pct(many.rate)} of ${many.shots}. The event average is ${fmt.pct(rows[0].average)}.`
}
