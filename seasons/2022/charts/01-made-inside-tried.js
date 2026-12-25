import { d3, frame, xAxis, yAxis, legend, bar, tip, seq, roomFor, C, fmt } from '../../../lib/vault.js'
import { summarise, top, uniqueBy } from '../../../lib/data.js'
import { mean, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2022-01',
  title: 'How many of its shots does each robot make?',
  question: 'Which top scorers waste few balls, and which ones score a lot only because they shoot a lot?',
  form: 'Bar inside a bar',
  family: 'comparison',
  data: ['scouting_wildstang.csv', 'teams.csv'],
  scope: 'Newton division 2022, the 12 robots that made the most upper hub shots in teleop',
  shape: '[{ team, name, tried, made, accuracy, matches }] averages per match, one row per robot, most balls made first',
  read: 'The wide pale bar is every ball the robot shot at the upper hub in one match (teleop only). The thin strong bar inside is the balls that went in. '
    + 'The pale part that sticks out is misses. Accuracy is made divided by tried. Scouts counted the balls and missed about one in ten at this event, so compare robots with each other.',
  adapt: 'Works for any tried and made pair: notes shot and scored, climbs started and finished. Change the two sums in prepare().',
}

const EVENT = '2022new', SHOW = 12

export function prepare({ scouting_wildstang, teams }) {
  const names = new Map(uniqueBy(teams, 'team').map((t) => [t.team, t.name]))
  const robots = summarise(scouting_wildstang.filter((r) => r.event === EVENT), 'team', {
    name: (g) => names.get(g[0].team),
    tried: (g) => mean(g.map((r) => r.teleop_high_made + r.teleop_high_missed)),
    made: (g) => mean(g.map((r) => r.teleop_high_made)),
    accuracy: (g) => sum(g.map((r) => r.teleop_high_made)) / sum(g.map((r) => r.teleop_high_made + r.teleop_high_missed)),
    matches: (g) => g.length,
  })
  return top(robots, SHOW, 'made')
}

export function draw(el, rows) {
  const f = frame(el, { height: 26 + rows.length * 33 + 42, margin: { top: 26, left: roomFor(rows.map((d) => d.team), { size: 12 }), right: 46 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.tried)], [0, f.w]), y = d3.scaleBand(rows.map((d) => d.team), [0, f.h]).padding(0.3)
  const pale = seq([0, 1])(0.3), inner = 9, middle = (d) => y(d.team) + y.bandwidth() / 2

  legend(f, [{ label: 'Balls shot', color: pale }, { label: 'Balls made', color: C.s1 }])
  xAxis(f, x, { label: 'Upper hub balls per match', grid: true })
  yAxis(f, y).selectAll('text').style('font-size', '12px')
  const robots = f.g.append('g').selectAll('g').data(rows).join('g')
  robots.append('path').attr('d', (d) => bar(0, y(d.team), x(d.tried), y.bandwidth())).attr('fill', pale)
  robots.append('path').attr('d', (d) => bar(0, middle(d) - inner / 2, x(d.made), inner, 'right', 2)).attr('fill', C.s1)

  f.g.append('text').attr('class', 'soft').attr('x', f.w + 40).attr('y', -10).attr('text-anchor', 'end').text('Accuracy')
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong').attr('x', (d) => x(d.tried) + 7).attr('y', (d) => middle(d) + 5)
    .style('font-size', '13px').text((d) => fmt.pct(d.accuracy))
  tip(robots, (d) => ({ title: `${d.team} ${d.name}`, rows: [['Shot per match', fmt.one(d.tried), pale], ['Made per match', fmt.one(d.made), C.s1], ['Accuracy', fmt.pct(d.accuracy)], ['Matches', d.matches]] }))
}

export function takeaway(rows) {
  const best = rows[0], busy = d3.greatest(rows, (d) => d.tried), sharp = d3.greatest(rows, (d) => d.accuracy)
  if (busy === best) return `${best.team} shoots the most, ${fmt.one(best.tried)} balls a match, and makes ${fmt.pct(best.accuracy)} of them. The best aim belongs to ${sharp.team} with ${fmt.pct(sharp.accuracy)}.`
  return `${busy.team} shoots the most, ${fmt.one(busy.tried)} balls a match, but ${best.team} still makes more: ${fmt.one(best.made)} against ${fmt.one(busy.made)}. The reason is aim, ${fmt.pct(best.accuracy)} against ${fmt.pct(busy.accuracy)}.`
}
