import { d3, frame, xAxis, yAxis, refLine, legend, tip, C, fmt } from '../../../lib/vault.js'
import { robotRows, sortBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2017-26',
  title: 'Real change, or just luck?',
  question: 'When is a high or low score a sign that something really changed?',
  form: 'Control chart',
  family: 'time',
  data: 'matches.csv',
  scope: 'Team 1574 in 2017, 34 matches at one district event and the Israel district championship (two more events are not in the file)',
  shape: '[{ game, event, match, score, center, low, high, base, signal }] one row per match in the order played',
  read: 'The first 10 matches show what is normal for this team. The shaded band is the range where luck alone should keep the alliance score (the average plus or minus 3 sigma; sigma is the normal size of random ups and downs, worked out from the jumps between matches). A score outside the band is a signal: look for the reason. Playoff bonus points are left out.',
  adapt: 'Use it for your own robot: cycle time, shots missed, battery voltage. Set BASE to the matches played before you changed something.',
}

const TEAM = 1574
const BASE = 10           // matches that define normal
const SIGMAS = 3

export function prepare({ matches }) {
  const games = sortBy(robotRows(matches).filter((m) => m.team === TEAM), 'time').map((m) => ({ event: m.event, match: m.match, score: m.score - m.playoff_bonus }))
  const base = games.slice(0, BASE).map((d) => d.score), center = mean(base)
  const sigma = mean(d3.pairs(base, (a, b) => Math.abs(b - a))) / 1.128   // 1.128 turns the average jump into a standard deviation
  const low = Math.max(0, center - SIGMAS * sigma), high = center + SIGMAS * sigma
  return games.map((d, i) => ({ game: i + 1, ...d, center, low, high, base: i < BASE, signal: d.score > high ? 'above' : d.score < low ? 'below' : '' }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 430, margin: { top: 26, right: 16 } }), small = f.w < 500, { center, low, high } = rows[0]
  const x = d3.scaleLinear([0.5, rows.length + 0.5], [0, f.w]), y = d3.scaleLinear([0, Math.max(high, d3.max(rows, (d) => d.score))], [f.h, 0]).nice()

  legend(f, [{ label: 'Inside the limits, could be luck', color: C.s1, shape: 'dot' }, { label: 'Signal, outside the limits', color: C.s2 }]).selectAll('i.rect').style('transform', 'rotate(45deg)')
  f.g.append('rect').attr('y', y(high)).attr('width', f.w).attr('height', y(low) - y(high)).attr('fill', C.faint)
  xAxis(f, x, { label: 'Matches in the order played' })
  yAxis(f, y, { label: 'Alliance score', grid: false })
  refLine(f, { y: high, scale: y, label: `upper limit ${fmt.int(high)}`, anchor: 'start' })
  refLine(f, { y: center, scale: y, label: `normal ${fmt.int(center)}` })
  refLine(f, { y: low, scale: y, label: `lower limit ${fmt.int(low)}` })
  const moves = rows.filter((d, i) => i && d.event !== rows[i - 1].event).map((d) => ({ at: d.game - 0.5, text: 'next event', anchor: 'start' }))
  const mark = f.g.append('g').selectAll('g').data([{ at: BASE + 0.5, text: `first ${BASE} set the limits`, anchor: 'end' }, ...moves]).join('g').attr('transform', (d) => `translate(${x(d.at)},0)`)
  mark.append('line').attr('y2', f.h).attr('stroke', C.axis)
  mark.append('text').attr('class', 'soft halo').attr('x', (d) => (d.anchor === 'end' ? -5 : 5)).attr('y', f.h - 8).attr('text-anchor', (d) => d.anchor).text((d) => (small && d.anchor === 'end' ? `first ${BASE}` : d.text))

  f.g.append('path').attr('d', d3.line((d) => x(d.game), (d) => y(d.score))(rows)).attr('fill', 'none').attr('stroke', C.muted).attr('stroke-width', 2)
  const marks = f.g.append('g').selectAll('path').data(rows).join('path').attr('transform', (d) => `translate(${x(d.game)},${y(d.score)})`)
    .attr('d', (d) => d3.symbol(d.signal ? d3.symbolDiamond : d3.symbolCircle, d.signal ? 150 : small ? 50 : 80)()).attr('fill', (d) => (d.signal ? C.s2 : C.s1)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  const signals = rows.filter((d) => d.signal), top = d3.greatest(signals, (d) => Math.abs(d.score - center))
  if (top) f.g.append('text').attr('class', 'strong halo').attr('x', x(top.game)).attr('y', y(top.score) - 14).attr('text-anchor', 'middle').text(`${signals.length} signals`)
  tip(marks, (d) => ({ title: `Match ${d.game} (${d.event.slice(4)} ${d.match})`, rows: [['Alliance score', d.score], ['Normal range', `${fmt.int(d.low)} to ${fmt.int(d.high)}`], ['Verdict', d.signal ? `signal, ${d.signal} the range` : 'could be luck']] }))
}

export function takeaway(rows) {
  const { low, high, center } = rows[0], later = rows.filter((d) => !d.base), out = later.filter((d) => d.signal), up = later.filter((d) => d.score > center).length
  const start = `After the first ${BASE} matches, any score from ${fmt.int(low)} to ${fmt.int(high)} could be luck.`
  if (!out.length) return `${start} None of the ${later.length} later matches left that range, so nothing proves a change.`
  return `${start} ${out.length} of the ${later.length} later matches ${out.length === 1 ? 'was' : 'were'} outside it, and ${up} were above the old average. ${out.length > 1 ? 'That points to a real change, but not to its cause: a better robot and stronger partners look the same here.' : 'One signal is a reason to look closer.'}`
}
