import { d3, frame, xAxis, yAxis, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, rollingMean, sortBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2024-20',
  title: 'Who got better as the event went on?',
  question: 'Which robots scored clearly more notes in the second half of their matches than in the first half?',
  form: 'Line panels with grey context',
  family: 'time',
  data: 'scouting_wildstang.csv',
  scope: 'Newton Division 2024, all 75 robots, the nine biggest gains in colour',
  shape: '[{ team, notes, rolling, first, second, gain }] one row per robot, biggest gain first; notes and rolling have one number per match',
  read: 'The same picture nine times: every robot is a thin grey line, and each panel puts colour on one of them. The line is the average of its last 3 matches (fewer at the start), counting auto and teleop notes. The number in the corner compares the second half of its matches with the first half. Out of 75 robots a few will rise by luck alone. Counted by scouts.',
  adapt: 'Change notes in prepare() to any count per match. To follow your own shortlist, pick those teams instead of the biggest gains.',
}

const EVENT = '2024new', PANELS = 9, WINDOW = 3
const notes = (r) => r.auto_speaker_made + r.auto_amp_made + r.tele_speaker_made + r.tele_amp_made

export function prepare({ scouting_wildstang }) {
  const seen = scouting_wildstang.filter((r) => r.event === EVENT && !r.set_aside_by_team)
  const rows = [...groupBy(sortBy(seen, 'match_number'), 'team')].map(([team, g]) => {
    const v = g.map(notes), half = Math.floor(v.length / 2), first = mean(v.slice(0, half)), second = mean(v.slice(-half))
    return { team, notes: v, rolling: v.map((_, i) => rollingMean(WINDOW)(v, i)), first, second, gain: second - first }
  })
  return sortBy(rows, 'gain', 'desc')
}

export function draw(el, rows) {
  const f = frame(el, { height: 500, margin: { top: 28, left: 30, right: 6, bottom: 24 } }), gapX = f.w < 500 ? 10 : 22, gapY = 34, across = 3
  const down = Math.ceil(PANELS / across)
  const w = (f.w - gapX * (across - 1)) / across, h = (f.h - gapY * (down - 1)) / down, last = d3.max(rows, (d) => d.rolling.length)
  const x = d3.scaleLinear([1, last], [0, w]), y = d3.scaleLinear([0, d3.max(rows, (d) => d3.max(d.rolling))], [h, 0]).nice(4)
  const line = d3.line((v, i) => x(i + 1), (v) => y(v)), context = rows.map((d) => line(d.rolling)).join('')

  f.g.append('text').attr('class', 'axis-label').attr('x', -f.margin.left + 2).attr('y', -14).text('Notes per match, average of the last 3')
  rows.slice(0, PANELS).forEach((d, i) => {
    const col = i % across, row = Math.floor(i / across), g = f.g.append('g').attr('transform', `translate(${col * (w + gapX)},${row * (h + gapY)})`)
    const box = { w, h, g, margin: f.margin }
    yAxis(box, y, { ticks: 4, format: col ? () => '' : undefined })
    xAxis(box, x, { values: [1, last], format: row === down - 1 ? (v) => (w < 150 ? v : `match ${v}`) : () => '' }).selectAll('.tick text')
      .attr('text-anchor', (v) => (v === 1 ? 'start' : 'end'))
    g.append('path').attr('d', context).attr('fill', 'none').attr('stroke', C.muted).attr('stroke-width', 0.75).attr('opacity', 0.4)
    g.append('path').attr('d', line(d.rolling)).attr('fill', 'none').attr('stroke', C.surface).attr('stroke-width', 5)
    g.append('path').attr('d', line(d.rolling)).attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 2.5).attr('stroke-linejoin', 'round')
    g.append('circle').attr('cx', x(d.rolling.length)).attr('cy', y(d.rolling.at(-1))).attr('r', 4).attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 1.5)
    g.append('text').attr('class', 'strong halo').attr('x', 4).attr('y', 9).style('font-size', '13px').text(d.team)
    g.append('text').attr('class', 'halo').attr('x', 4).attr('y', 23).text(`${fmt.signed(d.gain)} notes`)
    tip(g.append('rect').datum(d).attr('width', w).attr('height', h).attr('fill', 'transparent'),
      () => ({ title: `Team ${d.team}`, rows: [['First half', `${fmt.one(d.first)} notes`], ['Second half', `${fmt.one(d.second)} notes`], ['Each match', d.notes.join(' ')]] }))
  })
}

export function takeaway(rows) {
  const [best] = rows, steady = rows.filter((d) => Math.abs(d.gain) < 3).length
  return `${best.team} grew the most, from ${fmt.one(best.first)} notes a match in its first half to ${fmt.one(best.second)} in its second. That is rare: ${steady} of ${rows.length} robots changed by less than 3 notes, and the average change was ${fmt.signed(mean(rows.map((d) => d.gain)))}.`
}
