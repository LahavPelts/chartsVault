import { d3, frame, xAxis, yAxis, legend, bar, tip, roomFor, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy, uniqueBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2024-07',
  title: 'How much better than a robot you can always get?',
  question: 'How many extra notes does each robot bring compared with one that is still free after the draft?',
  form: 'Value above replacement',
  family: 'ranking',
  data: ['scouting_wildstang.csv', 'teams.csv'],
  scope: 'Central Illinois Regional 2024, the 15 best of 38 robots, qualification matches, scouted by people',
  shape: '[{ team, name, notes, level, extra }] one row per robot, best first; level = the replacement robot',
  read: 'Eight alliances take three robots each, so 24 robots are picked. The 25th best scorer is the replacement: about what you still get when everyone has chosen. Only the coloured part of a bar is worth fighting for. Notes are all notes scored, auto included.',
  adapt: 'Change PICKED to the number of robots chosen at your event. Any value per match works instead of notes.',
}

const EVENT = '2024ilpe'
const PICKED = 24
const SHOW = 15

export function prepare({ scouting_wildstang, teams }) {
  const names = new Map(uniqueBy(teams, 'team').map((t) => [t.team, t.name]))
  const robots = [...groupBy(scouting_wildstang.filter((r) => r.event === EVENT && !r.set_aside_by_team), 'team')]
    .map(([team, g]) => ({ team, name: names.get(team), notes: mean(g.map((r) => r.auto_speaker_made + r.auto_amp_made + r.tele_speaker_made + r.tele_amp_made)) }))
  const ranked = sortBy(robots, 'notes', 'desc'), level = ranked[PICKED].notes
  return ranked.slice(0, SHOW).map((d) => ({ ...d, level, extra: d.notes - level }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 26 + rows.length * 25 + 44, margin: { top: 22, left: roomFor(rows.map((d) => d.team)), right: 44 } })
  const level = rows[0].level, x = d3.scaleLinear([0, rows[0].notes], [0, f.w]).nice(), y = d3.scaleBand(rows.map((d) => d.team), [0, f.h]).padding(0.28)

  legend(f, [{ label: 'Extra notes', color: C.s1 }, { label: 'What a replacement robot scores too', color: C.muted }])
  xAxis(f, x, { label: 'Notes per match', grid: true })
  yAxis(f, y)
  f.g.append('g').selectAll('rect').data(rows).join('rect').attr('y', (d) => y(d.team)).attr('width', x(level) - 1).attr('height', y.bandwidth()).attr('fill', C.muted)
  const bars = f.g.append('g').selectAll('path').data(rows).join('path').attr('fill', C.s1)
    .attr('d', (d) => bar(x(level) + 1, y(d.team), Math.max(0, x(d.notes) - x(level) - 1), y.bandwidth()))
  f.g.append('line').attr('class', 'ref').attr('x1', x(level)).attr('x2', x(level)).attr('y1', -4).attr('y2', f.h)
  f.g.append('text').attr('class', 'soft').attr('x', x(level)).attr('y', -9).attr('text-anchor', 'middle').text(`replacement: ${fmt.one(level)}`)
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong').attr('x', (d) => x(d.notes) + 6).attr('y', (d) => y(d.team) + y.bandwidth() / 2 + 4).text((d) => fmt.signed(d.extra))
  tip(bars, (d) => ({ title: `${d.team} ${d.name}`, rows: [['Notes per match', fmt.one(d.notes)], ['Above replacement', fmt.signed(d.extra), C.s1]] }))
}

export function takeaway(rows) {
  const first = rows[0], tenth = rows[Math.min(9, rows.length - 1)]
  return `${first.team} brings ${fmt.one(first.extra)} notes a match that a replacement robot would not. By place ${rows.indexOf(tenth) + 1} the extra is down to ${fmt.one(tenth.extra)}, so an early pick is worth about ${fmt.one(first.extra / tenth.extra)} times as much as a middle one.`
}
