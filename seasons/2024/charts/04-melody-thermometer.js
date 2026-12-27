import { d3, frame, yAxis, legend, tip, C, inkOn, cased } from '../../../lib/vault.js'

export const meta = {
  id: '2024-04',
  title: 'How close did 111 get to the melody bonus?',
  question: 'In which matches did the alliance score enough notes for the extra ranking point, and how many were missing?',
  form: 'Thermometer chart',
  family: 'composition',
  data: 'official_breakdowns_wildstang.csv',
  scope: 'Central Illinois Regional 2024, team 111, the 9 matches among qualifications 1 to 54, official counts',
  shape: '[{ match, notes, target, auto, speaker, amp }] one row per match, in order',
  read: 'Each thermometer is one match and fills up with the notes of the whole alliance. The line across the tube is the target: 18 notes, or only 15 when both alliances worked together early in the match (called coopertition). The number in the bulb is the count; the scale starts above it.',
  adapt: 'Any bonus with a target works. Change TEAM, and give each match its value and its target.',
}

const EVENT = '2024ilpe'
const TEAM = 111

export function prepare({ official_breakdowns_wildstang }) {
  return official_breakdowns_wildstang
    .filter((m) => m.event === EVENT && [m.team1, m.team2, m.team3].includes(TEAM))
    .sort((a, b) => a.match_number - b.match_number)
    .map((m) => ({
      match: m.match_number, notes: m.notes_for_melody, target: m.melody_threshold,
      auto: m.auto_speaker_notes + m.auto_amp_notes, speaker: m.tele_speaker_notes_plain + m.tele_speaker_notes_amplified, amp: m.tele_amp_notes,
    }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 420, margin: { top: 26, right: 6, bottom: 84, left: 34 } })
  const y = d3.scaleLinear([0, Math.max(d3.max(rows, (d) => d.notes), d3.max(rows, (d) => d.target)) + 2], [f.h, 0])
  const x = d3.scaleBand(rows.map((d) => d.match), [0, f.w]), tube = Math.min(22, x.bandwidth() * 0.46), R = tube * 0.85
  const wide = f.w > 500, color = (d) => (d.notes >= d.target ? C.s1 : C.s2), bulb = f.h + R * 0.9
  // tube and bulb as one outline: up the left side, round the top, down into the bulb
  const glass = (w, top) => { const r = w / 2, b = w * 0.82, dy = Math.sqrt(b * b - r * r); return `M${-r},${bulb - dy}V${top + r}A${r},${r} 0 0 1 ${r},${top + r}V${bulb - dy}A${b},${b} 0 1 1 ${-r},${bulb - dy}Z` }

  legend(f, [{ label: 'Bonus reached', color: C.s1 }, { label: 'Not enough notes', color: C.s2 }, { label: 'Notes needed', color: C.ink, shape: 'line' }])
  yAxis(f, y, { label: 'Notes scored by the alliance' })
  const g = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${x(d.match) + x.bandwidth() / 2},0)`)
  g.append('path').attr('d', glass(tube + 6, 3)).attr('fill', C.surface).attr('stroke', C.muted).attr('stroke-width', 1.5)
  g.append('circle').attr('cy', bulb).attr('r', R - 0.5).attr('fill', color)
  g.append('rect').attr('x', -tube / 2).attr('width', tube).attr('y', (d) => y(d.notes)).attr('height', (d) => bulb - y(d.notes)).attr('fill', color)
  cased(g.append('line').attr('x1', -tube / 2 - 8).attr('x2', tube / 2 + 8).attr('y1', (d) => y(d.target)).attr('y2', (d) => y(d.target)).attr('stroke', C.ink).attr('stroke-width', 2.5))
  g.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', bulb + 4.5).style('font-size', wide ? '14px' : '12px').style('fill', (d) => inkOn(color(d))).text((d) => d.notes)

  const say = (d) => (d.notes >= d.target ? 'reached' : wide ? `${d.target - d.notes} missing` : `−${d.target - d.notes}`)
  g.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', f.h + 52).text((d) => (wide || d.notes < d.target ? say(d) : 'yes'))
  g.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('y', f.h + 69).text((d) => (wide ? `match ${d.match}` : d.match))
  const hits = g.append('rect').attr('x', -x.bandwidth() / 2).attr('width', x.bandwidth()).attr('height', f.h + 72).attr('fill', 'transparent')
  tip(hits, (d) => ({ title: `Qualification ${d.match}`, rows: [['Notes scored', d.notes, color(d)], ['Notes needed', d.target], ['Auto', d.auto], ['Speaker, driving', d.speaker], ['Amp, driving', d.amp]] }))
}

export function takeaway(rows) {
  const hit = rows.filter((d) => d.notes >= d.target), miss = rows.filter((d) => d.notes < d.target), near = d3.least(miss, (d) => d.target - d.notes)
  const start = `The alliances of ${TEAM} reached the bonus in ${hit.length} of ${rows.length} matches.`
  if (!near) return start
  const short = near.target - near.notes
  return `${start} The closest miss was match ${near.match}: ${near.notes} notes, only ${short} short of ${near.target}. ${near.target > 15 && near.notes >= 15 ? 'With coopertition, 15 would have been enough.' : ''}`.trim()
}
