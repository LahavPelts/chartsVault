import { d3, frame, xAxis, yAxis, legend, rampLegend, tip, seq, roomFor, C, fmt } from '../../../lib/vault.js'
import { groupBy, robotRows, sortBy } from '../../../lib/data.js'
import { linearFit, mean, normalCdf, random, shrink } from '../../../lib/stats.js'

export const meta = {
  id: '2018-36',
  title: 'Where could each team still finish?',
  question: 'With a third of the matches left, which final ranks are still possible for each team?',
  form: 'Rank-odds heat map',
  family: 'prediction',
  data: ['matches.csv', 'teams.csv', 'epa_history.csv'],
  scope: 'Israel district championship 2018, the 16 leaders after 55 of 83 qualification matches',
  shape: '[{ team, name, now, final, top8, odds: [chance of rank 1, 2, ...] }] one row per team, in rank order after CUT',
  read: 'Simulated: the last 28 matches were played 2,000 times on the computer, using each robot’s rating and bonus points up to match 55. A stronger colour is a more likely final rank. An outline marks where the team really finished. The top 8 are sure to become captains.',
  adapt: 'Set EVENT and CUT to tonight’s last match. The bonus columns rp1 and rp2 exist every season; only their meaning changes.',
}

const EVENT = '2018iscmp', CUT = 55, RUNS = 2000, SHOW = 16, CAPTAINS = 8
const lineup = (r) => [r.team1, r.team2, r.team3]

