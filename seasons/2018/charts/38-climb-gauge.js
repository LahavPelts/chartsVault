import { d3, frame, choose, memory, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { rateInterval, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2018-38',
  title: 'Can we count on this robot’s climb?',
  question: 'How often does one robot climb, and how sure can we be after so few matches?',
  form: 'Gauge',
  family: 'cards',
  data: 'scouting_spartronics4915.csv',
  scope: 'Mount Vernon and Glacier Peak 2018, robots with 3 or more climbs',
  shape: '[{ team, climbs, matches, rate, low, high, average }] one row per robot, best rate first',
  read: 'The thick arc is the share of scouted matches in which the robot climbed. The faint arc is the range the true rate probably lies in (95%); fewer matches make it wider. The tick is the average of all robots.',
  adapt: 'Any success rate fits: shots, autos, defence. Change what counts as a climb in prepare().',
}

const FEWEST_CLIMBS = 3

export function prepare({ scouting_spartronics4915: scouting }) {
  const seen = scouting.filter((r) => r.on_schedule === 1 && r.entry === 1 && r.endgame).map((r) => ({ team: r.team, climbed: +r.endgame.startsWith('climb') }))
  const average = sum(seen.map((r) => r.climbed)) / seen.length
  const rows = [...groupBy(seen, 'team')].map(([team, g]) => { const climbs = sum(g.map((r) => r.climbed)); return { team, climbs, matches: g.length, ...rateInterval(climbs, g.length), average } })
  return sortBy(rows.filter((d) => d.climbs >= FEWEST_CLIMBS), 'rate', 'desc')
}

export function draw(el, rows, ctx) {
  const state = memory(el, { team: rows[0].team }), d = rows.find((r) => r.team === state.team) ?? rows[0]
  const f = frame(el, { height: Math.min(330, (el.clientWidth || 720) / 2 + 40), margin: { top: 28, right: 40, bottom: 30, left: 40 } })
  choose(f, { label: 'Team', options: sortBy(rows, 'team').map((r) => r.team), value: d.team }, (team) => { state.team = team; draw(el, rows, ctx) })

  const R = Math.min(f.w / 2, f.h), g = f.g.append('g').attr('transform', `translate(${f.w / 2},${f.h})`), thick = R * 0.17, line = -R * 0.15
  const angle = (p) => (p - 0.5) * Math.PI, arc = (p0, p1, inner, outer) => d3.arc()({ innerRadius: inner, outerRadius: outer, startAngle: angle(p0), endAngle: angle(p1) })
  const spot = (p, r) => [Math.sin(angle(p)) * r, -Math.cos(angle(p)) * r]
  g.append('path').attr('d', arc(0, 1, R - thick, R)).attr('fill', C.faint)
  const value = g.append('path').attr('d', arc(0, d.rate, R - thick, R)).attr('fill', C.s1)
  const range = g.append('path').attr('d', arc(d.low, d.high, R - thick - 14, R - thick - 4)).attr('fill', C.s1).attr('fill-opacity', 0.35)
  tip(value.datum(d), () => ({ title: `Team ${d.team}`, rows: [['Climbed', `${d.climbs} of ${d.matches}`], ['Climb rate', fmt.pct(d.rate)]] }))
  tip(range.datum(d), () => ({ title: 'Probably between', rows: [['Lowest', fmt.pct(d.low)], ['Highest', fmt.pct(d.high)]] }))

  const [ax, ay] = spot(d.average, R + 5), [bx, by] = spot(d.average, R - thick - 5), [tx, ty] = spot(d.average, R + 10)
  g.append('line').attr('x1', ax).attr('y1', ay).attr('x2', bx).attr('y2', by).attr('stroke', C.ink).attr('stroke-width', 2)
  g.append('text').attr('class', 'soft').attr('x', tx).attr('y', ty).attr('text-anchor', d.average < 0.5 ? 'end' : 'start').text(`${f.w < 400 ? 'avg' : 'average'} ${fmt.pct(d.average)}`)
  g.append('g').selectAll('text').data([0, 1]).join('text').attr('class', 'soft').attr('x', (p) => spot(p, R - thick / 2)[0]).attr('y', 18).attr('text-anchor', 'middle').text(fmt.pct)
  g.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', line - 14 - R * 0.09).style('font-size', `${Math.round(R * 0.3)}px`).text(fmt.pct(d.rate))
  g.append('text').attr('text-anchor', 'middle').attr('y', line).style('font-size', '13px').text(`${d.climbs} climbs in ${d.matches} matches`)
  g.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('y', line + 19).text(`faint arc: probably ${fmt.pct(d.low)} to ${fmt.pct(d.high)}`)
}

export function takeaway(rows) {
  const best = rows[0]
  return `${best.team} climbed in ${best.climbs} of ${best.matches} scouted matches (${fmt.pct(best.rate)}), while the average robot managed ${fmt.pct(best.average)}. Even in the worst likely case it climbs ${fmt.pct(best.low)} of the time.`
}
