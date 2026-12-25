import { d3, frame, legend, tip, inkOn, C, fmt } from '../../../lib/vault.js'
import { sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2026-23',
  title: 'How did a champion win its way through?',
  question: 'How did the whole Championship go for one team, match by match?',
  form: 'Serpentine timeline',
  family: 'time',
  data: 'matches.csv',
  scope: 'Team 4414 at the Championship 2026: Daly division, then the Einstein field',
  shape: '[{ match, stage, day, score, opponent, result }] one row per match of the team, in playing order',
  read: 'Follow the path from the top left. It runs to the right, turns, comes back to the left, and so on, like a snake. Every circle is a match: W is a win, L is a loss, and a bigger circle means a higher score of the alliance. Below it stands the final score, own alliance first. The path changes colour when a new part of the Championship starts: qualification with changing partners, the playoffs of the division, then Einstein, where the eight division winners meet. The date stands above the first match of each day. In match names, f1m1 is the first match of the final.',
  adapt: 'Set TEAM and EVENTS to your own. For a small event it also works with five matches per row.',
}

const TEAM = 4414, EVENTS = { '2026dal': 'Daly', '2026cmptx': 'Einstein' }, UTC_OFFSET = -5
const COLORS = [C.s1, C.s4, C.s3], DAY = d3.utcFormat('%a %-d %b')

export function prepare({ matches }) {
  const own = matches.filter((m) => EVENTS[m.event] && m.score >= 0 && [m.team1, m.team2, m.team3].includes(TEAM))   // a score of -1 marks a match that was not needed
  return sortBy(own, 'time').map((m) => ({
    match: m.match, stage: m.level === 'qm' ? 'Qualification' : `${EVENTS[m.event]} playoffs`, day: DAY(new Date((m.time + UTC_OFFSET * 3600) * 1000)), score: m.score, opponent: m.opp_score, result: m.result,
  }))
}

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 500, across = wide ? 7 : 4, lines = Math.ceil(rows.length / across), step = wide ? 142 : 118
  const f = frame(el, { height: lines * step + 14, margin: { top: 10, right: wide ? 62 : 38, bottom: 4, left: wide ? 62 : 38 } }), dx = f.w / (across - 1), turn = wide ? 58 : 40
  const stages = [...new Set(rows.map((d) => d.stage))], color = (s) => COLORS[stages.indexOf(s)], r = d3.scaleSqrt([0, d3.max(rows, (d) => d.score)], [0, wide ? 27 : 20])
  const spots = rows.map((d, i) => { const line = Math.floor(i / across), k = i % across; return { ...d, i, line, x: dx * (line % 2 ? across - 1 - k : k), y: line * step + step / 2 - 8 } })
  legend(f, stages.map((s) => ({ label: s, color: color(s), shape: 'line' })))

  // a straight piece inside a row, a half circle at the turn; each piece wears the colour of the match it leads to
  const piece = ([a, b]) => { const side = b.line % 2 ? 1 : -1; return a.line === b.line ? `M${a.x},${a.y}H${b.x}` : `M${a.x},${a.y}C${a.x + side * turn},${a.y} ${b.x + side * turn},${b.y} ${b.x},${b.y}` }
  f.g.append('g').attr('fill', 'none').attr('stroke-width', 9).selectAll('path').data(d3.pairs(spots)).join('path').attr('d', piece).attr('stroke', (d) => color(d[1].stage))
    .attr('stroke-opacity', 0.45)

  const fill = (d) => (d.result === 'W' ? C.good : d.result === 'L' ? C.bad : C.muted)
  const g = f.g.append('g').selectAll('g').data(spots).join('g').attr('transform', (d) => `translate(${d.x},${d.y})`)
  g.append('circle').attr('r', (d) => r(d.score)).attr('fill', fill).attr('stroke', C.surface).attr('stroke-width', 3)
  g.append('text').attr('text-anchor', 'middle').attr('y', 5).style('font-size', '14px').style('font-weight', 700)
    .style('fill', (d) => (d.result === 'T' ? C.ink : inkOn(C.bad))).text((d) => d.result)
  g.append('text').attr('class', 'halo strong').attr('text-anchor', 'middle').attr('y', 44).style('font-size', '12px').text((d) => d.score)
  g.append('text').attr('class', 'halo soft').attr('text-anchor', 'middle').attr('y', 58).text((d) => `to ${d.opponent}`)
  g.filter((d) => !d.i || d.day !== rows[d.i - 1].day).append('text').attr('class', 'halo strong').attr('text-anchor', 'middle').attr('y', -36).text((d) => d.day)
  tip(g, (d) => ({ title: `${d.stage}, ${d.match}`,
    rows: [['Day', d.day], ['Own alliance', fmt.int(d.score)], ['Opponent', fmt.int(d.opponent)], ['Won by', d.result === 'W' ? fmt.int(d.score - d.opponent) : 'did not win']] }))
}

export function takeaway(rows) {
  const won = rows.filter((d) => d.result === 'W'), closest = d3.least(won, (d) => d.score - d.opponent), lost = rows.length - won.length, missed = rows.find((d) => d.result !== 'W')
  return `${TEAM} won ${won.length} of ${rows.length} matches, by ${fmt.int(d3.mean(won, (d) => d.score - d.opponent))} points on average. ` +
    `The closest win was by ${fmt.int(closest.score - closest.opponent)}, in the ${closest.stage}. ${lost === 1 ? `Its only match without a win was ${missed.match} of the ${missed.stage}.` : ''}`.trim()
}
