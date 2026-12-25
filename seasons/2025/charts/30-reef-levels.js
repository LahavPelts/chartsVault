import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { sum } from '../../../lib/stats.js'

export const meta = {
  id: '2025-30',
  title: 'Which level do robots miss most?',
  question: 'Out of ten tries at each level of the reef, how many coral score and how many miss?',
  form: 'Reef level diagram',
  family: 'field',
  data: 'scouting_195.csv',
  scope: 'Hartford district event 2025, 444 scouted robots in 78 qualification matches',
  shape: '[{ level, height, made, missed, tries, rate, auto, tele }] one row per level, highest first; auto and tele are success rates',
  read: 'The reef is the rack where robots hang coral (white plastic pipes). It is drawn from the side with its four levels at their true heights. Beside each level lie ten pipes: the first colour is the share that scored, the second the share that missed, also written as a percent. Scouts counted both. They saw about nine of every ten teleop points here, so the tries are a little low.',
  adapt: 'Set LEVELS to next season’s goals and their heights in metres. It needs a made and a missed count per goal.',
}

const LEVELS = [{ level: 'L4', height: 1.83 }, { level: 'L3', height: 1.21 }, { level: 'L2', height: 0.81 }, { level: 'L1', height: 0.46 }]   // metres above the carpet

export function prepare({ scouting_195 }) {
  return LEVELS.map(({ level, height }) => {
    const count = (phase, kind) => sum(scouting_195.map((r) => r[`${phase}_coral_${kind}${level.toLowerCase()}`]))
    const made = count('auto', '') + count('tele', ''), missed = count('auto', 'missed_') + count('tele', 'missed_')
    const rate = (phase) => count(phase, '') / (count(phase, '') + count(phase, 'missed_'))
    return { level, height, made, missed, tries: made + missed, rate: made / (made + missed), auto: rate('auto'), tele: rate('tele') }
  })
}

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 560, f = frame(el, { height: 440, margin: { top: 34, left: 8, right: wide ? 104 : 50, bottom: 26 } })
  const y = d3.scaleLinear([0, d3.max(rows, (d) => d.height)], [f.h, 0]), pole = 26, tipX = wide ? 82 : 58, start = tipX + (wide ? 76 : 34)
  const step = (f.w - start) / 10, w = step - (wide ? 8 : 4), h = wide ? 20 : 12, worst = d3.least(rows, (d) => d.rate)

  legend(f, [{ label: 'Scored', color: C.s1 }, { label: 'Missed', color: C.s2 }], { title: 'Of 10 tries' })
  const reef = f.g.append('g').attr('fill', 'none').attr('stroke', C.muted).attr('stroke-width', 8).attr('stroke-linecap', 'round').attr('stroke-linejoin', 'round')
  reef.append('path').attr('d', `M${pole},${f.h}V${y(rows[0].height) + 34}`)
  reef.append('g').selectAll('path').data(rows).join('path').attr('d', (d) => {
    const at = y(d.height)
    if (d.level === 'L1') return `M${pole},${at + 14}H${tipX - 6}V${at}`              // the trough is an open tray
    if (d.level === 'L4') return `M${pole},${at + 34}L${tipX - 8},${at + 22}V${at}`   // the top branch points straight up
    return `M${pole},${at + 34}L${tipX - 4},${at}`
  })
  f.g.append('line').attr('x1', -8).attr('x2', f.w + f.margin.right).attr('y1', f.h + 4).attr('y2', f.h + 4).attr('stroke', C.axis).attr('stroke-width', 2)
  f.g.append('text').attr('class', 'soft').attr('x', f.w + f.margin.right - 2).attr('y', f.h + 20).attr('text-anchor', 'end').text('Carpet')

  const row = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(0,${y(d.height)})`)
  row.append('text').attr('class', 'strong').attr('x', tipX + 12).attr('y', wide ? 0 : 4).style('font-size', '15px').text((d) => d.level)
  if (wide) row.append('text').attr('class', 'soft').attr('x', tipX + 12).attr('y', 15).text((d) => `${fmt.two(d.height)} m`)
  // each pipe gets a missed and a scored copy; the scored one lies on top and is cut at the exact rate, so one pipe can be half and half
  const pipe = row.append('g').selectAll('g').data((d) => d3.range(10).map((i) => ({ i, scored: Math.max(0, Math.min(1, d.rate * 10 - i)) }))).join('g')
  const paint = (color, some) => pipe.filter(some).append('rect').attr('x', (p) => start + p.i * step).attr('y', -h / 2).attr('width', w).attr('height', h)
    .attr('rx', h / 2).attr('fill', color)
  paint(C.s2, (p) => p.scored < 1)
  paint(C.s1, (p) => p.scored > 0).style('clip-path', (p) => (p.scored < 1 ? `inset(0 ${100 - 100 * p.scored}% 0 0)` : null))
  row.append('text').attr('class', 'strong').attr('x', f.w + 4).attr('y', wide ? 1 : 5).style('font-size', wide ? '17px' : '14px').text((d) => fmt.pct(1 - d.rate))
  f.g.append('text').attr('class', 'soft').attr('x', f.w + 4).attr('y', -20).text('Missed')
  if (wide) row.append('text').attr('class', 'soft').attr('x', f.w + 4).attr('y', 17).text((d) => `of ${fmt.int(d.tries)} tries`)
  if (wide) row.filter((d) => d === worst).append('text').attr('class', 'strong').attr('x', start).attr('y', h / 2 + 18).text('Missed most often')
  const hit = row.append('rect').attr('x', 0).attr('y', -h).attr('width', f.w + 40).attr('height', 2 * h).attr('fill', 'transparent')
  tip(hit, (d) => ({ title: `${d.level}, ${fmt.two(d.height)} m high`,
    rows: [['Scored', fmt.int(d.made), C.s1], ['Missed', fmt.int(d.missed), C.s2], ['Success in auto', fmt.pct(d.auto)], ['Success in teleop', fmt.pct(d.tele)]] }))
}

export function takeaway(rows) {
  const worst = d3.least(rows, (d) => d.rate), best = d3.greatest(rows, (d) => d.rate), high = rows[0]
  const surprise = worst.height < high.height ? `Height is not the problem: ${high.level}, the top, misses only ${fmt.pct(1 - high.rate)}.` : `${best.level} is the safest, with ${fmt.pct(1 - best.rate)}.`
  return `${worst.level}, ${worst === rows.at(-1) ? 'the lowest level' : `at ${fmt.two(worst.height)} m`}, is missed most: ${fmt.pct(1 - worst.rate)} of tries. ${surprise}`
}
