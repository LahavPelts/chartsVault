import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { summarise } from '../../../lib/data.js'
import { mean, quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2026-22',
  title: 'Do scores change during the day?',
  question: 'Is it better to play in the morning or in the afternoon?',
  form: 'Radial line chart',
  family: 'time',
  data: 'matches.csv',
  scope: 'The 8 Championship divisions 2026, qualification matches of both days, local time in Houston',
  shape: '[{ hour, score, low, high, scores }] one row per half hour of play',
  read: 'The chart is a clock face: read the time as on a clock on the wall, from the first match at 8 in the morning, clockwise to 6 in the evening. Distance from the middle is the score. The line is the average of all alliance scores in that half hour. The band holds the middle half of the scores: a quarter were lower and a quarter were higher. A line that stays on the same circle means that the time of day does not matter.',
  adapt: 'Set WEEK and the time zone of your event in UTC_OFFSET. Works for accuracy, cycles or breakdowns per hour too.',
}

const WEEK = 8, UTC_OFFSET = -5, STEP = 0.5, FEWEST = 20   // hours from UTC, hours per point, scores needed for a point

export function prepare({ matches }) {
  const played = matches.filter((m) => m.week === WEEK && m.level === 'qm' && m.score > 0)
  const half = (m) => { const day = m.time / 3600 + UTC_OFFSET, hour = day % 24; return Math.floor(hour / STEP) * STEP + STEP / 2 }
  const rows = summarise(played.map((m) => ({ ...m, hour: half(m) })), 'hour', { score: (g) => mean(g.map((m) => m.score)), low: (g) => quantile(g.map((m) => m.score), 0.25), high: (g) => quantile(g.map((m) => m.score), 0.75), scores: (g) => g.length })
  return d3.sort(rows.filter((d) => d.scores >= FEWEST), (d) => d.hour)
}

const clock = (h) => `${Math.floor(h) % 12 || 12}${h % 1 ? ':30' : ''} ${h < 12 ? 'am' : 'pm'}`

export function draw(el, rows) {
  const size = Math.min(el.clientWidth || 720, 540), f = frame(el, { height: size, margin: { top: 24, right: 30, bottom: 24, left: 30 } }), cx = f.w / 2, cy = f.h / 2
  const R = Math.min(f.w, f.h) / 2
  const angle = (h) => (2 * Math.PI * h) / 12, r = d3.scaleLinear([0, Math.ceil(d3.max(rows, (d) => d.high) / 100) * 100], [0, R]), rings = r.ticks(4).slice(1)
  const g = f.g.append('g').attr('transform', `translate(${cx},${cy})`), first = Math.floor(rows[0].hour), last = Math.ceil(rows.at(-1).hour)
  legend(f, [{ label: 'Average score', color: C.s1, shape: 'line' }, { label: 'Middle half of the scores', color: 'var(--q3)' }, { label: 'Average of the whole day', color: C.ink2, shape: 'dash' }])

  const hours = d3.range(first, last + 1)
  g.append('g').attr('fill', 'none').attr('stroke', C.grid).selectAll('circle').data(rings).join('circle').attr('r', r)
  g.append('g').attr('stroke', C.grid).selectAll('line').data(d3.range(12)).join('line').attr('x2', (h) => R * Math.sin(angle(h))).attr('y2', (h) => -R * Math.cos(angle(h)))
  g.append('path').attr('fill', 'var(--q3)').attr('fill-opacity', 0.75)
    .attr('d', d3.areaRadial().angle((d) => angle(d.hour)).innerRadius((d) => r(d.low)).outerRadius((d) => r(d.high)).curve(d3.curveCatmullRom)(rows))
  const day = d3.sum(rows, (d) => d.score * d.scores) / d3.sum(rows, (d) => d.scores)
  g.append('circle').attr('class', 'ref').attr('r', r(day))
  g.append('path').attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 2.5)
    .attr('d', d3.lineRadial().angle((d) => angle(d.hour)).radius((d) => r(d.score)).curve(d3.curveCatmullRom)(rows))
  const marks = g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => r(d.score) * Math.sin(angle(d.hour)))
    .attr('cy', (d) => -r(d.score) * Math.cos(angle(d.hour))).attr('r', 4.5).attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 1.5)
  tip(marks, (d) => ({ title: `${clock(d.hour - STEP / 2)} to ${clock(d.hour + STEP / 2)}`,
    rows: [['Average score', fmt.int(d.score), C.s1], ['Middle half', `${fmt.int(d.low)} to ${fmt.int(d.high)}`], ['Scores', d.scores]] }))

  g.append('g').selectAll('text').data(hours).join('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('x', (h) => (R + 15) * Math.sin(angle(h)))
    .attr('y', (h) => 4 - (R + 13) * Math.cos(angle(h))).text((h) => (h === first || h === 12 || h === last ? clock(h) : h % 12 || 12))
  const free = angle((last + first + 12) / 2)   // score labels stand in the part of the clock without matches
  g.append('g').selectAll('text').data(rings).join('text').attr('class', 'soft halo').attr('text-anchor', 'middle').attr('x', (v) => r(v) * Math.sin(free))
    .attr('y', (v) => 4 - r(v) * Math.cos(free)).text((v) => v)
}

export function takeaway(rows) {
  const best = d3.greatest(rows, (d) => d.score), least = d3.least(rows, (d) => d.score), gap = best.score - least.score, spread = mean(rows.map((d) => d.high - d.low))
  return `${gap < spread / 2 ? 'Hardly' : 'Yes'}. The best half hour (${clock(best.hour - STEP / 2)}) averages ${fmt.int(best.score)} points and the lowest ${fmt.int(least.score)}. ` +
    `That gap of ${fmt.int(gap)} is ${gap < spread / 2 ? 'small' : 'large'} next to the ${fmt.int(spread)} points between a weaker and a stronger score at any hour.`
}
