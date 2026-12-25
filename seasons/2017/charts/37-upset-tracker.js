import { d3, frame, xAxis, legend, refLine, tip, textWidth, C, fmt } from '../../../lib/vault.js'
import { sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2017-37',
  title: 'Which results surprised the model?',
  question: 'How often did the alliance win that was not supposed to?',
  form: 'Upset tracker',
  family: 'prediction',
  data: 'matches.csv',
  scope: 'Israel district championship 2017, 98 decided matches',
  shape: '[{ match, level, winner: [team, team, team], chance, score, against }] one row per match, biggest upset first',
  read: 'Each dot is a match, placed by the chance the rating model gave the winner before it started. Dots stack up in steps of 5%. Everything left of the 50% line is an upset: the winner was the underdog. Tied matches are left out.',
  adapt: 'Works for any forecast you can check later. Give each match the chance its real winner had.',
}

const EVENT = '2017iscmp', STEP = 0.05, NAMED = 3
const LEVELS = { qm: 'Qualification', qf: 'Quarterfinal', sf: 'Semifinal', f: 'Final' }

export function prepare({ matches }) {
  return sortBy(matches.filter((m) => m.event === EVENT && m.result === 'W').map((m) => ({
    match: m.match, level: m.level, name: `${LEVELS[m.level]} ${m.level === 'qm' || m.level === 'f' ? m.num : `${m.set}, match ${m.num}`}`,
    winner: [m.team1, m.team2, m.team3], chance: m.win_prob, score: m.score, against: m.opp_score,
  })), 'chance')
}

export function draw(el, rows) {
  const width = el.clientWidth || 720, phone = width < 500, steps = Math.round(1 / STEP)
  const cell = (width - 28) / steps, r = Math.min(9, cell / 2 - 1), pile = Array(steps).fill(0)
  const dots = rows.map((d) => { const column = Math.min(steps - 1, Math.floor(d.chance / STEP + 1e-9)); return { ...d, column, place: pile[column]++ } })
  const lift = 2 * r + 2, top = NAMED * 17 + 26
  const f = frame(el, { height: top + d3.max(pile) * lift + 60, margin: { top, left: 14, right: 14, bottom: 48 } })
  const x = d3.scaleLinear([0, 1], [0, f.w]), cx = (d) => x((d.column + 0.5) * STEP), cy = (d) => f.h - 5 - r - d.place * lift, upset = (d) => d.chance < 0.5
  const upsets = rows.filter(upset).length

  legend(f, [{ label: `Upset (${upsets})`, color: C.s2, shape: 'dot' }, { label: `Favorite won (${rows.length - upsets})`, color: C.muted, shape: 'dot' }])
  xAxis(f, x, { label: 'Chance the model gave the winner', format: fmt.pct, ticks: phone ? 4 : 10 })
  refLine(f, { x: 0.5, scale: x, label: phone ? '' : 'coin flip', anchor: 'start' })
  const marks = f.g.append('g').selectAll('circle').data(dots).join('circle').attr('cx', cx).attr('cy', cy).attr('r', r).attr('fill', (d) => (upset(d) ? C.s2 : C.muted))
  tip(marks, (d) => ({ title: d.name, rows: [['Winner', d.winner.join(', ')], ['Chance before', fmt.pct(d.chance)], ['Score', `${d.score} to ${d.against}`]] }))

  // names for the biggest upsets, each on its own line with a leader down to its dot
  const biggest = dots.slice(0, NAMED), above = (d) => biggest.filter((b) => b.column === d.column && b.place > d.place).length
  const named = biggest.map((d, i) => ({ ...d, x: cx(d) - above(d) * r * 0.6, at: i * 17 - top + 14 }))   // step aside for a named dot higher in the pile
  const notes = f.g.append('g').style('pointer-events', 'none').selectAll('g').data(named).join('g')
  notes.append('path').attr('fill', 'none').attr('stroke', C.ink2).attr('d', (d) => `M${d.x},${cy(d)}V${d.at - 4}H${x(0.13)}`)
  notes.append('circle').attr('cx', (d) => d.x).attr('cy', cy).attr('r', 2).attr('fill', C.ink)
  notes.append('text').attr('class', 'halo').attr('x', x(0.13) + 5).attr('y', (d) => d.at).style('font-weight', 500)
    .text((d) => { const long = `${d.name}: ${d.winner.join(', ')} won with a ${fmt.pct(d.chance)} chance`; return textWidth(long, 11, 500) < f.w - x(0.13) - 8 ? long : `${d.name}: ${d.winner.join(', ')} (${fmt.pct(d.chance)})` })
}

export function takeaway(rows) {
  const upsets = rows.filter((d) => d.chance < 0.5).length, expected = d3.sum(rows, (d) => Math.min(d.chance, 1 - d.chance)), top = rows[0]
  const verdict = upsets > expected * 1.2 ? 'so it was too sure of itself here' : upsets < expected * 0.8 ? 'so it did better than it promised' : 'so its chances were about right'
  return `${upsets} of ${rows.length} matches were upsets. By the model’s own chances there should have been about ${fmt.int(expected)}, ${verdict}. The biggest: ${top.winner.join(', ')} won ${top.name.toLowerCase()} with a ${fmt.pct(top.chance)} chance.`
}
