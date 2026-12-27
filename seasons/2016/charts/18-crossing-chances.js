import { d3, frame, yAxis, xAxis, legend, choose, memory, bar, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, countBy, dropMissing } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2016-18',
  title: 'How likely is each number of crossings?',
  question: 'How many crossings can we expect from this robot in its next match?',
  form: 'Probability columns',
  family: 'distribution',
  data: 'scouting_citrus1678.csv',
  scope: 'Hopper Division 2016, 75 robots, 9 or 10 matches each',
  shape: '[{ team, crossings, matches, chance, usual }] one row per robot and number of crossings, busiest robot first',
  read: 'A crossing means driving over a defense, and the same defense can be crossed again. Column height is the share of a robot’s matches with exactly that many crossings, so the columns add up to 100%. With 10 matches, one match is already 10%, so treat small differences as luck. The short lines are the shares for all robots together. Counted by scouts in the stands.',
  adapt: 'Pick any small count per match: cycles, climbs, notes. Set EVENT, and SHOW for how many robots are in the list.',
}

const EVENT = '2016hop'
const SHOW = 12   // the robots with the most crossings

export function prepare({ scouting_citrus1678 }) {
  const seen = dropMissing(scouting_citrus1678.filter((r) => r.event === EVENT), ['tele_cross_success'])
    .map((r) => ({ team: r.team, crossings: r.auto_cross_success + r.tele_cross_success }))
  const all = countBy(seen, 'crossings'), top = d3.max(seen, (r) => r.crossings)
  const robots = [...groupBy(seen, 'team')].map(([team, g]) => ({ team, n: g.length, mean: mean(g.map((r) => r.crossings)), counts: countBy(g, 'crossings') }))
  return d3.sort(robots, (a, b) => b.mean - a.mean || a.team - b.team).slice(0, SHOW).flatMap((r) => d3.range(top + 1).map((k) => (
    { team: r.team, crossings: k, matches: r.counts[k] ?? 0, chance: (r.counts[k] ?? 0) / r.n, usual: (all[k] ?? 0) / seen.length })))
}

export function draw(el, rows, ctx) {
  const teams = [...new Set(rows.map((d) => d.team))], state = memory(el, { team: teams[0] })
  const show = rows.filter((d) => d.team === state.team)
  const f = frame(el, { height: 380, margin: { top: 24, left: 44, right: 10 } })
  const x = d3.scaleBand(show.map((d) => d.crossings), [0, f.w]).padding(0.3)
  const y = d3.scaleLinear([0, d3.max(show, (d) => Math.max(d.chance, d.usual))], [f.h, 0]).nice()

  choose(f, { label: 'Robot', options: teams, value: state.team }, (team) => { state.team = team; draw(el, rows, ctx) })
  legend(f, [{ label: `Team ${state.team}`, color: C.s1 }, { label: 'All robots at the event', color: C.ink2, shape: 'line' }])
  xAxis(f, x, { label: 'Crossings in one match' })
  yAxis(f, y, { label: 'Chance', format: fmt.pct, ticks: 5 }).select('.axis-label').attr('y', -12)
  // a number sits on its column, unless the short line runs through that spot
  const top = (d) => { const gap = y(d.chance) - y(d.usual); return gap > 0 && gap < 24 ? y(d.usual) : y(d.chance) }
  const wide = Math.min(x.bandwidth(), 40), left = (d) => x(d.crossings) + (x.bandwidth() - wide) / 2
  f.g.append('g').selectAll('path').data(show.filter((d) => d.chance)).join('path').attr('d', (d) => bar(left(d), y(d.chance), wide, f.h - y(d.chance), 'up')).attr('fill', C.s1)
  f.g.append('g').selectAll('rect').data(show).join('rect').attr('x', (d) => left(d) - 5).attr('width', wide + 10).attr('y', (d) => y(d.usual) - 1.5).attr('height', 3).attr('fill', C.ink).attr('stroke', C.surface).attr('stroke-width', 1.5)
  f.g.append('g').selectAll('text').data(show.filter((d) => d.chance)).join('text').attr('class', 'strong halo').attr('text-anchor', 'middle')
    .attr('x', (d) => x(d.crossings) + x.bandwidth() / 2).attr('y', (d) => top(d) - 7).style('font-size', '12px').text((d) => fmt.pct(d.chance))
  const hits = f.g.append('g').selectAll('rect').data(show).join('rect').attr('x', (d) => x(d.crossings) - x.step() * 0.15).attr('width', x.step()).attr('height', f.h).attr('fill', 'transparent')
  tip(hits, (d) => ({ title: `${d.crossings} crossing${d.crossings === 1 ? '' : 's'}`, rows: [[`Team ${d.team}`, `${fmt.pct(d.chance)} (${d.matches} match${d.matches === 1 ? '' : 'es'})`, C.s1], ['All robots', fmt.pct(d.usual), C.ink2]] }))
}

export function takeaway(rows) {
  const best = rows.filter((d) => d.team === rows[0].team), needed = d3.max(d3.range(1, 20).filter((k) => atLeast(best, 'chance', k) >= 0.8))
  return `Team ${best[0].team} made ${needed} or more crossings in ${fmt.pct(atLeast(best, 'chance', needed))} of its matches. All robots together did that in ${fmt.pct(atLeast(best, 'usual', needed))} of theirs.`
}
const atLeast = (rows, key, k) => d3.sum(rows.filter((d) => d.crossings >= k), (d) => d[key])
