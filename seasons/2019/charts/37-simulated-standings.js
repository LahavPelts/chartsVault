import { d3, frame, xAxis, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, robotRows, sortBy, matchOrder } from '../../../lib/data.js'
import { quantile, median, random } from '../../../lib/stats.js'

export const meta = {
  id: '2019-37',
  title: 'How different could the ranking have been?',
  question: 'If the same matches were played again, how many ranking points would each robot get?',
  form: 'Simulated standings',
  family: 'prediction',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Israel district championship 2019, the first 20 of 45 robots after 83 qualification matches; 2,000 simulated replays',
  shape: '[{ team, name, rank, points, low, q1, middle, q3, high, first }] one row per robot in ranking order; first is the share of replays it wins',
  read: 'A win gives 2 ranking points, a full rocket and a good climb one more each. The dot is what the robot really got. The bars are simulated: the computer replays every match 2,000 times and lets each alliance win as often as the prediction before the match said. The thick bar holds the middle half of the replays, the thin line 95% of them. Bonus points stay as they were, so the real doubt is larger.',
  adapt: 'Any event with a win_prob column works. Change EVENT, and WIN if a win gives a different number of points.',
}

const EVENT = '2019iscmp', SHOW = 20, TIMES = 2000, WIN = 2

export function prepare({ matches, teams }) {
  const listed = sortBy(teams.filter((t) => t.event === EVENT), 'rank'), usual = median(listed.map((t) => t.matches))
  const played = matches.filter((m) => m.event === EVENT && m.level === 'qm')
  // a team with one match too many played its third one as a helper: it does not count for its ranking
  const counted = [...groupBy(robotRows(played), 'team').values()].flatMap((g) => sortBy(g, (r) => matchOrder(r.match)).filter((r, i) => g.length <= usual || i !== 2))
  const at = new Map(listed.map((t, i) => [t.team, i])), byMatch = [...groupBy(counted, 'match').values()]
  const bonus = listed.map((t) => d3.sum(counted.filter((r) => r.team === t.team), (r) => r.rp1 + r.rp2))

  const rng = random(2019), totals = listed.map(() => []), firsts = listed.map(() => 0)
  for (let k = 0; k < TIMES; k++) {
    const now = [...bonus]
    for (const robots of byMatch) {
      const red = robots.find((r) => r.alliance === 'red') ?? robots[0], winner = rng() < red.win_prob ? red.alliance : red.alliance === 'red' ? 'blue' : 'red'
      for (const r of robots) if (r.alliance === winner) now[at.get(r.team)] += WIN
    }
    now.forEach((v, i) => totals[i].push(v))
    const best = d3.max(now), tied = now.flatMap((v, i) => (v === best ? [i] : []))
    for (const i of tied) firsts[i] += 1 / tied.length / TIMES
  }
  return listed.slice(0, SHOW).map((t, i) => {
    const [low, q1, middle, q3, high] = [0.025, 0.25, 0.5, 0.75, 0.975].map((p) => quantile(totals[i], p))
    return { team: t.team, name: t.name, rank: t.rank, points: t.rps, low, q1, middle, q3, high, first: firsts[i] }
  })
}

const result = (d) => (d.points > d.q3 ? 'More than most replays' : d.points < d.q1 ? 'Fewer than most replays' : 'As expected')
const COLORS = { 'More than most replays': C.s2, 'As expected': C.s1, 'Fewer than most replays': C.s3 }

export function draw(el, rows) {
  const f = frame(el, { height: rows.length * 22 + 58, margin: { top: 14, left: 74, right: 12, bottom: 44 } })
  const x = d3.scaleLinear([Math.min(...rows.map((d) => d.low)), d3.max(rows, (d) => Math.max(d.high, d.points))], [6, f.w - 6]).nice()
  const y = d3.scalePoint(rows.map((d) => d.team), [0, f.h]).padding(0.6)
  legend(f, Object.entries(COLORS).map(([label, color]) => ({ label, color, shape: 'dot' })), { title: 'Real result' })
  xAxis(f, x, { label: 'Ranking points in the whole event', grid: true })

  const line = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(0,${y(d.team)})`)
  line.append('text').attr('class', 'soft').attr('x', -f.margin.left + 20).attr('y', 4).attr('text-anchor', 'end').text((d) => d.rank)
  line.append('text').attr('class', 'strong').attr('x', -12).attr('y', 4).attr('text-anchor', 'end').text((d) => d.team)
  line.append('line').attr('x1', (d) => x(d.low)).attr('x2', (d) => x(d.high)).attr('stroke', C.muted).attr('stroke-width', 2)
  line.append('rect').attr('x', (d) => x(d.q1)).attr('width', (d) => Math.max(2, x(d.q3) - x(d.q1))).attr('y', -5).attr('height', 10).attr('rx', 2).attr('fill', C.muted)
  line.append('circle').attr('cx', (d) => x(d.points)).attr('r', 5.5).attr('fill', (d) => COLORS[result(d)]).attr('stroke', C.surface).attr('stroke-width', 2)
  const cover = line.append('rect').attr('x', -f.margin.left).attr('width', f.w + f.margin.left).attr('y', -y.step() / 2).attr('height', y.step())
    .attr('fill', 'transparent')
  tip(cover, (d) => ({ title: `${d.team} ${d.name}`, rows: [['Real ranking points', d.points, COLORS[result(d)]], ['Middle of the replays', d.middle],
    ['Half of the replays', `${fmt.int(d.q1)} to ${fmt.int(d.q3)}`], ['95% of the replays', `${fmt.int(d.low)} to ${fmt.int(d.high)}`],
    ['Finishes first', fmt.pct(d.first)]] }))
}

export function takeaway(rows) {
  const [one, two] = rows, more = rows.filter((d) => d.points > d.q3).length
  return `${one.team} really finished first with ${one.points} points, but in the replays it is first only ${fmt.pct(one.first)} of the time. ${two.team} takes first place in ${fmt.pct(two.first)}. ${more} of the first ${rows.length} robots got more points than in three quarters of their replays: a high rank usually needs some luck too.`
}
