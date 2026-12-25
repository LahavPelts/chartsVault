import { d3, frame, xAxis, yAxis, labelPoints, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2016-37',
  title: 'When is a scale worth the risk?',
  question: 'How often must a climb work before it beats the safe option, and which robots got there?',
  form: 'Break-even line',
  family: 'prediction',
  data: 'scouting_citrus1678.csv',
  scope: 'Hopper division 2016, every robot that scaled at least once',
  shape: '[{ team, matches, scales, challenges, rate, points }] one row per robot, most scales first',
  read: 'A scale is a climb worth 15 points. A challenge is parking on the ramp, a safe 5. The rising line is the average you can expect if a failed climb earns nothing; it passes the safe line at the break-even point. Each dot is a real robot: how often it finished a match on the tower, and the endgame points it averaged. Dots sit above the rising line because robots took the 5 points in other matches. Robots with the same numbers share a larger dot. Each robot played only 9 or 10 matches, so one climb moves its dot by about 10%. Counted by scouts.',
  adapt: 'Set RISKY and SAFE to any two choices next season: a hard climb against parking, a far shot against a near one.',
}

const EVENT = '2016hop'
const RISKY = { name: 'Always try to scale', points: 15, column: 'scale' }
const SAFE = { name: 'Always challenge', points: 5, column: 'challenge' }
const even = SAFE.points / RISKY.points

export function prepare({ scouting_citrus1678 }) {
  const seen = scouting_citrus1678.filter((r) => r.event === EVENT && r[RISKY.column] !== null)
  const robots = [...groupBy(seen, 'team')].map(([team, g]) => {
    const scales = d3.sum(g, (r) => r[RISKY.column]), challenges = d3.sum(g, (r) => r[SAFE.column])
    return { team, matches: g.length, scales, challenges, rate: scales / g.length, points: (RISKY.points * scales + SAFE.points * challenges) / g.length }
  })
  return sortBy(robots.filter((d) => d.scales > 0), 'points', 'desc')
}

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 26, right: 22, left: 40 } })
  const x = d3.scaleLinear([0, 1], [0, f.w]), y = d3.scaleLinear([0, RISKY.points + 1], [f.h, 0]), line = d3.line((d) => x(d[0]), (d) => y(d[1]))

  legend(f, [{ label: 'Robot that beats the safe option', color: C.s1, shape: 'dot' }, { label: 'Robot below it', color: C.muted, shape: 'dot' }])
  // the area between the two lines: what the risk costs on the left and earns on the right
  f.g.append('path').attr('d', line([[even, SAFE.points], [1, RISKY.points], [1, SAFE.points]]) + 'Z').attr('fill', C.s1).attr('fill-opacity', 0.12)
  f.g.append('path').attr('d', line([[even, SAFE.points], [0, 0], [0, SAFE.points]]) + 'Z').attr('fill', C.muted).attr('fill-opacity', 0.25)
  xAxis(f, x, { label: 'Share of matches that end with a scale', format: fmt.pct, ticks: 5 })
  yAxis(f, y, { label: 'Endgame points per match', values: [0, 5, 10, 15] })
  f.g.append('path').attr('d', line([[0, SAFE.points], [1, SAFE.points]])).attr('stroke', C.ink2).attr('stroke-width', 2)
  f.g.append('path').attr('d', line([[0, 0], [1, RISKY.points]])).attr('stroke', C.s2).attr('stroke-width', 2.5)

  f.g.append('text').attr('class', 'strong').attr('x', f.w).attr('y', y(SAFE.points) + 16).attr('text-anchor', 'end').text(`${SAFE.name}: ${SAFE.points} points`)
  const small = f.w < 500, mid = small ? 0.6 : 0.72, slope = (Math.atan2(y(RISKY.points) - y(0), f.w) * 180) / Math.PI
  f.g.append('text').attr('class', 'strong').attr('transform', `translate(${x(mid) + (small ? 8 : 0)},${y(mid * RISKY.points) + 18}) rotate(${slope})`).attr('text-anchor', 'middle').text(`${small ? '' : `${RISKY.name}: `}${RISKY.points} × chance`)
  f.g.append('line').attr('class', 'ref').attr('x1', x(even)).attr('x2', x(even)).attr('y1', y(SAFE.points)).attr('y2', f.h)
  f.g.append('circle').attr('cx', x(even)).attr('cy', y(SAFE.points)).attr('r', 6).attr('fill', C.surface).attr('stroke', C.ink).attr('stroke-width', 2.5)
  f.g.append('text').attr('class', 'strong').attr('x', x(even) + 9).attr('y', f.h - 28).style('font-size', '13px').text(`Break-even at ${fmt.pct(even)}`)
  f.g.append('text').attr('class', 'soft').attr('x', x(even) + 9).attr('y', f.h - 12).text(`${SAFE.points} ÷ ${RISKY.points}: one success in ${fmt.auto(1 / even)}`)

  const spots = [...groupBy(rows, (d) => `${d.rate} ${d.points}`).values()].map((g) => ({ ...g[0], teams: g.map((d) => d.team), n: g.length }))
  const px = (d) => x(d.rate), py = (d) => y(d.points), r = (d) => 5 * Math.sqrt(d.n)
  const climb = d3.range(0, 1, 0.01).map((rate) => ({ rate, points: RISKY.points * rate }))   // keeps names off the rising line
  const dots = f.g.append('g').selectAll('circle').data(spots).join('circle').attr('cx', px).attr('cy', py).attr('r', r)
    .attr('fill', (d) => (d.points > SAFE.points ? C.s1 : C.muted)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  labelPoints(f, spots.filter((d) => d.rate > even), { x: px, y: py, r: 6, text: (d) => d.teams.join(', '), max: small ? 3 : 6, avoid: [...spots, ...climb] })
  tip(dots, (d) => ({ title: d.points > SAFE.points ? d.teams.join(', ') : 'Robot below the safe option', rows: [['Matches with a scale', `${d.scales} of ${d.matches}`], ['Matches with a challenge', d.challenges], ['Endgame points per match', fmt.one(d.points)]] }))
}

export function takeaway(rows) {
  const over = rows.filter((d) => d.rate > even), best = rows.filter((d) => d.points === rows[0].points)
  return `A scale beats a safe challenge once it works more than one time in ${fmt.auto(1 / even)}. Of the ${rows.length} robots that scaled here, ${over.length} ended more than ${fmt.pct(even)} of their matches with one, and they averaged ${fmt.one(d3.mean(over, (d) => d.points))} endgame points. ${best.length > 3 ? `${best.length} robots` : best.map((d) => d.team).join(' and ')} led with ${fmt.one(rows[0].points)}.`
}
