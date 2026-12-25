import { d3, frame, xAxis, yAxis, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2024-18',
  title: 'Which mix of amp and speaker notes is most common?',
  question: 'How many speaker and amp notes does one robot score in the same match, and which pairs happen most?',
  form: 'Sunflower plot',
  family: 'relationship',
  data: 'scouting_wildstang.csv',
  scope: 'Newton Division 2024, every scouted robot in 125 qualification matches',
  shape: '[{ speaker, amp, count }] one row per pair of numbers, most common first',
  read: 'Each spot on the grid is one result: so many speaker notes and so many amp notes by one robot in one match, teleop only. Many results share a spot, so instead of hiding each other they become petals. One petal is about 4 results. Small dots are single results, for spots with fewer than 4. Most robots at 0 and 0 were passing or defending. Counted by scouts.',
  adapt: 'Good for any two small whole numbers. Raise PETAL when the flowers get too full to count.',
}

const EVENT = '2024new', PETAL = 4

export function prepare({ scouting_wildstang }) {
  const seen = scouting_wildstang.filter((r) => r.event === EVENT && !r.set_aside_by_team)
  const spots = groupBy(seen, (r) => `${r.tele_speaker_made}/${r.tele_amp_made}`)
  return sortBy([...spots.values()].map((g) => ({ speaker: g[0].tele_speaker_made, amp: g[0].tele_amp_made, count: g.length })), 'count', 'desc')
}

/** n lines from the middle outwards, evenly turned. */
const petals = (n, reach) => d3.range(n).map((i) => {
  const a = (i / n + 0.125) * 2 * Math.PI
  return `M0,0L${reach * Math.sin(a)},${-reach * Math.cos(a)}`
}).join('')
const DICE = { 1: [[0, 0]], 2: [[-1, 0], [1, 0]], 3: [[-1, 0.7], [1, 0.7], [0, -0.9]] }

export function draw(el, rows) {
  const across = d3.max(rows, (d) => d.speaker) + 1, up = d3.max(rows, (d) => d.amp) + 1
  const W = el.clientWidth || 720, margin = { top: 26, left: 34, right: 8 }
  const cellW = (W - margin.left - margin.right) / across, cellH = Math.max(28, Math.min(40, cellW)), f = frame(el, { height: up * cellH + 26 + 42, margin })
  const x = d3.scaleBand(d3.range(across), [0, f.w]), y = d3.scaleBand(d3.range(up), [f.h, 0])
  const reach = Math.min(cellW, cellH) / 2 - 3, small = W < 500
  const middle = (d) => `translate(${x(d.speaker) + cellW / 2},${y(d.amp) + cellH / 2})`

  const grid = f.g.append('g').attr('stroke', C.grid)
  grid.selectAll('.v').data(d3.range(across + 1)).join('line').attr('x1', (i) => i * cellW).attr('x2', (i) => i * cellW).attr('y2', f.h)
  grid.selectAll('.h').data(d3.range(up + 1)).join('line').attr('y1', (i) => i * cellH).attr('y2', (i) => i * cellH).attr('x2', f.w)
  xAxis(f, x, { label: 'Speaker notes by one robot in one match' })
  yAxis(f, y, { label: 'Amp notes by the same robot' })

  const spots = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', middle)
  spots.append('rect').attr('x', -cellW / 2).attr('y', -cellH / 2).attr('width', cellW).attr('height', cellH).attr('fill', 'transparent')
  const flowers = spots.filter((d) => d.count >= PETAL)
  flowers.append('path').attr('d', (d) => petals(Math.round(d.count / PETAL), reach)).attr('stroke', C.s2).attr('stroke-width', small ? 1.2 : 2).attr('stroke-linecap', 'round')
  flowers.append('circle').attr('r', small ? 1.5 : 2.5).attr('fill', C.ink)
  spots.filter((d) => d.count < PETAL).selectAll('circle').data((d) => DICE[d.count]).join('circle')
    .attr('cx', (p) => p[0] * reach * 0.36).attr('cy', (p) => p[1] * reach * 0.36).attr('r', small ? 1.6 : 2.5).attr('fill', C.muted)

  const key = f.head.append('div').attr('class', 'vc-legend')
  const sample = (label) => {
    const item = key.append('span'), icon = item.append('svg').attr('width', 20).attr('height', 20).append('g').attr('transform', 'translate(10,10)')
    item.append('em').style('font-style', 'normal').text(label)
    return icon
  }
  const flower = sample(`flower: each petal is about ${PETAL} results`)
  flower.append('path').attr('d', petals(6, 9)).attr('stroke', C.s2).attr('stroke-width', 2)
  flower.append('circle').attr('r', 2.5).attr('fill', C.ink)
  sample('dot: one result').append('circle').attr('r', 2.5).attr('fill', C.muted)
  tip(spots, (d) => ({ title: `${d.speaker} speaker, ${d.amp} amp`, rows: [['Times it happened', fmt.int(d.count)]] }))
}

export function takeaway(rows) {
  const total = d3.sum(rows, (d) => d.count), sum = (test) => d3.sum(rows.filter(test), (d) => d.count)
  const none = sum((d) => !d.speaker && !d.amp), both = sum((d) => d.speaker && d.amp), best = rows.find((d) => d.speaker && d.amp)
  return `In ${fmt.pct(both / total)} of ${total} results the robot scored in both goals; the most common mix was ${best.speaker} in the speaker and ${best.amp} in the amp (${best.count} times). The fullest flower is no teleop note at all: ${none} times, or ${fmt.pct(none / total)}.`
}
