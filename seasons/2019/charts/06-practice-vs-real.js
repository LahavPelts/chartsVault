import { d3, frame, xAxis, yAxis, legend, bar, tip, roomFor, C, fmt } from '../../../lib/vault.js'
import { groupBy, uniqueBy, top } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2019-06',
  title: 'Did practice day predict the real matches?',
  question: 'If a robot scored a lot on practice day, did it do the same when it counted?',
  form: 'Overlapping bars',
  family: 'comparison',
  data: ['scouting_4611_ohcl_practice.csv', 'scouting_4611_ohcl.csv'],
  scope: 'Buckeye Regional 2019, 30 practice and 90 qualification matches, robots with 2 or more practice matches',
  shape: '[{ team, practice, real, practiceMatches, realMatches }] one row per robot, highest average of both days first',
  read: 'The wide grey bar is practice day, the narrow blue bar is qualification. When the blue bar sticks out, the robot did better in real matches. Numbers are hatch panels and cargo placed per match, counted by scouts. Practice averages come from only 2 or 3 matches, so they jump around a lot.',
  adapt: 'Any before and after pair works: practice and qualification, first and second event, auto and teleop.',
}

const SHOW = 16, MIN_PRACTICE = 2
const pieces = (r) => d3.sum(Object.keys(r).filter((k) => /^(ss|tele)_/.test(k)), (k) => r[k])
const played = (reports) => groupBy(uniqueBy(reports.filter((r) => r.showed_up), (r) => `${r.match} ${r.team}`, 'last'), 'team')

export function prepare({ scouting_4611_ohcl_practice, scouting_4611_ohcl }) {
  const real = played(scouting_4611_ohcl)
  const rows = [...played(scouting_4611_ohcl_practice)].filter(([team, g]) => g.length >= MIN_PRACTICE && real.has(team))
    .map(([team, g]) => ({ team, practice: mean(g.map(pieces)), real: mean(real.get(team).map(pieces)), practiceMatches: g.length, realMatches: real.get(team).length }))
  return top(rows, SHOW, (d) => d.practice + d.real)
}

export function draw(el, rows) {
  const f = frame(el, { height: 50 + rows.length * 28, margin: { top: 4, left: roomFor(rows.map((d) => d.team)), right: 16 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => Math.max(d.practice, d.real))], [0, f.w]).nice()
  const y = d3.scaleBand(rows.map((d) => d.team), [0, f.h]).padding(0.2), thin = y.bandwidth() * 0.36
  legend(f, [{ label: 'Practice day', color: C.muted }, { label: 'Qualification matches', color: C.s1 }])
  xAxis(f, x, { label: 'Game pieces placed per match', grid: true })
  yAxis(f, y)

  const pair = f.g.append('g').selectAll('g').data(rows).join('g')
  pair.append('path').attr('d', (d) => bar(0, y(d.team), x(d.practice), y.bandwidth())).attr('fill', C.muted).attr('opacity', 0.6)
  pair.append('path').attr('d', (d) => bar(0, y(d.team) + (y.bandwidth() - thin) / 2, x(d.real), thin)).attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 1)
  tip(pair, (d) => ({ title: `Team ${d.team}`,
    rows: [[`Practice, ${d.practiceMatches} matches`, fmt.one(d.practice), C.muted], [`Qualification, ${d.realMatches} matches`, fmt.one(d.real), C.s1],
      ['Change', fmt.signed(d.real - d.practice)]] }))
}

export function takeaway(rows) {
  const miss = (d) => Math.abs(d.real - d.practice), close = rows.filter((d) => miss(d) <= 1.5), far = d3.greatest(rows, miss)
  return `${close.length / rows.length >= 0.75 ? 'Mostly yes' : 'Only roughly'}. For ${close.length} of these ${rows.length} robots practice was within 1.5 pieces of the real average. The biggest surprise is ${far.team}: ${fmt.one(far.practice)} pieces a match in practice, ${fmt.one(far.real)} when it counted, but it was seen in only ${far.practiceMatches} practice matches.`
}
