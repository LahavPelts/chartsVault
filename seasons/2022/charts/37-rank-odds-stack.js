import { d3, frame, xAxis, yAxis, legend, tip, roomFor, inkOn, fmt } from '../../../lib/vault.js'
import { groupBy, robotRows } from '../../../lib/data.js'
import { mean, random, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2022-37',
  title: 'Who can still finish in the top 8?',
  question: 'With 15 qualification matches to go, how likely is each finishing place?',
  form: 'Stacked rank odds',
  family: 'prediction',
  data: 'matches.csv',
  scope: 'Israel district championship 2022, simulated after match 65 of 80, the 18 teams with the best odds',
  shape: '[{ team, now, final, odds: [4 shares] }] one row per team, best odds of a top 8 place first; odds are the shares of simulations that end in each group of places',
  read: 'Each bar is one team and adds up to 100%. We played the last 15 matches 5,000 times on the computer (simulated) and counted where each team finished. Places 1 to 8 matter most, because those teams lead a playoff alliance. '
    + 'The win chance of each match comes from Statbotics (a public rating website). It was worked out just before that match, so it knows a little more than you would after match 65. For the two bonus points we use the average rate of the three robots so far. The numbers on the right are the place after match 65 and the real final place.',
  adapt: 'Change EVENT and LEFT to stop at another moment. GROUPS holds the last place of each group.',
}

const EVENT = '2022iscmp', LEFT = 15, TIMES = 5000, SHOW = 18
const GROUPS = [4, 8, 12, Infinity], NAMES = GROUPS.map((g, i) => (i === 0 ? `Places 1 to ${g}` : g === Infinity ? `${GROUPS[i - 1] + 1} or lower` : `${GROUPS[i - 1] + 1} to ${g}`))
const COLORS = ['var(--q8)', 'var(--q5)', 'var(--q3)', 'var(--q1)']

const topEight = (d) => d.odds[0] + d.odds[1]

export function prepare({ matches }) {
  const quals = matches.filter((r) => r.event === EVENT && r.level === 'qm'), stop = d3.max(quals, (r) => r.num) - LEFT
  const points = (r) => ({ W: 2, T: 1, L: 0 })[r.result] + r.rp1 + r.rp2
  const state = [...groupBy(robotRows(quals), 'team')].map(([team, g]) => {
    const past = g.filter((r) => r.num <= stop)
    return { team, played: g.length, rp: sum(past.map(points)), end: sum(g.map(points)), rate1: mean(past.map((r) => r.rp1)), rate2: mean(past.map((r) => r.rp2)), score: mean(past.map((r) => r.score - r.foul)), allScore: mean(g.map((r) => r.score - r.foul)), past: past.length, odds: GROUPS.map(() => 0) }
  })
  const at = new Map(state.map((t, i) => [t.team, i])), place = (value, tie) => { const order = d3.sort(state, (a, b) => value(b) - value(a) || tie(b) - tie(a)); return new Map(order.map((t, i) => [t.team, i + 1])) }
  const now = place((t) => t.rp / t.past, (t) => t.score), final = place((t) => t.end / t.played, (t) => t.allScore)

  const todo = [...groupBy(quals.filter((r) => r.num > stop), 'num').values()].map((g) => g.map((r) => {
    const robots = [r.team1, r.team2, r.team3].map((t) => at.get(t))
    return { robots, win: r.win_prob, bonus1: mean(robots.map((i) => state[i].rate1)), bonus2: mean(robots.map((i) => state[i].rate2)) }
  }))
  const chance = random(2022)
  for (let n = 0; n < TIMES; n++) {
    const rp = state.map((t) => t.rp)
    for (const sides of todo) {
      const winner = chance() < sides[0].win ? 0 : 1
      sides.forEach((a, s) => { const gain = (s === winner ? 2 : 0) + (chance() < a.bonus1 ? 1 : 0) + (chance() < a.bonus2 ? 1 : 0); for (const i of a.robots) rp[i] += gain })
    }
    d3.range(state.length).sort((a, b) => rp[b] / state[b].played - rp[a] / state[a].played || state[b].score - state[a].score).forEach((i, p) => { state[i].odds[GROUPS.findIndex((g) => p + 1 <= g)] += 1 / TIMES })
  }
  return d3.sort(state, (t) => -topEight(t), (t) => -t.odds[0], (t) => -t.odds[2]).slice(0, SHOW).map(({ team, odds }) => ({ team, now: now.get(team), final: final.get(team), odds }))
}

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 520
  const f = frame(el, { height: 68 + rows.length * 24, margin: { top: 24, bottom: 42, left: roomFor(rows.map((d) => d.team)), right: small ? 74 : 118 } })
  const x = d3.scaleLinear([0, 1], [0, f.w]), y = d3.scaleBand(rows.map((d) => d.team), [0, f.h]).padding(0.18)
  legend(f, NAMES.map((label, i) => ({ label, color: COLORS[i] })))
  xAxis(f, x, { label: `Share of ${fmt.int(TIMES)} simulated endings`, format: fmt.pct, values: [0, 0.25, 0.5, 0.75, 1] })
  yAxis(f, y)

  const parts = rows.flatMap((d) => { let from = 0; return d.odds.map((share, i) => { const p = { ...d, i, share, from }; from += share; return p }) }).filter((p) => p.share > 0.002)
  const marks = f.g.append('g').selectAll('rect').data(parts).join('rect').attr('x', (p) => x(p.from)).attr('width', (p) => Math.max(0.5, x(p.share) - 1.5))
    .attr('y', (p) => y(p.team)).attr('height', y.bandwidth()).attr('fill', (p) => COLORS[p.i])
  tip(marks, (p) => ({ title: `Team ${p.team}`, rows: NAMES.map((name, i) => [name, fmt.pct1(p.odds[i]), COLORS[i]]).concat([['Place now', p.now], ['Real final place', p.final]]) }))
  f.g.append('g').style('pointer-events', 'none').attr('text-anchor', 'middle').selectAll('text').data(parts.filter((p) => x(p.share) > 32)).join('text')
    .attr('x', (p) => x(p.from + p.share / 2)).attr('y', (p) => y(p.team) + y.bandwidth() / 2 + 4).style('fill', (p) => inkOn(COLORS[p.i])).text((p) => fmt.pct(p.share))

  const column = (px, head, value, cls) => {
    f.g.append('text').attr('class', 'soft').attr('x', px).attr('y', -9).attr('text-anchor', 'middle').text(head)
    f.g.append('g').selectAll('text').data(rows).join('text').attr('class', cls).attr('x', px).attr('y', (d) => y(d.team) + y.bandwidth() / 2 + 4).attr('text-anchor', 'middle').text(value)
  }
  column(f.w + (small ? 20 : 32), small ? 'now' : 'place now', (d) => fmt.nth(d.now), '')
  column(f.w + (small ? 54 : 88), small ? 'final' : 'real final', (d) => fmt.nth(d.final), 'strong')
}

export function takeaway(rows) {
  const safe = rows.filter((d) => topEight(d) >= 0.95), open = rows.filter((d) => topEight(d) < 0.95 && topEight(d) >= 0.1), picked = rows.slice(0, 8)
  return `Simulated: with ${LEFT} matches left, only ${safe.length} ${safe.length === 1 ? 'team is' : 'teams are'} almost sure of a top 8 place, and ${open.length} more have a chance of 10% or better for the other ${8 - safe.length}. Of the 8 teams with the best odds, ${picked.filter((d) => d.final <= 8).length} really finished in the top 8.`
}
