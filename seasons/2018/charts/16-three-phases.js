import { d3, frame, xAxis, yAxis, legend, tip, cat, C, fmt } from '../../../lib/vault.js'
import { top } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2018-16',
  title: 'Who is strong in which phase?',
  question: 'Is each top robot strong in autonomous, in driver control, or in the endgame?',
  form: 'Grouped lollipops',
  family: 'comparison',
  data: 'teams.csv',
  scope: 'Israel district event 1, 2018, the 10 highest-rated of 34 robots',
  shape: '[{ team, name, phase, points, average, times }] one row per robot and phase, best robot first',
  read: 'Every robot has three stems, one per phase. They start at 1, the average robot of the event. A dot at 2 means twice the points of the average robot in that phase. Points come from official ratings (EPA, the points a robot adds per match).',
  adapt: 'Change EVENT and SHOW. Any set of three or four numbers per robot works, because each one is compared with its own average.',
}

const EVENT = '2018isde1', SHOW = 10
const PHASES = { 'Autonomous': 'auto_epa', 'Driver control': 'teleop_epa', 'Endgame': 'endgame_epa' }

export function prepare({ teams }) {
  const at = teams.filter((t) => t.event === EVENT)
  return top(at, SHOW, 'epa').flatMap((t) => Object.entries(PHASES).map(([phase, column]) => {
    const average = mean(at.map((r) => r[column]))
    return { team: t.team, name: t.name, phase, points: t[column], average, times: t[column] / average }
  }))
}

export function draw(el, rows) {
  const teams = [...new Set(rows.map((d) => d.team))], phases = [...new Set(rows.map((d) => d.phase))], color = cat(phases)
  const f = frame(el, { height: 40 + teams.length * 44 + 44, margin: { top: 26, left: 46, right: 26 } })
  const x = d3.scaleLinear([Math.min(0.9, d3.min(rows, (d) => d.times)) - 0.08, d3.max(rows, (d) => d.times) + 0.08], [0, f.w])
  const y = d3.scaleBand(teams, [0, f.h]), lane = d3.scalePoint(phases, [y.bandwidth() * 0.22, y.bandwidth() * 0.78])
  const at = (d) => y(d.team) + lane(d.phase)

  legend(f, phases.map((p) => ({ label: p, color: color(p), shape: 'dot' })))
  xAxis(f, x, { label: 'Times the average robot in that phase', grid: true, ticks: 5, format: (v) => `${v}×` })
  yAxis(f, y)
  f.g.append('g').selectAll('line').data(teams.slice(1)).join('line').attr('x1', -f.margin.left).attr('x2', f.w).attr('y1', y).attr('y2', y).attr('stroke', C.grid)
  f.g.append('line').attr('x1', x(1)).attr('x2', x(1)).attr('y1', -6).attr('y2', f.h).attr('stroke', C.ink2).attr('stroke-width', 1.5)
  f.g.append('text').attr('class', 'soft').attr('x', x(1)).attr('y', -12).attr('text-anchor', 'middle').text('average robot')

  f.g.append('g').attr('stroke-width', 2).selectAll('line').data(rows).join('line')
    .attr('x1', x(1)).attr('x2', (d) => x(d.times)).attr('y1', at).attr('y2', at).attr('stroke', (d) => color(d.phase))
  const dots = f.g.append('g').selectAll('circle').data(rows).join('circle')
    .attr('cx', (d) => x(d.times)).attr('cy', at).attr('r', 5.5).attr('fill', (d) => color(d.phase)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  const best = phases.map((p) => d3.greatest(rows.filter((d) => d.phase === p), (d) => d.times))
  f.g.append('g').selectAll('text').data(best).join('text').attr('class', 'strong halo')
    .attr('x', (d) => x(d.times) + 9).attr('y', (d) => at(d) + 4).text((d) => `${fmt.one(d.times)}×`)
  tip(dots, (d) => ({ title: `${d.team} ${d.name}`, rows: [[d.phase, `${fmt.one(d.points)} points`, color(d.phase)], ['Average robot', `${fmt.one(d.average)} points`], ['Compared', `${fmt.two(d.times)} times`]] }))
}

export function takeaway(rows) {
  const phases = [...new Set(rows.map((d) => d.phase))], teams = new Set(rows.map((d) => d.team)).size
  const best = d3.greatest(rows, (d) => d.times), spread = (p) => d3.extent(rows.filter((d) => d.phase === p), (d) => d.times)
  const widest = d3.greatest(phases, (p) => spread(p)[1] - spread(p)[0]), [lo, hi] = spread(widest)
  return `In ${best.phase === 'Endgame' ? 'the ' : ''}${best.phase.toLowerCase()}, ${best.team} scores ${fmt.one(best.times)} times as much as the average robot. ${widest} separates these ${teams} robots most: from ${fmt.one(lo)} to ${fmt.one(hi)} times the average.`
}
