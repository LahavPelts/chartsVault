import { d3, frame, xAxis, yAxis, refLine, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { mean, sd } from '../../../lib/stats.js'

export const meta = {
  id: '2024-19',
  title: 'How far off are our counts?',
  question: 'Do scouts count the same number of notes as the official score, and does it get worse in busy matches?',
  form: 'Bland-Altman plot',
  family: 'quality',
  data: ['scouting_wildstang.csv', 'official_breakdowns_wildstang.csv'],
  scope: 'Central Illinois and Midwest regionals 2024, alliances where all three robots were scouted',
  shape: '[{ event, match, alliance, scouted, official, middle, gap }] one row per alliance in one match',
  read: 'Each dot is an alliance in one match; a bigger dot means several alliances share the spot. Across: how many notes it scored. Up: scouted minus official, so 0 is a perfect count and a dot below 0 means the scouts missed notes. Outside the two dashed limits you should only find about 1 match in 20.',
  adapt: 'Works for anything you count twice: scouts and official, two scouts, camera and eye. Return scouted and official in prepare().',
}

const SCOUTED = ['auto_speaker_made', 'auto_amp_made', 'tele_speaker_made', 'tele_amp_made']
const OFFICIAL = ['auto_speaker_notes', 'auto_amp_notes', 'tele_speaker_notes_plain', 'tele_speaker_notes_amplified', 'tele_amp_notes']
const total = (row, columns) => d3.sum(columns, (c) => row[c])
const limits = (rows) => { const gaps = rows.map((d) => d.gap), m = mean(gaps), s = 1.96 * sd(gaps); return { mean: m, low: m - s, high: m + s } }

export function prepare({ scouting_wildstang, official_breakdowns_wildstang }) {
  const key = (r) => `${r.event} ${r.match} ${r.alliance}`, scouts = groupBy(scouting_wildstang.filter((r) => !r.set_aside_by_team), key)
  return official_breakdowns_wildstang.filter((o) => scouts.get(key(o))?.length === 3).map((o) => {
    const scouted = d3.sum(scouts.get(key(o)), (r) => total(r, SCOUTED)), official = total(o, OFFICIAL)
    return { event: o.event, match: o.match, alliance: o.alliance, scouted, official, middle: (scouted + official) / 2, gap: scouted - official }
  })
}

export function draw(el, rows) {
  const phone = (el.clientWidth || 720) < 500, f = frame(el, { height: 400, margin: { top: 26, right: phone ? 14 : 118 } })
  const { mean: m, low, high } = limits(rows), most = d3.max(rows, (d) => Math.abs(d.gap)) + 0.8
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.middle)], [0, f.w]).nice(), y = d3.scaleLinear([-most, most], [f.h, 0])
  const spots = sortBy([...groupBy(rows, (d) => `${d.middle}/${d.gap}`).values()].map((g) => ({ ...g[0], matches: g })), (d) => d.matches.length, 'desc')
  const r = d3.scaleSqrt([1, d3.max(spots, (d) => d.matches.length)], phone ? [3.5, 8] : [4.5, 11]), inside = (d) => d.gap >= low && d.gap <= high

  f.g.append('rect').attr('width', f.w).attr('y', y(high)).attr('height', y(low) - y(high)).attr('fill', C.faint)
  legend(f, [{ label: 'Inside the limits', color: C.s1, shape: 'dot' }, { label: 'Outside', color: C.s2, shape: 'dot' }])
  xAxis(f, x, { label: 'Notes by the alliance, average of both counts' })
  yAxis(f, y, { label: 'Scouted minus official notes', format: (v) => fmt.signed(v, 0) })
  f.g.append('line').attr('x2', f.w).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', C.ink2)
  for (const [value, name] of [[high, '95% limit'], [m, 'average'], [low, '95% limit']]) {
    refLine(f, { y: value, scale: y })
    if (!phone) f.g.append('text').attr('x', f.w + 8).attr('y', y(value) + 4).text(`${name} ${fmt.signed(value)}`)
  }
  if (phone) f.g.append('text').attr('class', 'soft').attr('x', f.w).attr('y', 8).attr('text-anchor', 'end')
    .text(`Average ${fmt.signed(m)}, limits ${fmt.signed(low)} and ${fmt.signed(high)}`)
  const marks = f.g.append('g').selectAll('circle').data(spots).join('circle')
    .attr('cx', (d) => x(d.middle)).attr('cy', (d) => y(d.gap)).attr('r', (d) => r(d.matches.length))
    .attr('fill', (d) => (inside(d) ? C.s1 : C.s2)).attr('fill-opacity', 0.75).attr('stroke', C.surface).attr('stroke-width', 1.5)
  tip(marks, (d) => ({
    title: d.matches.length > 1 ? `${d.matches.length} alliances` : `${d.match}, ${d.alliance} alliance`,
    rows: [['Scouted notes', d.scouted], ['Official notes', d.official], ['Difference', fmt.signed(d.gap, 0)]],
  }))
}

export function takeaway(rows) {
  const { mean: m } = limits(rows), close = rows.filter((d) => Math.abs(d.gap) <= 2).length, half = d3.median(rows, (d) => d.official)
  const error = (busy) => fmt.one(mean(rows.filter((d) => d.official > half === busy).map((d) => Math.abs(d.gap))))
  return `Scouts were within 2 notes for ${fmt.pct(close / rows.length)} of ${rows.length} alliances, but they ${m < 0 ? 'missed' : 'added'} ${fmt.one(Math.abs(m))} notes on average. A count was off by ${error(true)} notes when the alliance scored more than ${half}, and by ${error(false)} otherwise.`
}
