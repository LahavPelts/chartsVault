import { d3, frame, yAxis, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { mean, median, meanInterval, sem } from '../../../lib/stats.js'

export const meta = {
  id: '2025-18',
  title: 'Does defence hurt every robot the same?',
  question: 'Do strong scorers and other robots lose equally when someone plays defence against them?',
  form: 'Interaction plot',
  family: 'relationship',
  data: 'scouting_195.csv',
  scope: 'Hartford event 2025, robots seen both with and without a defender against them',
  shape: '[{ team, group, free, defended, nFree, nDefended }] one row per robot',
  read: 'Each thick line joins two averages: missed coral per match without and with a defender. Thin lines are single robots. Parallel lines mean defence hurts both groups the same. If one line is steeper, defence hurts that group more. Every robot is compared with itself, because good robots get defended more often. Scouted counts.',
  adapt: 'Change MEASURE to any count per match, and the yes/no column to anything that can happen to a robot: a new driver, a broken part.',
}

const MEASURE = (r) => r.tele_coral_missed
const GROUPS = ['Strong scorers', 'Other robots'], COLORS = { [GROUPS[0]]: C.s2, [GROUPS[1]]: C.s1 }

export function prepare({ scouting_195 }) {
  const seen = scouting_195.filter((r) => r.tele_coral !== null && r.was_defended !== null && !r.no_show && !r.broke_down)
  const robots = [...groupBy(seen, 'team')].map(([team, g]) => ({
    team, coral: mean(g.map((r) => r.tele_coral)), yes: g.filter((r) => r.was_defended), no: g.filter((r) => !r.was_defended),
  }))
  const middle = median(robots.map((d) => d.coral)), avg = (g, f) => mean(g.map(f))
  return robots.filter((d) => d.yes.length && d.no.length).map((d) => ({
    team: d.team, group: d.coral >= middle ? GROUPS[0] : GROUPS[1], free: avg(d.no, MEASURE), defended: avg(d.yes, MEASURE),
    scoredFree: avg(d.no, (r) => r.tele_coral), scoredDefended: avg(d.yes, (r) => r.tele_coral), nFree: d.no.length, nDefended: d.yes.length,
  }))
}

const summary = (rows) => GROUPS.map((group) => {
  const g = rows.filter((d) => d.group === group)
  return {
    group, robots: g.length, matches: d3.sum(g, (d) => d.nDefended), change: meanInterval(g.map((d) => d.defended - d.free)),
    free: mean(g.map((d) => d.free)), defended: mean(g.map((d) => d.defended)),
  }
})

export function draw(el, rows) {
  const narrow = (el.clientWidth || 720) < 500, f = frame(el, { height: 420, margin: { top: 26, left: 34, right: narrow ? 128 : 182, bottom: 34 } })
  const x = d3.scalePoint(['free', 'defended'], [0, f.w]).padding(0.12), y = d3.scaleLinear([0, d3.max(rows, (d) => Math.max(d.free, d.defended))], [f.h, 0]).nice(),
    groups = summary(rows)
  yAxis(f, y, { label: 'Missed coral per match' })
  const line = (d) => `M${x('free')},${y(d.free)}L${x('defended')},${y(d.defended)}`

  f.g.append('g').attr('stroke', C.axis).selectAll('line').data(x.domain()).join('line').attr('x1', x).attr('x2', x).attr('y2', f.h)
  f.g.append('g').selectAll('text').data(x.domain()).join('text').attr('x', x).attr('y', f.h + 20).attr('text-anchor', 'middle').attr('class', 'strong')
    .text((k) => ({ free: narrow ? 'No defender' : 'Nobody defended it', defended: narrow ? 'Defended' : 'It was defended' }[k]))
  const thin = f.g.append('g').attr('fill', 'none').selectAll('path').data(rows).join('path').attr('d', line).attr('stroke', (d) => COLORS[d.group])
    .attr('stroke-width', 1.2).attr('opacity', 0.35)
  tip(thin, (d) => ({
    title: d.group === GROUPS[0] ? 'A strong scorer' : 'One of the others',
    rows: [['Missed, no defender', `${fmt.one(d.free)} (${d.nFree} matches)`], ['Missed, defended', `${fmt.one(d.defended)} (${d.nDefended} ${d.nDefended === 1 ? 'match' : 'matches'})`]],
  }), { focus: false })
  f.g.append('g').attr('fill', 'none').selectAll('path').data(groups).join('path').attr('d', line).attr('stroke', (d) => COLORS[d.group]).attr('stroke-width', 3.5)
  const dots = f.g.append('g').selectAll('circle').data(groups.flatMap((d) => x.domain().map((k) => ({ ...d, k })))).join('circle').attr('cx', (d) => x(d.k))
    .attr('cy', (d) => y(d[d.k])).attr('r', 6.5).attr('fill', (d) => COLORS[d.group]).attr('stroke', C.surface).attr('stroke-width', 2)
  tip(dots, (d) => ({ title: d.group, rows: [['No defender', fmt.two(d.free)], ['Defended', fmt.two(d.defended)], ['Robots', d.robots], ['Defended matches', d.matches]] }))

  const at = x('defended') + (narrow ? 14 : 22), notes = [...groups].sort((a, b) => b.defended - a.defended)
  const names = f.g.append('g').selectAll('g').data(notes).join('g')
    .attr('transform', (d, i) => `translate(${at},${(y(notes[0].defended) + y(notes[1].defended)) / 2 + (i ? 22 : -46)})`)
  names.append('line').attr('x2', 0).attr('y1', -9).attr('y2', 32).attr('stroke', (d) => COLORS[d.group]).attr('stroke-width', 3)
  names.append('text').attr('class', 'strong').attr('x', 9).text((d) => `${d.group}: ${fmt.signed(d.change.mean)}`)
  names.append('text').attr('class', 'soft').attr('x', 9).attr('y', 15)
    .text((d) => (narrow ? `95%: ${fmt.signed(d.change.low)} to ${fmt.signed(d.change.high)}` : `95% range ${fmt.signed(d.change.low)} to ${fmt.signed(d.change.high)}`))
  names.append('text').attr('class', 'soft').attr('x', 9).attr('y', 30).text((d) => (narrow ? `${d.robots} robots` : `${d.robots} robots, ${d.matches} defended matches`))
}

export function takeaway(rows) {
  const [a, b] = summary(rows), scored = (k) => mean(rows.filter((d) => d.group === GROUPS[0]).map((d) => d[k]))
  const change = (group) => rows.filter((d) => d.group === group).map((d) => d.defended - d.free)
  const gap = a.change.mean - b.change.mean, doubt = 2 * Math.hypot(...GROUPS.map((group) => sem(change(group))))   // about 95%
  const verdict = Math.abs(gap) > doubt ? 'So defence does not hurt both groups the same.' : 'With so few robots, that difference between the groups can still be luck.'
  return `With a defender near, strong scorers miss ${fmt.one(a.change.mean)} more coral a match and other robots ${fmt.one(b.change.mean)} more. ${verdict} Strong scorers still score as much: ${fmt.one(scored('scoredDefended'))} coral with a defender, ${fmt.one(scored('scoredFree'))} without.`
}
