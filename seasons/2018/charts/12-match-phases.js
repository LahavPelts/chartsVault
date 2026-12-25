import { d3, frame, xAxis, tip, C, cat, fmt } from '../../../lib/vault.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2018-12',
  title: 'What can you do at each moment of the match?',
  question: 'When does each scoring action count, and how many points does it bring?',
  form: 'Match phase chart',
  family: 'time',
  data: 'matches.csv',
  scope: 'Carson division 2018, average of 261 alliance scores, official data',
  shape: '[{ action, phase, from, to, rule, points }] one row per bar, times in seconds',
  read: 'A bar runs for as long as that action can score. The bold number is the average an alliance earned from it in one match. The endgame is the last 30 seconds of teleop, not extra time.',
  adapt: 'The clock comes from season.json. List next season’s actions in ACTIONS with their phase, rule and points.',
}

const EVENT = '2018cars'
const ACTIONS = [
  ['Cross the auto line', 'Auto', '5 points per robot', (m) => m.auto_run_points],
  ['Own your switch', 'Auto', '2 points a second', (m) => 2 * m.auto_switch_secs],
  ['Own your switch', 'Teleop', '1 point a second', (m) => m.teleop_switch_secs],
  ['Own the scale', 'Auto', '2 points a second', (m) => 2 * m.auto_scale_secs],
  ['Own the scale', 'Teleop', '1 point a second', (m) => m.teleop_scale_secs],
  ['Fill the vault', 'Teleop', '5 points per cube', (m) => m.vault_points],
  ['Climb or park', 'Endgame', '30 points a climb, 5 to park', (m) => m.endgame],
]

export function prepare({ matches }, season) {
  const { autoSec, endgameSec, totalSec } = season.timing
  const SPAN = { Auto: [0, autoSec], Teleop: [autoSec, totalSec], Endgame: [totalSec - endgameSec, totalSec] }
  const played = matches.filter((m) => m.event === EVENT && m.vault_points !== null)
  return ACTIONS.map(([action, phase, rule, points]) => ({ action, phase, from: SPAN[phase][0], to: SPAN[phase][1], rule, points: mean(played.map(points)) }))
}

export function draw(el, rows) {
  const actions = [...new Set(rows.map((d) => d.action))], phases = [...new Set(rows.map((d) => d.phase))], color = cat(phases)
  const f = frame(el, { height: actions.length * 58 + 78, margin: { top: 34, right: 12, left: 6 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.to)], [0, f.w]), y = d3.scaleBand(actions, [0, f.h]), thick = 24
  const times = d3.sort(new Set(rows.flatMap((d) => [d.from, d.to])))

  xAxis(f, x, { label: 'Seconds since the start', values: times, grid: true })
  const heads = phases.map((phase) => { const d = rows.find((r) => r.phase === phase); return { phase, x: x(d.from), w: x(d.to) - x(d.from) } })
  f.g.append('rect').attr('x', heads.at(-1).x).attr('y', -22).attr('width', heads.at(-1).w).attr('height', f.h + 22).attr('fill', C.faint).lower()
  f.g.append('g').selectAll('text').data(heads).join('text').attr('class', 'strong').attr('x', (d) => d.x + 4).attr('y', -9).text((d) => d.phase)

  // the name stands where its first bar begins, or ends with the bar when there is no room to the right
  const label = f.g.append('g').selectAll('text').data(actions.map((action) => { const bars = rows.filter((d) => d.action === action), late = x(bars[0].from) > f.w / 2; return { action, bars, late } })).join('text')
    .attr('class', 'halo').attr('x', (d) => (d.late ? f.w - 2 : x(d.bars[0].from) + 4)).attr('y', (d) => y(d.action) + 17).attr('text-anchor', (d) => (d.late ? 'end' : 'start'))
  label.append('tspan').style('font-weight', 600).text((d) => d.action)
  label.append('tspan').attr('dx', 6).style('fill', C.ink2).text((d) => d.bars.map((b) => b.rule).join(', then '))
  const marks = f.g.append('g').selectAll('rect').data(rows).join('rect').attr('rx', 3)
    .attr('x', (d) => x(d.from) + 1).attr('y', (d) => y(d.action) + 24).attr('width', (d) => x(d.to) - x(d.from) - 2).attr('height', thick).attr('fill', (d) => color(d.phase))
  tip(marks, (d) => ({ title: `${d.action} (${d.phase.toLowerCase()})`, rows: [['Scores', d.rule], ['Average points', fmt.one(d.points), color(d.phase)], ['From second', d.from], ['To second', d.to]] }))

  const on = f.g.append('g').style('pointer-events', 'none').selectAll('text').data(rows).join('text').attr('y', (d) => y(d.action) + 41)
    .attr('x', (d) => x(d.from) + (d.phase === 'Teleop' ? 10 : (x(d.to) - x(d.from)) / 2)).attr('text-anchor', (d) => (d.phase === 'Teleop' ? 'start' : 'middle')).style('fill', (d) => (d.phase === 'Endgame' ? 'var(--on-hi)' : 'var(--on-light)'))
  on.append('tspan').style('font-weight', 700).style('font-size', '14px').text((d) => fmt.int(d.points))
  on.filter((d) => d === rows.find((r) => r.phase === 'Teleop')).append('tspan').attr('dx', 6).text('points in an average match')
}

export function takeaway(rows) {
  const end = rows.find((d) => d.phase === 'Endgame'), auto = d3.sum(rows.filter((d) => d.phase === 'Auto'), (d) => d.points), best = d3.greatest(rows, (d) => d.points), seconds = (d) => d.to - d.from
  return `“${end.action}” brings ${fmt.int(end.points)} points in the last ${seconds(end)} seconds, ${fmt.one(end.points / seconds(end))} for every second. “${best.action}” in ${best.phase.toLowerCase()} brings the most, ${fmt.int(best.points)}, but takes ${seconds(best)} seconds. Auto adds ${fmt.int(auto)} in total.`
}
