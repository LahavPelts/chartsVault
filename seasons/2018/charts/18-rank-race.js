import { d3, frame, xAxis, yAxis, refLine, legend, tip, spread, C, fmt } from '../../../lib/vault.js'
import { groupBy, robotRows, sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2018-18',
  title: 'How did the ranking change during qualification?',
  question: 'Did the best eight lead from the start, or did they climb there late?',
  form: 'Bump chart',
  family: 'ranking',
  data: 'matches.csv',
  scope: 'Israel district championship 2018, 45 teams, 11 counted matches each',
  shape: '[{ team, ranks: [31, 20, ...], points }] one row per team in final order, its rank after each of its own matches',
  read: 'Each line is a team; higher is better, and the dashed line cuts off the top 8. All teams are compared after the same number of matches, so nobody looks better just for playing first. The rank uses ranking points (2 for a win, 1 for each bonus), then endgame points, then auto points, like the official table.',
  adapt: 'Change EVENT. If next season has other tie-breakers, change ORDER. The drawing only needs a list of ranks per team.',
}

const EVENT = '2018iscmp', SEEDS = 8
const SETTLED = 3   // climbs are measured from here: a rank after one match says very little
const ORDER = ['rp', 'endgame', 'auto']   // compared from left to right until two teams differ

export function prepare({ matches }) {
  const played = sortBy(matches.filter((m) => m.event === EVENT && m.level === 'qm'), 'num')
  const robots = robotRows(played).map((r) => ({ ...r, rp: { W: 2, T: 1, L: 0 }[r.result] + r.rp1 + r.rp2 }))
  const teams = [...groupBy(robots, 'team')], rounds = d3.min(teams, ([, g]) => g.length)
  // a few teams play one extra match to fill the schedule; it is their third and never counts
  const totals = teams.map(([team, g]) => {
    const counted = g.length > rounds ? g.filter((_, i) => i !== 2) : g
    return { team, after: counted.map((_, i) => ORDER.map((k) => d3.sum(counted.slice(0, i + 1), (r) => r[k]))), ranks: [] }
  })
  for (let i = 0; i < rounds; i++) {
    const better = (a, b) => ORDER.reduce((d, _, k) => d || b.after[i][k] - a.after[i][k], 0)
    ;[...totals].sort(better).forEach((t, place) => { t.ranks[i] = place + 1 })
  }
  return sortBy(totals, (t) => t.ranks.at(-1)).map((t) => ({ team: t.team, ranks: t.ranks, points: t.after.at(-1)[0] }))
}

const climb = (d) => d.ranks[SETTLED - 1] - d.ranks.at(-1)
const climber = (rows) => d3.greatest(rows.slice(0, SEEDS), climb)

export function draw(el, rows) {
  const f = frame(el, { height: 630, margin: { top: 26, left: 40, right: 58 } })
  const rounds = rows[0].ranks.length, x = d3.scaleLinear([1, rounds], [6, f.w - 6]), y = d3.scaleLinear([1, rows.length], [4, f.h - 8])
  const line = d3.line((r, i) => x(i + 1), y).curve(d3.curveBumpX), star = climber(rows), seeds = rows.slice(0, SEEDS)
  const color = (d) => (d === star ? C.s2 : C.s1)

  legend(f, [{ label: `Final top ${SEEDS}`, color: C.s1, shape: 'line' }, { label: `Biggest climb: ${star.team}`, color: C.s2, shape: 'line' }, { label: 'Other teams', color: C.muted, shape: 'line' }])
  xAxis(f, x, { label: 'Matches played by each team', values: d3.range(1, rounds + 1, f.w < 420 ? 2 : 1) })
  yAxis(f, y, { label: 'Rank', values: [1, ...d3.range(10, rows.length + 1, 10)], grid: false })
  refLine(f, { y: SEEDS + 0.5, scale: y })
  const lines = f.g.append('g').attr('fill', 'none').selectAll('path').data([...rows.slice(SEEDS), ...seeds.filter((d) => d !== star), star]).join('path')
    .attr('d', (d) => line(d.ranks)).attr('stroke', (d) => (d.ranks.at(-1) > SEEDS ? C.muted : color(d)))
    .attr('stroke-width', (d) => (d.ranks.at(-1) > SEEDS ? 1 : d === star ? 3.5 : 2)).attr('opacity', (d) => (d.ranks.at(-1) > SEEDS ? 0.55 : 1))
  f.g.append('g').selectAll('circle').data(seeds.flatMap((d) => d.ranks.map((r, i) => ({ d, r, i })))).join('circle')
    .attr('cx', (p) => x(p.i + 1)).attr('cy', (p) => y(p.r)).attr('r', 4).attr('fill', (p) => color(p.d)).attr('stroke', C.surface).attr('stroke-width', 1.5).style('pointer-events', 'none')
  f.g.append('g').selectAll('text').data(spread(seeds, { pos: (d) => y(d.ranks.at(-1)), gap: 12.5, min: 0 })).join('text').attr('class', 'strong')
    .attr('x', f.w + 5).attr('y', (d) => d.at + 4).text((d) => `${d.ranks.at(-1)}. ${d.team}`)
  tip(lines, (d) => ({ title: `Team ${d.team}`, rows: [['Final rank', fmt.nth(d.ranks.at(-1))], ['Highest rank', fmt.nth(d3.min(d.ranks))], ['Lowest rank', fmt.nth(d3.max(d.ranks))], ['Ranking points', d.points]] }), { focus: false })
}

export function takeaway(rows) {
  const half = Math.ceil(rows[0].ranks.length / 2), star = climber(rows)
  const early = rows.slice(0, SEEDS).filter((d) => d.ranks[half - 1] <= SEEDS).length
  return `${early} of the final top ${SEEDS} were already there after ${half} matches. ${star.team} was only ${fmt.nth(star.ranks[SETTLED - 1])} after ${SETTLED} matches and still finished ${fmt.nth(star.ranks.at(-1))}.`
}
