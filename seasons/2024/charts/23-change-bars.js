import { d3, frame, xAxis, yAxis, bar, tip, legend, textWidth, C, fmt } from '../../../lib/vault.js'
import { sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2024-23',
  title: 'Which matches changed the most?',
  question: 'How much did one team’s alliance score go up or down from each match to the next, and why?',
  form: 'Match-to-match change bars',
  family: 'time',
  data: 'matches.csv',
  scope: 'Team 2231 at Israel District Event 2 of 2024, 17 matches with the playoffs',
  shape: '[{ match, before, score, change, reason, parts }] one row per match, from the second one on',
  read: 'Each bar compares the official score of the team’s alliance with its match before. Up means more points than last time, down means fewer. Partners change in every qualification match, so big bars are normal there; in the playoffs the alliance stays the same. The note names the part of the score that moved the most in the biggest change. Penalty points are given to you when the other side breaks a rule.',
  adapt: 'Set EVENT and TEAM. PARTS lists the columns that add up to the score, so next season change only the names.',
}

const EVENT = '2024isde2', TEAM = 2231
const PARTS = { auto: 'auto points', teleop: 'teleop points', endgame: 'stage points', foul: 'penalty points' }
const short = (match) => match.replace(/^qm/, 'Q').replace(/^sf(\d+)m\d+/, 'P$1').replace(/^f1m/, 'F')

export function prepare({ matches }) {
  const played = sortBy(matches.filter((m) => m.event === EVENT && [m.team1, m.team2, m.team3].includes(TEAM)), 'time')
  return played.slice(1).map((m, i) => {
    const last = played[i], parts = Object.keys(PARTS).map((p) => ({ part: p, from: last[p], to: m[p], change: m[p] - last[p] }))
    return { match: m.match, previous: last.match, before: last.score, score: m.score, change: m.score - last.score, reason: d3.greatest(parts, (p) => Math.abs(p.change)), parts }
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 420, margin: { top: 26, right: 8 } }), phone = f.w < 500, big = d3.greatest(rows, (d) => Math.abs(d.change)), down = big.change < 0
  const [low, high] = d3.extent([0, ...rows.map((d) => d.change)]), x = d3.scaleBand(rows.map((d) => d.match), [0, f.w]).padding(0.3)
  const y = d3.scaleLinear([low * (down ? 1.5 : 1.25), high * (down ? 1.25 : 1.5)], [f.h, 0])
  const wide = Math.min(24, x.bandwidth()), left = (d) => x(d.match) + (x.bandwidth() - wide) / 2

  legend(f, [{ label: 'More points than the match before', color: C.s1 }, { label: 'Fewer', color: C.s2 }])
  yAxis(f, y, { label: 'Change in alliance score', format: (v) => fmt.signed(v, 0) })
  xAxis(f, x, {
    label: phone ? 'Q qualification, P playoff, F final' : 'Q = qualification match, P = playoff match, F = final',
    format: short, values: rows.filter((d, i) => !phone || i % 2 === 0).map((d) => d.match),
  })
  f.g.append('line').attr('x2', f.w).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', C.ink2)
  const marks = f.g.append('g').selectAll('path').data(rows).join('path').attr('fill', (d) => (d.change < 0 ? C.s2 : C.s1))
    .attr('d', (d) => (d.change < 0 ? bar(left(d), y(0), wide, y(d.change) - y(0), 'down') : bar(left(d), y(d.change), wide, y(0) - y(d.change), 'up')))
  f.g.append('g').selectAll('text').data(rows.filter((d) => !phone || d === big)).join('text').attr('class', (d) => (d === big ? 'strong' : 'soft'))
    .attr('text-anchor', 'middle')
    .attr('x', (d) => left(d) + wide / 2).attr('y', (d) => (d.change < 0 ? y(d.change) + 14 : y(d.change) - 5)).text((d) => fmt.signed(d.change, 0))

  const lines = [`${short(big.previous)} to ${short(big.match)}: ${big.before} to ${big.score} points`, `${PARTS[big.reason.part]}: ${big.reason.from} to ${big.reason.to}`]
  const half = d3.max(lines, (t) => textWidth(t, 11, 650)) / 2, middle = Math.max(half, Math.min(f.w - half, left(big) + wide / 2))
  f.g.append('g').selectAll('text').data(lines).join('text').attr('class', (t, i) => (i ? 'halo' : 'strong halo')).attr('text-anchor', 'middle')
    .attr('x', middle).attr('y', (t, i) => y(big.change) + (down ? 32 : -38) + i * 15).text((t) => t)
  tip(marks, (d) => ({
    title: `${short(d.previous)} to ${short(d.match)}: ${fmt.signed(d.change, 0)} points`,
    rows: [['Score', `${d.before} to ${d.score}`], ...d.parts.map((p) => [p.part, fmt.signed(p.change, 0)])],
  }))
}

export function takeaway(rows) {
  const big = d3.greatest(rows, (d) => Math.abs(d.change)), typical = d3.median(rows, (d) => Math.abs(d.change))
  return `The biggest change was ${fmt.signed(big.change, 0)} points in ${short(big.match)}, and ${PARTS[big.reason.part]} moved by ${fmt.signed(big.reason.change, 0)}: look at the reason before you judge a robot. A typical change was ${fmt.int(typical)} points up or down.`
}