export function prepare({ matches, teams, epa_history }) {
  const quals = matches.filter((r) => r.event === EVENT && r.level === 'qm'), entries = groupBy(robotRows(sortBy(quals, 'num')), 'team')
  const plays = d3.min(entries.values(), (g) => g.length)
  // a team with one match too many played its third as a stand-in, and that match gives it no ranking points
  const counts = (team, num) => entries.get(team).length === plays || entries.get(team)[2].num !== num
  const history = groupBy(epa_history.filter((r) => r.event === EVENT && r.match.startsWith('qm')).map((r) => ({ ...r, num: +r.match.slice(2) })), 'team')
  const info = new Map(teams.filter((t) => t.event === EVENT).map((t) => [t.team, t]))
  const rating = (team, before) => history.get(team).filter((r) => r.num < before).at(-1)?.epa ?? info.get(team).epa_start
  const games = [...groupBy(quals, 'num').values()].map((g) => { const red = g.find((r) => r.alliance === 'red'), blue = g.find((r) => r.alliance === 'blue'); return { num: red.num, sides: [red, blue] } })
  const edge = (g, before) => d3.sum(lineup(g.sides[0]), (t) => rating(t, before)) - d3.sum(lineup(g.sides[1]), (t) => rating(t, before))

  const past = games.filter((g) => g.num <= CUT), fit = linearFit(past.map((g) => edge(g, g.num)), past.map((g) => g.sides[0].score - g.sides[1].score))
  const base = ['rp1', 'rp2'].map((c) => mean(quals.filter((r) => r.num <= CUT).map((r) => r[c])))
  const state = new Map([...entries].map(([team, g]) => {
    const seen = g.filter((r) => r.num <= CUT), points = d3.sum(seen.filter((r) => counts(team, r.num)), (r) => ({ W: 2, T: 1, L: 0 })[r.result] + r.rp1 + r.rp2)
    return [team, { points, average: points / seen.filter((r) => counts(team, r.num)).length, tie: mean(seen.map((r) => r.endgame)), bonus: ['rp1', 'rp2'].map((c, i) => shrink(mean(seen.map((r) => r[c])), seen.length, base[i])) }]
  }))
  // equal ranking points are split by climbing and parking points, so the list is put in that order first
  const list = d3.sort(state.keys(), (t) => -state.get(t).tie), place = new Map(list.map((t, i) => [t, i]))
  const left = games.filter((g) => g.num > CUT).map((g) => ({
    red: normalCdf(fit.predict(edge(g, CUT + 1)) / fit.se),
    sides: g.sides.map((s) => ({ earning: lineup(s).filter((t) => counts(t, g.num)).map((t) => place.get(t)), bonus: [0, 1].map((i) => mean(lineup(s).map((t) => state.get(t).bonus[i]))) })),
  }))

  const rng = random(7), tally = list.map(() => Array(list.length).fill(0))
  for (let run = 0; run < RUNS; run++) {
    const points = list.map((t) => state.get(t).points)
    for (const g of left) {
      const redWins = rng() < g.red
      g.sides.forEach((s, i) => { const gain = (redWins === (i === 0) ? 2 : 0) + (rng() < s.bonus[0]) + (rng() < s.bonus[1]); for (const i of s.earning) points[i] += gain })
    }
    d3.range(list.length).sort((a, b) => points[b] - points[a] || a - b).forEach((team, rank) => tally[team][rank]++)
  }
  return d3.sort(list, (t) => -state.get(t).average).slice(0, SHOW).map((team, i) => {
    const odds = tally[place.get(team)].map((n) => n / RUNS)
    return { team, name: info.get(team).name, now: i + 1, final: info.get(team).rank, top8: d3.sum(odds.slice(0, CAPTAINS)), odds }
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 56 + rows.length * 24 + 40, margin: { top: 40, left: roomFor(rows.map((d) => d.team)) + 4, right: 46 } })
  const ranks = d3.range(1, d3.max(rows, (d) => Math.max(d.final, d.odds.findLastIndex((p) => p >= 0.01) + 1)) + 1)
  const x = d3.scaleBand(ranks, [0, f.w]).paddingInner(0.08), y = d3.scaleBand(rows.map((d) => d.team), [0, f.h]).paddingInner(0.12)
  const color = seq([0, d3.max(rows, (d) => d3.max(d.odds))])

  rampLegend(f, color, { label: 'Simulated chance', format: fmt.pct })
  legend(f, [{ label: 'where it really finished', color: C.ink, shape: 'ring' }])
  xAxis(f, x, { label: 'Final rank', values: ranks.filter((r) => r === 1 || r % (f.w < 500 ? 8 : 4) === 0) })
  yAxis(f, y)
  const cells = f.g.append('g').selectAll('rect').data(rows.flatMap((d) => ranks.map((rank) => ({ ...d, rank, chance: d.odds[rank - 1] })))).join('rect')
    .attr('x', (d) => x(d.rank)).attr('y', (d) => y(d.team)).attr('width', x.bandwidth()).attr('height', y.bandwidth()).attr('rx', 1.5)
    .attr('fill', (d) => (d.chance < 0.005 ? C.faint : color(d.chance)))
  tip(cells, (d) => ({ title: `${d.team} ${d.name}`, rows: [[`Chance of rank ${d.rank}`, d.chance < 0.005 ? 'under 1%' : fmt.pct(d.chance)], [`Chance of the top ${CAPTAINS}`, fmt.pct(d.top8)], [`Rank after match ${CUT}`, d.now], ['Really finished', fmt.nth(d.final)]] }))
  f.g.append('g').style('pointer-events', 'none').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.final)).attr('y', (d) => y(d.team)).attr('width', x.bandwidth()).attr('height', y.bandwidth()).attr('rx', 2)
    .attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 2)

  const cut = (x(CAPTAINS) + x.bandwidth() + x(CAPTAINS + 1)) / 2
  f.g.append('line').attr('class', 'ref').attr('x1', cut).attr('x2', cut).attr('y1', -8).attr('y2', f.h)
  f.g.append('text').attr('class', 'soft').attr('x', cut - 5).attr('y', -9).attr('text-anchor', 'end').text('sure captains')
  f.g.append('text').attr('class', 'soft').attr('x', f.w + 42).attr('y', -9).attr('text-anchor', 'end').text(`top ${CAPTAINS}`)
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong').attr('x', f.w + 42).attr('y', (d) => y(d.team) + y.bandwidth() / 2 + 4).attr('text-anchor', 'end').text((d) => (d.top8 > 0.995 ? '>99%' : d.top8 < 0.005 ? '<1%' : fmt.pct(d.top8)))
}

export function takeaway(rows) {
  const safe = rows.filter((d) => d.top8 >= 0.9).length, real = rows.filter((d) => d.final <= CAPTAINS), jump = d3.greatest(real, (d) => d.now - d.final)
  return `After match ${CUT}, ${safe} ${safe === 1 ? 'team was' : 'teams were'} at least 90% sure of the top ${CAPTAINS}. ${jump.team} was ${fmt.nth(jump.now)} with a simulated chance of ${fmt.pct(jump.top8)}, and finished ${fmt.nth(jump.final)}.`
}
