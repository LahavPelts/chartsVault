import { d3, frame, rampLegend, tip, seq, inkOn, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { mean, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2026-28',
  title: 'How much of the work does 254 do?',
  question: 'Does a top robot carry its alliance alone, or do its partners score too?',
  form: 'Contribution matrix',
  family: 'composition',
  data: ['scouting_3128.csv', 'matches.csv'],
  scope: 'Team 254 in the Curie division 2026, qualification matches in which all three robots were scouted',
  shape: '[{ match, fuel, result, own, second, third }] one row per match in playing order; own, second and third are shares of the alliance’s fuel',
  read: 'Each row is a match of the same robot, with new partners every time. The three cells are the shares of the alliance’s fuel: our robot first, then the partner that scored more, then the other partner. They add up to 100%. Darker (brighter in dark mode) means a bigger part of the work. The right side shows how much fuel the three scored together and if they won. A low share of our robot is good news when the total stays high: then the partners were strong. Fuel is estimated by scouts, shots times accuracy. Partners may also have passed or defended, which is not counted here.',
  adapt: 'Set TEAM and EVENT. Works for any count that adds up over the three robots, such as game pieces or cycles.',
}

const TEAM = 254, EVENT = '2026cur'
const COLUMNS = [['own', `Team ${TEAM}`], ['second', 'Stronger partner'], ['third', 'Other partner']]

export function prepare({ scouting_3128, matches }) {
  const sheets = groupBy(scouting_3128, (r) => `${r.match} ${r.team}`)
  const fuel = (r) => (r.auto_fuel_scored_est === null || r.tele_fuel_scored_est === null ? NaN : r.auto_fuel_scored_est + r.tele_fuel_scored_est)
  const own = matches.filter((m) => m.event === EVENT && m.level === 'qm' && [m.team1, m.team2, m.team3].includes(TEAM))
  return sortBy(own, 'time').flatMap((m) => {
    const scored = (team) => mean((sheets.get(`${m.match} ${team}`) ?? []).map(fuel))
    const partners = [m.team1, m.team2, m.team3].filter((t) => t !== TEAM).map(scored).sort((a, b) => b - a), all = [scored(TEAM), ...partners], total = d3.sum(all)
    return all.every(Number.isFinite) ? [{ match: m.match, fuel: total, result: m.result, own: all[0] / total, second: all[1] / total, third: all[2] / total }] : []
  })
}

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 500, step = 37
  const f = frame(el, { height: rows.length * step + 44, margin: { top: 40, right: wide ? 190 : 92, bottom: 4, left: wide ? 64 : 46 } })
  const x = d3.scaleBand(COLUMNS.map((c) => c[0]), [0, f.w]).paddingInner(0.02), y = (i) => i * step, color = seq([0, 1])
  rampLegend(f, color, { label: 'Share of the fuel', format: fmt.pct })

  const heads = f.g.append('g').selectAll('text').data(COLUMNS).join('text').attr('class', 'strong').attr('text-anchor', 'middle')
  heads.selectAll('tspan').data(([key, name]) => (wide ? [name] : name.split(' ')).map((text) => ({ key, text }))).join('tspan')
    .attr('x', (d) => x(d.key) + x.bandwidth() / 2).attr('y', (d, i, all) => -10 - (all.length - 1 - i) * 13).text((d) => d.text)
  const cells = rows.flatMap((d, i) => COLUMNS.map(([key, name]) => ({ ...d, i, key, name, share: d[key] })))
  const marks = f.g.append('g').selectAll('rect').data(cells).join('rect').attr('x', (d) => x(d.key)).attr('y', (d) => y(d.i)).attr('width', x.bandwidth())
    .attr('height', step - 3).attr('rx', 2).attr('fill', (d) => color(d.share))
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(cells).join('text').attr('text-anchor', 'middle').attr('x', (d) => x(d.key) + x.bandwidth() / 2)
    .attr('y', (d) => y(d.i) + step / 2 + 3)
    .style('font-size', '13px').style('font-weight', (d) => (d.key === 'own' ? 700 : 400)).style('fill', (d) => inkOn(color(d.share))).text((d) => fmt.pct(d.share))

  f.g.append('g').selectAll('text').data(rows).join('text').attr('x', -10).attr('y', (d, i) => y(i) + step / 2 + 3).attr('text-anchor', 'end').style('font-size', '12px')
    .text((d) => d.match)
  // total fuel as a thin bar next to the row
  const at = f.w + 12, bar = d3.scaleLinear([0, d3.max(rows, (d) => d.fuel)], [0, wide ? 92 : 0])
  f.g.append('text').attr('class', 'strong').attr('x', at).attr('y', -10).text(wide ? 'Fuel together, result' : 'Fuel')
  f.g.append('g').selectAll('rect').data(rows).join('rect').attr('x', at).attr('y', (d, i) => y(i) + 11).attr('width', (d) => bar(d.fuel)).attr('height', 12).attr('rx', 2)
    .attr('fill', C.muted)
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong').attr('x', (d) => at + bar(d.fuel) + (wide ? 6 : 0))
    .attr('y', (d, i) => y(i) + step / 2 + 3).text((d) => `${fmt.int(d.fuel)}  ${wide ? { W: 'won', L: 'lost', T: 'tie' }[d.result] : d.result}`)
  tip(marks, (d) => ({ title: `${d.match}: ${d.name}`, rows: [['Share of the fuel', fmt.pct(d.share)], ['Fuel', fmt.int(d.share * d.fuel)], ['Alliance total', fmt.int(d.fuel)]] }))
}

export function takeaway(rows) {
  const all = sum(rows.map((d) => d.own * d.fuel)) / sum(rows.map((d) => d.fuel)), half = rows.filter((d) => d.own > 0.5).length
  return `By the scouts’ estimate, ${TEAM} scored ${fmt.pct(all)} of all the fuel of its alliances, and more than half in ${half} of ${rows.length} matches. Its share ran from ${fmt.pct(d3.min(rows, (d) => d.own))} to ${fmt.pct(d3.max(rows, (d) => d.own))}.`
}
