import { d3, frame, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2018-05',
  title: 'Who owns the scale during teleop?',
  question: 'How are the 135 seconds of teleop split between the winner, the loser and nobody?',
  form: 'Donut with a centre total',
  family: 'composition',
  data: 'matches.csv',
  scope: 'Auburn Mountainview 2018, 87 matches with a winner, official data',
  shape: '[{ owner, seconds, matches }] three rows that add up to teleop',
  read: 'The ring is teleop, the part of the match with drivers. Each slice is the average time one side owned the scale. A Boost is a power-up that doubles points for 10 seconds, and the official data counts those seconds twice. So the real “nobody” slice is a few seconds bigger.',
  adapt: 'Use it only for two to four parts of one whole. With more parts, bars are easier to read.',
}

const EVENT = '2018waamv'

export function prepare({ matches }, season) {
  const teleop = season.timing.teleopSec
  const games = [...groupBy(matches.filter((m) => m.event === EVENT && m.teleop_scale_secs !== null), 'match').values()].filter((g) => g.length === 2 && g[0].result !== 'T')
  const split = games.map((g) => {
    const winner = g.find((m) => m.result === 'W').teleop_scale_secs, loser = g.find((m) => m.result === 'L').teleop_scale_secs
    const fit = Math.min(1, teleop / (winner + loser))   // boosted seconds can push the sum past the length of teleop
    return { 'The winner': winner * fit, 'The loser': loser * fit, 'Nobody': teleop - (winner + loser) * fit }
  })
  return Object.keys(split[0]).map((owner) => ({ owner, seconds: mean(split.map((s) => s[owner])), matches: split.length }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 350, margin: { top: 28, right: 0, bottom: 12, left: 0 } })
  const total = d3.sum(rows, (d) => d.seconds), phone = f.w < 500, R = Math.min(f.h / 2, phone ? f.w / 2 - 74 : 158), color = [C.s1, C.s4, C.muted]
  const g = f.g.append('g').attr('transform', `translate(${f.w / 2},${f.h / 2})`)
  const slices = d3.pie().value((d) => d.seconds).sort(null)(rows), ring = d3.arc().innerRadius(R * 0.62).outerRadius(R).cornerRadius(3)

  const marks = g.append('g').selectAll('path').data(slices).join('path')
    .attr('d', ring).attr('fill', (d) => color[d.index]).attr('stroke', C.surface).attr('stroke-width', 3)
  tip(marks, ({ data, index }) => ({ title: `${data.owner} owned the scale`, rows: [['Seconds', fmt.one(data.seconds), color[index]], ['Share of teleop', fmt.pct(data.seconds / total)]] }))

  g.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', 8).style('font-size', phone ? '30px' : '42px').text(`${fmt.int(total)} s`)
  g.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('y', 28).text('of teleop')

  // names stand outside the ring, joined to the middle of their slice
  const label = g.append('g').style('pointer-events', 'none').selectAll('g').data(slices.map((d) => {
    const a = (d.startAngle + d.endAngle) / 2, side = Math.sin(a) < 0 ? -1 : 1
    return { ...d, side, from: [Math.sin(a) * (R - 6), -Math.cos(a) * (R - 6)], to: [Math.sin(a) * (R + 12), -Math.cos(a) * (R + 12)], x: side * (R + (phone ? 14 : 30)) }
  })).join('g')
  label.append('path').attr('fill', 'none').attr('stroke', C.ink2).attr('d', (d) => `M${d.from}L${d.to}H${d.x}`)
  const words = label.append('text').attr('text-anchor', (d) => (d.side < 0 ? 'end' : 'start')).attr('transform', (d) => `translate(${d.x + d.side * 6},${d.to[1]})`)
  words.append('tspan').style('font-weight', 650).style('font-size', phone ? '15px' : '20px').attr('x', 0).attr('y', 4).text((d) => `${fmt.int(d.data.seconds)} s`)
  words.append('tspan').attr('x', 0).attr('y', 20).text((d) => d.data.owner)
}

export function takeaway(rows) {
  const [winner, loser, nobody] = rows.map((d) => d.seconds), total = winner + loser + nobody
  return `The winner owns the scale for ${fmt.int(winner)} of ${fmt.int(total)} seconds, ${fmt.pct(winner / total)} of teleop. The loser gets ${fmt.int(loser)} seconds, and for about ${fmt.int(nobody)} seconds it is balanced and pays nobody.`
}
