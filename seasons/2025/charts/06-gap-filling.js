import { d3, frame, xAxis, yAxis, legend, choose, memory, bar, tip, cat, roomFor, C, fmt } from '../../../lib/vault.js'
import { summarise, sortBy } from '../../../lib/data.js'
import { mean, quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2025-06',
  title: 'Which partner fills our gaps best?',
  question: 'Who adds the points we are missing, not the points we already have?',
  form: 'Gap-filling bars',
  family: 'ranking',
  data: 'scouting_195.csv',
  scope: 'Hartford district event 2025, 39 robots in 78 qualification matches',
  shape: '[{ team, total, jobs: { "Auto": 8.3, ... } }] average points per match, one row per robot, best first',
  read: 'Choose your robot. The top bar shows how many points it is short of the target, job by job. The bars below show how much of that gap each partner would fill. Points above the target are not counted, so a partner who only repeats your strengths scores low. The target is what two very good robots do together: for each job, twice the points of a robot that beats 9 out of 10. Points come from scouts, who missed about one teleop point in eleven.',
  adapt: 'List next season’s jobs in JOBS as points per match. Replace the target rule in targets() with the points your alliance wants to reach.',
}

const START = 7127
const PARTNERS = 12
const CAGE = { deep: 12, shallow: 6, parked: 2, failed_deep: 2, failed_shallow: 2 }   // a failed climb still counts as parked
const JOBS = {
  'Auto': (r) => r.scouted_auto_points,
  'Coral': (r) => 2 * r.tele_coral_l1 + 3 * r.tele_coral_l2 + 4 * r.tele_coral_l3 + 5 * r.tele_coral_l4,
  'Algae': (r) => 6 * r.tele_algae_processor + 4 * r.tele_algae_net,
  'Climb': (r) => CAGE[r.endgame] ?? 0,
}

export function prepare({ scouting_195 }) {
  const robots = summarise(scouting_195.filter((r) => r.tele_coral !== null), 'team', {
    jobs: (g) => Object.fromEntries(Object.entries(JOBS).map(([job, points]) => [job, mean(g.map(points))])),
  })
  return sortBy(robots.map((d) => ({ team: d.team, total: d3.sum(Object.values(d.jobs)), jobs: d.jobs })), 'total', 'desc')
}

const targets = (rows) => Object.fromEntries(Object.keys(rows[0].jobs).map((job) => [job, 2 * quantile(rows.map((d) => d.jobs[job]), 0.9)]))

/** What our robot is short of, and how much of it every other robot fills. */
function fit(rows, team) {
  const goal = targets(rows), us = rows.find((d) => d.team === team), names = Object.keys(goal)
  const gap = Object.fromEntries(names.map((job) => [job, Math.max(0, goal[job] - us.jobs[job])]))
  const partners = rows.filter((d) => d !== us).map((d) => {
    const parts = Object.fromEntries(names.map((job) => [job, Math.min(gap[job], d.jobs[job])]))
    return { team: d.team, label: String(d.team), parts, own: d.jobs, sum: d3.sum(Object.values(parts)) }
  })
  return { gap: { label: 'Our gap', parts: gap, sum: d3.sum(Object.values(gap)) }, partners: sortBy(partners, 'sum', 'desc') }
}

export function draw(el, rows, ctx) {
  const state = memory(el, { team: START }), { gap, partners } = fit(rows, state.team), shown = partners.slice(0, PARTNERS)
  const names = Object.keys(gap.parts), color = cat(names)
  const f = frame(el, { height: 96 + shown.length * 26, margin: { top: 6, left: roomFor([gap.label, ...shown.map((d) => d.label)]) + 4, right: 42 } })
  choose(f, { label: 'Our robot', options: d3.sort(rows.slice(0, 20).map((d) => d.team)), value: state.team }, (v) => { state.team = v; draw(el, rows, ctx) })
  legend(f, names.map((n) => ({ label: n, color: color(n) })))

  const x = d3.scaleLinear([0, gap.sum], [0, f.w]), y = d3.scaleBand(shown.map((d) => d.label), [46, f.h]).padding(0.26)
  xAxis(f, x, { label: 'Points per match', grid: true })
  yAxis(f, y)
  f.g.append('text').attr('class', 'strong').attr('x', -8).attr('y', 18).attr('text-anchor', 'end').text(gap.label)
  f.g.append('line').attr('x1', -f.margin.left).attr('x2', f.w).attr('y1', 38).attr('y2', 38).attr('stroke', C.axis)

  const top = (d) => (d === gap ? 2 : y(d.label)), tall = (d) => (d === gap ? 24 : y.bandwidth())
  const blocks = [gap, ...shown].flatMap((d) => {
    let at = 0
    return names.map((job) => { const b = { d, job, value: d.parts[job], from: at }; at += b.value; return b }).filter((b) => x(b.value) > 2)
  })
  const marks = f.g.append('g').selectAll('path').data(blocks).join('path').attr('d', (b) => bar(x(b.from), top(b.d), x(b.value) - 2, tall(b.d), 'right', 0))
    .attr('fill', (b) => color(b.job))
  f.g.append('g').selectAll('text').data([gap, ...shown]).join('text').attr('class', 'strong').attr('x', (d) => x(d.sum) + 5)
    .attr('y', (d) => top(d) + tall(d) / 2 + 4).text((d) => fmt.one(d.sum))
  tip(marks, ({ d }) => (d === gap
    ? { title: `What ${state.team} is short of`, rows: names.map((n) => [n, fmt.one(gap.parts[n]), color(n)]) }
    : { title: `${d.team} fills ${fmt.pct(d.sum / gap.sum)} of the gap`, rows: names.map((n) => [n, `${fmt.one(d.parts[n])} of ${fmt.one(gap.parts[n])}`, color(n)]) }))
}

export function takeaway(rows) {
  const { gap, partners: [first, second] } = fit(rows, START), [job, points] = d3.greatest(Object.entries(gap.parts), (p) => p[1])
  const share = (d) => fmt.pct(d.sum / gap.sum), equal = share(first) === share(second)
  const best = equal ? `${first.team} and ${second.team} would each fill ${share(first)} of the gap` : `${first.team} would fill ${share(first)} of the gap and ${second.team} ${share(second)}`
  return `${START} is ${fmt.one(gap.sum)} points short of the target, most of all in ${job.toLowerCase()} (${fmt.one(points)}). ${best}, so there is still a job for the third robot.`
}
