import { d3, frame, legend, tip, seq, C, fmt } from '../../../lib/vault.js'
import { groupBy, top, sortBy } from '../../../lib/data.js'
import { mean, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2020-03',
  title: 'Do the best shooters also climb?',
  question: 'How often do the robots that score most power cells also hang from the bar at the end?',
  form: 'Radial bar chart',
  family: 'comparison',
  data: 'scouting_6328_chezy2021.csv',
  scope: 'Chezy Champs, an off-season event in October 2021 with the 2020 game: 65 qualification matches, the 8 robots that scored most power cells',
  shape: '[{ team, climbs, matches, share, cells }] one row per robot, most climbs first',
  read: 'Every ring is a robot. It starts at the top and runs clockwise; the empty end of a ring is what is missing to a climb in every match. Compare how far around each ring goes, not how long it is: outer rings are longer for the same number. That is why straight bars are easier to compare, and this form is best for a poster.',
  adapt: 'Works for any share from 0 to 100%. Eight rings are the limit. Change the yes or no column in prepare().',
}

const SHOW = 8
const FULL = 1.5 * Math.PI   // 100% is three quarters of the circle, which leaves a corner for the names

export function prepare({ scouting_6328_chezy2021: scouting }) {
  const robots = [...groupBy(scouting, 'team')].map(([team, g]) => {
    const climbs = sum(g.map((r) => r.climbed))
    return { team, climbs, matches: g.length, share: climbs / g.length, cells: mean(g.map((r) => r.cells)) }
  })
  return sortBy(top(robots, SHOW, 'cells'), 'share', 'desc')
}

export function draw(el, rows) {
  const size = Math.min(el.clientWidth || 720, 500), f = frame(el, { height: size, margin: { top: 0, right: 0, bottom: 0, left: 0 } })
  legend(f, [{ label: 'Climbed most often', color: C.s2 }, { label: 'Other top shooters', color: seq([0, 1])(0.6) }, { label: 'Matches without a climb', color: C.faint }])
  const outer = size / 2 - 22, band = d3.scaleBand(d3.range(rows.length), [outer, outer * 0.26]).padding(0.26)
  const angle = d3.scaleLinear([0, 1], [0, FULL]), color = (d) => (d.share === rows[0].share ? C.s2 : seq([0, 1])(0.6))
  const arc = (i, from, to) => d3.arc()({ innerRadius: band(i), outerRadius: band(i) + band.bandwidth(), startAngle: angle(from), endAngle: angle(to), cornerRadius: 0 })
  const g = f.g.append('g').attr('transform', `translate(${f.w / 2},${size / 2})`)

  g.append('g').attr('fill', C.faint).selectAll('path').data(rows).join('path').attr('d', (d, i) => arc(i, 0, 1))
  const marks = g.append('g').selectAll('path').data(rows).join('path').attr('d', (d, i) => arc(i, 0, d.share)).attr('fill', color)
  tip(marks, (d) => ({ title: d.team, rows: [['Climbed', `${d.climbs} of ${d.matches} matches`, color(d)], ['Power cells per match', fmt.one(d.cells)]] }))

  const spokes = g.append('g').selectAll('g').data([0.25, 0.5, 0.75, 1]).join('g')
  const at = (p, r) => [Math.sin(angle(p)) * r, -Math.cos(angle(p)) * r]
  spokes.append('line').attr('stroke', C.surface).attr('stroke-width', 1.5).attr('x1', (p) => at(p, outer * 0.24)[0]).attr('y1', (p) => at(p, outer * 0.24)[1]).attr('x2', (p) => at(p, outer + 4)[0]).attr('y2', (p) => at(p, outer + 4)[1])
  spokes.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('x', (p) => (p === 1 ? 8 - outer : at(p, outer + 14)[0])).attr('y', (p) => (p === 1 ? -8 : at(p, outer + 14)[1] + 4)).text((p) => fmt.pct(p))

  const column = (right, cls, text) => g.append('g').style('pointer-events', 'none').selectAll('text').data(rows).join('text').attr('class', cls)
    .attr('text-anchor', 'end').attr('x', -right).attr('y', (d, i) => -band(i) - band.bandwidth() / 2 + 4).text(text)
  column(8, 'soft', (d) => `${d.climbs} of ${d.matches}`)
  column(58, 'strong', (d) => d.team)
}

export function takeaway(rows) {
  const shooter = d3.greatest(rows, (d) => d.cells), lead = rows[0], often = rows.filter((d) => d.share >= 0.9).length
  const both = shooter.share === lead.share ? `${shooter.team} is the best shooter and nobody here climbs more often: ${shooter.climbs} of ${shooter.matches} matches.`
    : `The best shooter, ${shooter.team}, climbed in ${shooter.climbs} of ${shooter.matches} matches. ${lead.team} did it in ${lead.climbs} of ${lead.matches}.`
  return `${both} Of these ${rows.length} top shooters, ${often} climbed at least 90% of the time, so check shooting and climbing separately.`
}
