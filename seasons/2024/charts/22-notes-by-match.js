import { d3, frame, xAxis, yAxis, refLine, legend, bar, tip, cat, fmt } from '../../../lib/vault.js'
import { sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2024-22',
  title: 'How did this robot score in each match?',
  question: 'Where did one strong robot score its notes, match by match, and was it always the same way?',
  form: 'Stacked columns by match',
  family: 'time',
  data: 'scouting_wildstang.csv',
  scope: 'Team 1756 at the Central Illinois Regional 2024, the 10 scouted of its 11 qualification matches',
  shape: '[{ match, total, parts: { Amp: 5, ... } }] one row per match, in the order played',
  read: 'One column is one match. Its height is the number of teleop notes, and the blocks show where they went: into the amp, into the speaker from right in front of it, or into the speaker from further away. Counted by scouts, who miss about one note in 20.',
  adapt: 'Set TEAM and EVENT, and list next season’s scoring places in PARTS. If your scouts note when a robot stopped working, mark those matches on your own copy.',
}

const EVENT = '2024ilpe', TEAM = 1756
const PARTS = { 'Amp': 'tele_amp_made', 'Speaker, close': 'tele_subwoofer_made', 'Speaker, from range': 'tele_field_made' }

export function prepare({ scouting_wildstang }) {
  const played = scouting_wildstang.filter((r) => r.event === EVENT && r.team === TEAM && !r.set_aside_by_team)
  return sortBy(played, 'match_number').map((r) => {
    const parts = Object.fromEntries(Object.entries(PARTS).map(([name, column]) => [name, r[column]]))
    return { match: r.match, total: d3.sum(Object.values(parts)), parts }
  })
}

export function draw(el, rows) {
  const names = Object.keys(PARTS), color = cat(names), f = frame(el, { height: 380, margin: { top: 28, left: 34, right: 66 } })
  const x = d3.scaleBand(rows.map((d) => d.match), [0, f.w]).padding(0.3), y = d3.scaleLinear([0, d3.max(rows, (d) => d.total) * 1.07], [f.h, 0])
  const wide = Math.min(44, x.bandwidth()), left = (d) => x(d.match) + (x.bandwidth() - wide) / 2, average = d3.mean(rows, (d) => d.total)

  legend(f, names.map((n) => ({ label: n, color: color(n) })))
  xAxis(f, x, { label: 'Qualification matches in the order played', format: (m) => (f.w < 500 ? m.replace('qm', '') : m) })
  yAxis(f, y, { label: 'Teleop notes' })
  const blocks = rows.flatMap((d) => {
    const used = names.filter((n) => d.parts[n] > 0)
    let at = 0
    return used.map((part, i) => { const from = at; at += d.parts[part]; return { ...d, part, from, to: at, end: i === used.length - 1 } })
  })
  const marks = f.g.append('g').selectAll('path').data(blocks).join('path').attr('fill', (b) => color(b.part))
    .attr('d', (b) => bar(left(b), y(b.to) + (b.end ? 0 : 1), wide, y(b.from) - y(b.to) - (b.end ? 1 : 2), 'up', b.end ? 3 : 0))
  refLine(f, { y: average, scale: y })
  f.g.append('text').attr('class', 'soft').attr('x', f.w + 6).attr('y', y(average) - 3).text('average').clone().attr('y', y(average) + 11).text(fmt.one(average))
  const lift = (d) => (Math.abs(y(d.total) - 10 - y(average)) < 9 ? 18 : 6)   // keeps totals off the average line
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong halo').attr('x', (d) => left(d) + wide / 2).attr('y', (d) => y(d.total) - lift(d))
    .attr('text-anchor', 'middle').text((d) => d.total)
  tip(marks, (b) => ({ title: `${TEAM} in ${b.match}`, rows: names.map((n) => [n, b.parts[n], color(n)]).concat([['Total', b.total]]) }))
}

export function takeaway(rows) {
  const best = d3.greatest(rows, (d) => d.total), amp = rows.filter((d) => d.parts.Amp > 0), all = d3.sum(rows, (d) => d.total)
  const ampRange = d3.extent(rows, (d) => d.parts.Amp)
  const usedClose = rows.filter((d) => d.parts['Speaker, close'] > 0).length
  return `${TEAM} used the amp in ${amp.length} of ${rows.length} scouted matches, from ${ampRange[0]} to ${ampRange[1]} notes, for ${fmt.pct(d3.sum(rows, (d) => d.parts.Amp) / all)} of its total. It shot from close up in only ${usedClose}, and in its best match (${best.match}) scored ${best.total}.`
}
