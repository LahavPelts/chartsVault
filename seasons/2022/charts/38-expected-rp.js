import { d3, frame, xAxis, yAxis, legend, rampLegend, labelPoints, nearest, seq, C, fmt } from '../../../lib/vault.js'
import { groupBy, robotRows, top, uniqueBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2022-38',
  title: 'Play for the win or for the bonus?',
  question: 'How many ranking points can a team expect from its chance to win and its chance of the two bonuses?',
  form: 'Expected ranking point contours',
  family: 'prediction',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Midwest Regional 2022, 47 teams in 79 qualification matches',
  shape: '[{ team, name, win, bonus, rp }] one row per team, most ranking points first; all three are averages per match',
  read: 'Ranking points (RP) decide the order after the qualification matches. A win gives 2, a tie 1, and there are two bonuses of 1 each: 20 balls in the hub, and 16 climbing points. '
    + 'Every place on the same line gives the same number of RP per match, and the colour shows how many. Each dot is a team: further right it won more often, higher up it got more bonuses. A few teams have the same numbers, so their dots cover each other. One more bonus in every match is worth as much as one more win in every two matches.',
  adapt: 'Change EVENT, and change expected() if a win or a bonus has a new value. With three bonuses set BONUSES to 3.',
}

const EVENT = '2022ilch', BONUSES = 2
const expected = (win, bonus) => 2 * win + bonus

export function prepare({ matches, teams }) {
  const names = new Map(uniqueBy(teams, 'team').map((t) => [t.team, t.name]))
  const rows = [...groupBy(robotRows(matches.filter((r) => r.event === EVENT && r.level === 'qm')), 'team')].map(([team, g]) => {
    const win = mean(g.map((r) => ({ W: 1, T: 0.5, L: 0 })[r.result])), bonus = mean(g.map((r) => r.rp1 + r.rp2))
    return { team, name: names.get(team), win, bonus, rp: expected(win, bonus) }
  })
  return top(rows, rows.length, 'rp')
}

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 520, N = 41
  const f = frame(el, { height: small ? 380 : 500, margin: { top: 24, left: 34, right: small ? 40 : 48 } })
  const x = d3.scaleLinear([0, 1], [0, f.w]), y = d3.scaleLinear([0, BONUSES], [f.h, 0]), most = expected(1, BONUSES), color = seq([0, most])
  rampLegend(f, color, { label: 'Ranking points per match' })
  legend(f, [{ label: 'one team', color: C.s2, shape: 'dot' }])
  xAxis(f, x, { label: 'Share of matches won', format: fmt.pct, values: [0, 0.25, 0.5, 0.75, 1] })
  yAxis(f, y, { label: 'Bonuses per match', grid: false, values: d3.range(0, BONUSES + 0.1, 0.5) })

  // expected() on a grid, then lines of equal value through it
  const grid = d3.range(N * N).map((i) => expected((i % N) / (N - 1), (Math.floor(i / N) / (N - 1)) * BONUSES)), levels = d3.range(0.5, most, 0.5)
  const place = d3.geoPath(d3.geoTransform({ point(i, j) { this.stream.point(x(Math.max(0, Math.min(1, (i - 0.5) / (N - 1)))), y(BONUSES * Math.max(0, Math.min(1, (j - 0.5) / (N - 1))))) } }))
  f.g.append('rect').attr('width', f.w).attr('height', f.h).attr('fill', color(0))
  f.g.append('g').style('pointer-events', 'none').selectAll('path').data(d3.contours().size([N, N]).thresholds(levels)(grid)).join('path')
    .attr('d', place).attr('fill', (c) => color(c.value + 0.25)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  const ends = levels.map((v) => ({ v, right: v >= 2 }))   // each line leaves the plot at the bottom or on the right
  f.g.append('g').selectAll('text').data(ends).join('text').attr('class', 'strong').attr('x', (d) => (d.right ? f.w + 6 : x(d.v / 2) + 5)).attr('y', (d) => (d.right ? y(d.v - 2) + 4 : f.h - 6)).text((d) => `${d.v} RP`)

  const px = (d) => x(d.win), py = (d) => y(d.bonus), r = small ? 4 : 5
  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', px).attr('cy', py).attr('r', r).attr('fill', C.s2).attr('stroke', C.surface).attr('stroke-width', 1.5)
  labelPoints(f, rows, { x: px, y: py, r, text: (d) => d.team, max: small ? 5 : 10 })
  nearest(f, rows, { x: px, y: py, r }, (d) => ({ title: `${d.team} ${d.name}`, rows: [['Matches won', fmt.pct(d.win)], ['Bonuses per match', fmt.two(d.bonus)], ['Ranking points per match', fmt.two(d.rp)]] }))
}

export function takeaway(rows) {
  const lead = rows[0], half = rows.filter((d) => Math.abs(d.win - 0.5) <= 0.1), best = d3.greatest(half, (d) => d.bonus), rest = mean(half.filter((d) => d !== best).map((d) => d.bonus))
  return `Both, if you can: ${lead.team} won ${fmt.pct(lead.win)} of its matches and took ${fmt.two(lead.bonus)} bonuses in each. But bonuses alone lift a team a lot. ${best.team} won ${fmt.pct(best.win)} and earned ${fmt.two(best.rp)} RP per match, because it took ${fmt.two(best.bonus)} bonuses where similar teams took ${fmt.two(rest)}.`
}
