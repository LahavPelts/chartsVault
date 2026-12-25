import { d3, frame, xAxis, yAxis, legend, tip, cat, C, fmt } from '../../../lib/vault.js'
import { mean, median } from '../../../lib/stats.js'

export const meta = {
  id: '2017-12',
  title: 'How much does the fourth rotor change the score?',
  question: 'How far apart are the scores of alliances with three and with four rotors?',
  form: 'Overlaid histograms',
  family: 'distribution',
  data: 'matches.csv',
  scope: 'Carson division 2017, qualification matches, 225 alliances with three or four rotors',
  shape: '[{ group, low, high, count, share, alliances, median, climbs }] one row per group and score step',
  read: 'Both shapes use the same steps of 20 points. The height is the share of that group, so the two groups can be compared although they are not the same size. Where the shapes overlap, a score could come from either group. The dashed lines mark the middle score of each group. Scores are official.',
  adapt: 'Two groups are the limit for this form. Change GROUPS and STEP; for three or more groups use a ridgeline or violins.',
}

const EVENT = '2017cars', STEP = 20
const GROUPS = { '3 rotors': 7, '4 rotors': 13 }   // gears installed for that many rotors
const names = Object.keys(GROUPS)

export function prepare({ matches }) {
  const played = matches.filter((m) => m.event === EVENT && m.level === 'qm')
  const groups = names.map((group) => ({ group, rows: played.filter((m) => m.gears === GROUPS[group]) }))
  const [low, high] = d3.extent(groups.flatMap((g) => g.rows), (m) => m.score), first = Math.floor(low / STEP) * STEP
  return groups.flatMap(({ group, rows }) => d3.range(first, high + 1, STEP).map((from) => {
    const count = rows.filter((m) => m.score >= from && m.score < from + STEP).length
    return { group, low: from, high: from + STEP, count, share: count / rows.length, alliances: rows.length, median: median(rows.map((m) => m.score)), climbs: mean(rows.map((m) => m.takeoff_points)) / 50 }
  }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 390, margin: { top: 50, left: 44, right: 12 } }), color = cat(names)
  const x = d3.scaleLinear([rows[0].low, rows.at(-1).high], [0, f.w]), y = d3.scaleLinear([0, 1.1 * d3.max(rows, (d) => d.share)], [f.h, 0])
  const groups = names.map((group) => rows.filter((d) => d.group === group))

  legend(f, groups.map(([d]) => ({ label: `${d.group} (${d.alliances} alliances)`, color: color(d.group) })))
  xAxis(f, x, { label: 'Alliance score', values: groups[0].filter((d) => d.low % (2 * STEP) === 0).map((d) => d.low) })   // ticks sit on the edges of the steps
  yAxis(f, y, { label: 'Share of the group', format: fmt.pct })

  const outline = (g) => `M${x(g[0].low)},${f.h}` + g.map((d) => `V${y(d.share)}H${x(d.high)}`).join('') + `V${f.h}`
  const shape = f.g.append('g').selectAll('path').data(groups).join('path').attr('d', outline)
    .attr('fill', ([d]) => color(d.group)).attr('fill-opacity', 0.28).attr('stroke', ([d]) => color(d.group)).attr('stroke-width', 2).attr('stroke-linejoin', 'round')
  shape.style('pointer-events', 'none')
  groups.forEach(([d], i) => {
    const px = x(d.median)
    f.g.append('line').attr('class', 'ref').attr('x1', px).attr('x2', px).attr('y1', -32).attr('y2', f.h)
    f.g.append('text').attr('class', 'halo').attr('x', px + (i ? 6 : -6)).attr('y', -24).attr('text-anchor', i ? 'start' : 'end').text(f.w < 450 ? `${d.group}: ${fmt.int(d.median)}` : `${d.group}, middle score: ${fmt.int(d.median)}`)
  })
  const steps = groups[0].map((d, i) => ({ low: d.low, high: d.high, both: groups.map((g) => g[i]) }))
  const zones = f.g.append('g').selectAll('rect').data(steps).join('rect').attr('x', (d) => x(d.low)).attr('width', (d) => x(d.high) - x(d.low)).attr('height', f.h).attr('fill', C.ink).attr('opacity', 0)
  tip(zones, (s) => ({ title: `${s.low} to ${s.high - 1} points`, rows: s.both.map((d) => [d.group, `${d.count} (${fmt.pct(d.share)})`, color(d.group)]) }))
}

export function takeaway(rows) {
  const [three, four] = names.map((n) => rows.find((d) => d.group === n))
  return `The middle score rises from ${fmt.int(three.median)} to ${fmt.int(four.median)}, ${fmt.int(four.median - three.median)} points, although the rotor itself pays 40. Alliances with ${four.group} also climb more: ${fmt.one(four.climbs)} robots on the ropes against ${fmt.one(three.climbs)}.`
}
