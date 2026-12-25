import { d3, frame, yAxis, legend, tip, seq, C, fmt } from '../../../lib/vault.js'
import { groupBy, join } from '../../../lib/data.js'
import { quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2019-10',
  title: 'Do better events have closer matches?',
  question: 'How far apart are the two alliances at each level of play, in normal matches and in the biggest wins?',
  form: 'Letter-value plot',
  family: 'distribution',
  data: ['season_matches.csv', 'events.csv'],
  scope: 'All official events of 2019 except the Einstein finals, 14,902 qualification matches',
  shape: '[{ level, matches, middle, boxes: [{ share, low, high }], beyond: [98, 110] }] one row per level of play',
  read: 'The line across each widest box is the median winning margin: half of the matches were closer. The widest box holds the middle half of the matches. Each narrower box adds half of the matches still outside, so the thin boxes show rare results. Dots are the few most extreme matches. Compare boxes of the same colour: levels with more matches get more boxes, so the full height of a tower means little.',
  adapt: 'Made for big tables with hundreds of values per group, where a box plot would show too many outliers. Group by week or by event instead.',
}

const LEVELS = { regional: 'Regional', district: 'District event', district_cmp: 'District championship', champs_div: 'World championship' }
const TAIL = 12   // stop adding boxes when fewer matches than this are left outside on one side

export function prepare({ season_matches, events }) {
  // a score of 0 is a disqualification, not a real margin
  const played = join(season_matches.filter((m) => m.level === 'qm' && m.red > 0 && m.blue > 0), events.map((e) => ({ event: e.event, type: e.type })), 'event', 'inner')
  const groups = groupBy(played, 'type')
  return Object.entries(LEVELS).map(([type, level]) => {
    const margins = groups.get(type).map((m) => Math.abs(m.red - m.blue)), boxes = []
    for (let tail = 0.25; tail * margins.length >= TAIL; tail /= 2) boxes.push({ share: 1 - 2 * tail, low: quantile(margins, tail), high: quantile(margins, 1 - tail) })
    return { level, matches: margins.length, middle: quantile(margins, 0.5), boxes, beyond: margins.filter((m) => m > boxes.at(-1).high) }
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 470, margin: { top: 26, bottom: 54, left: 38, right: 8 } }), depth = d3.max(rows, (d) => d.boxes.length)
  const x = d3.scaleBand(rows.map((d) => d.level), [0, f.w])
    .padding(0.22), y = d3.scaleLinear([0, d3.max(rows, (d) => d3.max([d.boxes.at(-1).high, ...d.beyond])) * 1.04], [f.h, 0])
  const color = seq([0, 9]), shade = (i) => color(7.5 - i * (6.5 / (depth - 1))), width = (i) => x.bandwidth() * (1 - (i / depth) * 0.86)
  const steps = [0, 1, 2, depth - 1], longest = d3.greatest(rows, (d) => d.boxes.length)
  legend(f, steps.map((i) => ({ label: i ? fmt.pct(longest.boxes[i].share).replace('100%', 'over 99%') : 'Middle 50% of matches', color: shade(i) })))
  yAxis(f, y, { label: 'Winning margin in points' })

  const tower = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${x(d.level) + x.bandwidth() / 2},0)`)
  tower.selectAll('circle').data((d) => d.beyond).join('circle').attr('cy', (m) => y(m)).attr('r', 2.5).attr('fill', C.muted)
  const parts = tower.selectAll('rect').data((d) => d.boxes.map((b, i) => ({ ...b, i, level: d.level })).reverse()).join('rect')
    .attr('x', (b) => -width(b.i) / 2).attr('width', (b) => width(b.i)).attr('y', (b) => y(b.high)).attr('height', (b) => y(b.low) - y(b.high))
      .attr('fill', (b) => shade(b.i)).attr('stroke', C.surface).attr('stroke-width', 1)
  tower.append('line').attr('x1', -width(0) / 2).attr('x2', width(0) / 2).attr('y1', (d) => y(d.middle)).attr('y2', (d) => y(d.middle)).attr('stroke', C.surface)
    .attr('stroke-width', 3)
  tip(parts, (b) => ({ title: b.level, rows: [[`Middle ${fmt.pct1(b.share)} of matches`, `${fmt.int(b.low)} to ${fmt.int(b.high)} points`, shade(b.i)]] }))

  const name = f.g.append('g').selectAll('text').data(rows).join('text').attr('text-anchor', 'middle').attr('y', f.h + 18)
  name.selectAll('tspan').data((d) => [...(f.w < 500 ? d.level.split(' ') : [d.level]), `median ${fmt.int(d.middle)}`].map((t) => ({ t, at: x(d.level) + x.bandwidth() / 2 })))
    .join('tspan').style('font-size', f.w < 500 ? '10px' : '12px').attr('x', (d) => d.at).attr('dy', (d, i) => (i ? 14 : 0))
      .style('font-weight', (d) => (d.t.startsWith('median') ? 400 : 650)).text((d) => d.t)
}

export function takeaway(rows) {
  const medians = rows.map((d) => d.middle), last = rows.at(-1), first = rows[0], rare = (d) => d.boxes[2].high
  return `${d3.max(medians) - d3.min(medians) <= 3 ? 'Hardly. ' : ''}The median margin is between ${fmt.int(d3.min(medians))} and ${fmt.int(d3.max(medians))} points at every level of play. At the ${last.level.toLowerCase()} 1 match in 16 is still won by ${fmt.int(rare(last))} points or more, against ${fmt.int(rare(first))} at a ${first.level.toLowerCase()}.`
}
