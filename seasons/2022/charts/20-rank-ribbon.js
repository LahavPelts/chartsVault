import { d3, frame, xAxis, yAxis, legend, crosshair, endLabels, C, fmt } from '../../../lib/vault.js'
import { groupBy, robotRows, sortBy } from '../../../lib/data.js'
import { mean, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2022-20',
  title: 'How did the top of the table form?',
  question: 'Were the best eight in front from the start, or did they climb there during the event?',
  form: 'Rank ribbon',
  family: 'time',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Israel district championship 2022, the final top 8 of 40 teams, 80 qualification matches',
  shape: '[{ team, name, final, rounds: [{ round, rank, average }] }] one row per team, final rank order',
  read: 'Each ribbon is a team. Its height is the rank after every team has played that many matches, and its width is the average number of ranking points per match (0 to 4), which decides the rank. A team without a point yet starts as a thin tip. '
    + 'Places further down are drawn closer together to give the top more room. Official results.',
  adapt: 'Works for any event with ranking points. Change EVENT, and WIN if a win is worth something else next season.',
}

const EVENT = '2022iscmp', SHOW = 8
const WIN = { W: 2, T: 1, L: 0 }
const MAX_POINTS = 4   // most ranking points in one match

export function prepare({ matches, teams }) {
  const names = new Map(teams.filter((t) => t.event === EVENT).map((t) => [t.team, t.name]))
  const played = groupBy(robotRows(sortBy(matches.filter((m) => m.event === EVENT && m.level === 'qm'), 'num')), 'team')
  const rounds = d3.range(1, d3.min(played.values(), (g) => g.length) + 1)
  const history = new Map([...played.keys()].map((team) => [team, []]))
  for (const round of rounds) {
    const table = [...played].map(([team, all]) => {
      const g = all.slice(0, round)
      return { team, average: sum(g.map((m) => WIN[m.result] + m.rp1 + m.rp2)) / round, score: mean(g.map((m) => m.score - m.foul)), climb: mean(g.map((m) => m.endgame)) }
    })
    // the official order: ranking points, then match points without fouls, then hangar points
    table.sort((a, b) => b.average - a.average || b.score - a.score || b.climb - a.climb)
    table.forEach((t, i) => history.get(t.team).push({ round, rank: i + 1, average: t.average }))
  }
  return [...history].map(([team, h]) => ({ team, name: names.get(team), final: h.at(-1).rank, rounds: h })).sort((a, b) => a.final - b.final).slice(0, SHOW)
}

const climbed = (d) => d.rounds[0].rank - d.final
const climber = (rows) => d3.greatest(rows, climbed)

/** Outline of a smooth band whose width is measured across the band, so steep parts do not look thinner. */
function ribbon(points, steps = 14) {
  const mid = d3.pairs(points).flatMap(([a, b], i, all) => d3.range(steps + (i === all.length - 1 ? 1 : 0)).map((k) => {
    const t = k / steps, s = t * t * (3 - 2 * t), slope = (6 * t * (1 - t) * (b.y - a.y)) / (b.x - a.x), long = Math.hypot(1, slope)
    const half = (a.width + t * (b.width - a.width)) / 2
    return { x: a.x + t * (b.x - a.x), y: a.y + s * (b.y - a.y), dx: (-slope / long) * half, dy: half / long }
  }))
  return `M${[...mid.map((p) => [p.x + p.dx, p.y + p.dy]), ...mid.reverse().map((p) => [p.x - p.dx, p.y - p.dy])].map((p) => p.map((v) => v.toFixed(1))).join('L')}Z`
}

export function draw(el, rows) {
  const narrow = el.clientWidth < 500, f = frame(el, { height: 520, margin: { top: 26, left: 34, right: narrow ? 52 : 128 } })
  const rounds = rows[0].rounds.map((r) => r.round), worst = d3.max(rows.flatMap((d) => d.rounds), (r) => r.rank)
  const x = d3.scalePoint(rounds, [0, f.w]), y = d3.scaleSqrt([1, worst], [10, f.h - 6]), width = d3.scaleLinear([0, MAX_POINTS], [0, narrow ? 12 : 16])
  const lead = rows[0], up = climber(rows), color = (d) => (d === lead ? C.s1 : d === up ? C.s2 : C.muted)

  legend(f, [{ label: 'Finished first', color: C.s1 }, { label: 'Climbed the most places', color: C.s2 }, { label: 'The rest of the final top 8', color: C.muted }])
  xAxis(f, x, { label: 'Matches played by each team' })
  yAxis(f, y, { label: 'Rank', values: [1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 30, 40].filter((r) => r <= worst), format: fmt.int, grid: true })
  const order = [...rows].sort((a, b) => (color(a) !== C.muted) - (color(b) !== C.muted) || b.final - a.final)
  f.g.append('g').selectAll('path').data(order).join('path')
    .attr('d', (d) => ribbon(d.rounds.map((r) => ({ x: x(r.round), y: y(r.rank), width: width(r.average) }))))
    .attr('fill', color).attr('stroke', C.surface).attr('stroke-width', 3).attr('stroke-linejoin', 'round').style('paint-order', 'stroke')   // the gap lies outside the band, so thin parts stay visible
  if (climbed(up) > 0) {   // a team with no points yet has a ribbon without width, so its start gets a dot
    const start = f.g.append('g').attr('transform', `translate(${x(1)},${y(up.rounds[0].rank)})`)
    start.append('circle').attr('r', 4).attr('fill', C.s2).attr('stroke', C.surface)
    start.append('text').attr('class', 'halo strong').attr('x', 12).attr('y', 4).text(fmt.nth(up.rounds[0].rank))
  }
  endLabels(f, rows, { y: (d) => y(d.final), color, text: (d) => (narrow ? d.team : `${d.team} ${d.name.length > 14 ? d.name.split(' ')[0] : d.name}`), gap: 14 })
    .filter((d) => color(d) !== C.muted).select('text').attr('class', 'strong')
  crosshair(f, { xs: rounds, x, dots: (r) => rows.map((d) => ({ y: y(d.rounds[r - 1].rank), color: color(d) })) }, (r) => ({
    title: `After ${r} ${r === 1 ? 'match' : 'matches'}: rank, average points`,
    rows: d3.sort(rows, (d) => d.rounds[r - 1].rank).map((d) => [String(d.team), `${fmt.nth(d.rounds[r - 1].rank)}, ${fmt.two(d.rounds[r - 1].average)}`, color(d)]),
  }))
}

export function takeaway(rows) {
  const lead = rows[0], up = climber(rows), n = lead.rounds.length, led = lead.rounds.filter((r) => r.rank === 1).length
  const half = Math.ceil(n / 2), already = rows.filter((d) => d.rounds[half - 1].rank <= rows.length).length
  const first = led === n ? `${lead.team} was first from the first round to the last.` : `${lead.team} finished first and led after ${led} of ${n} rounds.`
  return `${first} ${climbed(up) > 0 ? `${up.team} was ${fmt.nth(up.rounds[0].rank)} after one match and still finished ${fmt.nth(up.final)}. ` : ''}Halfway, ${already} of the final top ${rows.length} already stood there.`
}
