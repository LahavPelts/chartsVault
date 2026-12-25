import { d3, frame, xAxis, yAxis, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2018-39',
  title: 'Which scouts rate generously?',
  question: 'Does the same driving get a higher score from some scouts than from others?',
  form: 'Scouter rating strips',
  family: 'quality',
  data: 'scouting_spartronics4915.csv',
  scope: 'Mount Vernon and Glacier Peak 2018, scouts who gave 14 or more driver ratings',
  shape: '[{ scout, average, others, ratings: [5, 7, ...] }] one row per scout, the most generous compared with the others first',
  read: 'Each row is one scout, by code. Every grey dot is one driver rating from 0 to 10, so a big cluster is a favourite number. The solid mark is that scout’s average. The open mark is what other scouts gave the same robots, so a solid mark to the right means a generous scout, not just good drivers. The number is the gap between the two marks.',
  adapt: 'Use it for any opinion score, such as defence or driver skill. Change RATING.',
}

const RATING = 'driver_rating', FEWEST = 14

export function prepare({ scouting_spartronics4915: scouting }) {
  const rated = scouting.filter((r) => r.on_schedule === 1 && r.entry === 1 && r[RATING] !== null), byTeam = groupBy(rated, 'team')
  // tells a kind scout from one who simply saw good drivers
  const othersSay = (r) => mean(byTeam.get(r.team).filter((q) => q.scout !== r.scout).map((q) => q[RATING]))
  const rows = [...groupBy(rated, 'scout')].filter(([, g]) => g.length >= FEWEST)
    .map(([scout, g]) => ({ scout, average: mean(g.map((r) => r[RATING])), others: mean(g.map(othersSay)), ratings: g.map((r) => r[RATING]) }))
  return sortBy(rows, (d) => d.average - d.others, 'desc')
}

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 500
  const f = frame(el, { height: 60 + rows.length * 29, margin: { top: 22, left: 36, right: 44, bottom: 40 } })
  const x = d3.scaleLinear([0, 10], [8, f.w - 8]), y = d3.scaleBand(rows.map((d) => d.scout), [0, f.h]), mid = (d) => y(d.scout) + y.bandwidth() / 2

  legend(f, [{ label: 'one rating', color: C.muted, shape: 'dot' }, { label: 'the scout’s average', color: C.s1 }, { label: 'other scouts, same robots', color: C.ink, shape: 'ring' }])
  xAxis(f, x, { label: 'Driver rating given (10 is best)', values: d3.range(0, 11) })
  yAxis(f, y)
  f.g.append('g').attr('stroke', C.grid).selectAll('line').data(rows.slice(1)).join('line').attr('x2', f.w).attr('y1', (d) => y(d.scout)).attr('y2', (d) => y(d.scout))
  // ratings are whole numbers, so equal ones are packed into a small round cluster
  const r = small ? 1.9 : 2.7, dots = rows.flatMap((d) => [...groupBy(d.ratings.map((value) => ({ value, r: r + 0.35 })), 'value').values()].flatMap((g) => {
    const pack = d3.packSiblings(g), centre = d3.packEnclose(pack)
    return pack.map((p) => ({ cx: x(p.value) + p.x - centre.x, cy: mid(d) + p.y - centre.y }))
  }))
  f.g.append('g').attr('fill', C.muted).selectAll('circle').data(dots).join('circle').attr('cx', (d) => d.cx).attr('cy', (d) => d.cy).attr('r', r)
  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.others)).attr('cy', mid).attr('r', small ? 4.5 : 5.5).attr('fill', C.surface).attr('stroke', C.ink).attr('stroke-width', 2)
  f.g.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.average) - 2.5).attr('y', (d) => mid(d) - 10).attr('width', 5).attr('height', 20).attr('rx', 2).attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 1.5)
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong').attr('x', f.w + 40).attr('y', (d) => mid(d) + 4).attr('text-anchor', 'end').text((d) => fmt.signed(d.average - d.others))
  f.g.append('text').attr('class', 'soft').attr('x', f.w + 40).attr('y', -8).attr('text-anchor', 'end').text('gap')
  const strips = f.g.append('g').selectAll('rect').data(rows).join('rect').attr('y', (d) => y(d.scout)).attr('width', f.w).attr('height', y.bandwidth()).attr('fill', 'transparent')
  tip(strips, (d) => ({ title: `Scout ${d.scout}`, rows: [['Average given', fmt.one(d.average)], ['Others, same robots', fmt.one(d.others)], ['Ratings', d.ratings.length]] }))
}

export function takeaway(rows) {
  const gap = (d) => d.average - d.others, [top] = rows, high = fmt.one(gap(top)), low = fmt.one(-gap(rows.at(-1)))
  return `${top.scout} rated ${high} ${high === '1.0' ? 'point' : 'points'} higher than other scouts did for the same robots, and the strictest scout ${low} lower. So the same driver can get very different numbers: correct for the scout before you compare ratings.`
}
