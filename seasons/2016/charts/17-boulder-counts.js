import { d3, frame, xAxis, refLine, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { median } from '../../../lib/stats.js'

export const meta = {
  id: '2016-17',
  title: 'How many boulders does an alliance score?',
  question: 'How often does an alliance score enough boulders for a capture, and how often does the capture follow?',
  form: 'Dot plot of counts',
  family: 'distribution',
  data: 'matches.csv',
  scope: 'Newton Division 2016, 125 qualification matches',
  shape: '[{ boulders, captured, robotsAtTower, match, alliance }] one row per alliance per match',
  read: 'Every dot is one alliance in one match, stacked above the number of boulders it scored (official count). At the Championship 10 boulders weakened the tower. A capture also needed all three robots at the tower when the match ended.',
  adapt: 'Good for any small whole number with up to about 300 rows: cycles, notes, coral. Set TARGET to the number that earns the bonus.',
}

const EVENT = '2016new'
const TARGET = 10

export function prepare({ matches }) {
  const rows = matches.filter((m) => m.event === EVENT && m.level === 'qm')
    .map((m) => ({ boulders: m.boulders, captured: m.rp2, robotsAtTower: m.challenge_points / 5 + m.scale_points / 15, match: m.match, alliance: m.alliance }))
  return sortBy(rows, (d) => d.boulders * 2 - d.captured)   // captures sit at the bottom of each stack
}

export function draw(el, rows) {
  const stacks = groupBy(rows, 'boulders'), tallest = d3.max(stacks.values(), (g) => g.length), last = rows.at(-1).boulders
  const width = el.clientWidth || 720, gap = (width - 36) / (last + 1)
  const size = Math.min(gap, 14)   // one dot and its space, so dots always touch the count below them
  const f = frame(el, { height: Math.round(size * tallest + 88), margin: { top: 40, left: 18, right: 18, bottom: 46 } })
  const x = d3.scaleLinear([-0.5, last + 0.5], [0, f.w])
  const dots = [...stacks.values()].flatMap((g) => g.map((d, i) => ({ ...d, i })))

  legend(f, [{ label: 'Tower captured', color: C.s1, shape: 'dot' }, { label: 'No capture', color: C.muted, shape: 'dot' }])
  xAxis(f, x, { label: 'Boulders scored by one alliance in one match', values: d3.range(0, last + 1, f.w < 480 ? 2 : 1), format: d3.format('d') })
  refLine(f, { x: TARGET - 0.5, scale: x }).select('line').attr('y1', -24)
  f.g.append('text').attr('class', 'soft').attr('x', x(TARGET - 0.5) + 6).attr('y', -16).text(`${TARGET} or more: tower weakened`)
  const marks = f.g.append('g').selectAll('circle').data(dots).join('circle')
    .attr('cx', (d) => x(d.boulders)).attr('cy', (d) => f.h - (d.i + 0.5) * size - 2).attr('r', size / 2 - 0.8).attr('fill', (d) => (d.captured ? C.s1 : C.muted))
  tip(marks, (d) => ({ title: `${d.boulders} boulder${d.boulders === 1 ? '' : 's'}`, rows: [['Match', d.match], ['Alliance', d.alliance], ['Tower captured', d.captured ? 'yes' : 'no'], ['Robots at the tower', d.robotsAtTower], ['Alliances with this count', stacks.get(d.boulders).length]] }))
}

export function takeaway(rows) {
  const enough = rows.filter((d) => d.boulders >= TARGET), missed = enough.filter((d) => !d.captured), late = missed.filter((d) => d.robotsAtTower < 3).length
  return `Alliances scored ${fmt.auto(median(rows.map((d) => d.boulders)))} boulders in a typical match, and ${enough.length} of ${rows.length} reached ${TARGET}. ${enough.length - missed.length} of those captured the tower. ${late} of the ${missed.length} that did not had fewer than three robots there at the end.`
}
