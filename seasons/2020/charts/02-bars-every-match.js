import { d3, frame, xAxis, yAxis, legend, bar, swarm, tip, seq, C, fmt } from '../../../lib/vault.js'
import { groupBy, top } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2020-02',
  title: 'Is that average real, or one lucky match?',
  question: 'Does a robot score its average every time, or does one great match pull the number up?',
  form: 'Bars with every match shown',
  family: 'comparison',
  data: 'scouting_6328_ctnct.csv',
  scope: 'Northern Connecticut 2020 (week 1), 76 qualification matches, the 9 robots that scored most',
  shape: '[{ team, average, without, matches: [{ match, value }] }] one row per robot, best first. without = average without its best match',
  read: 'The pale bar is a robot’s average number of power cells (foam balls) per match, counted by scouts. Every dot is one match; the orange dot is the best one. Dots close to the top of the bar mean you can trust the average. An orange dot far above the others means one match did a lot of the work.',
  adapt: 'Good for any number you write down in every match. Change VALUE and SHOW.',
}

const VALUE = 'cells'
const SHOW = 9
const PALE = seq([0, 1])(0.2)

export function prepare({ scouting_6328_ctnct: scouting }) {
  const robots = [...groupBy(scouting, 'team')].map(([team, g]) => {
    const matches = top(g.map((r) => ({ match: r.match, value: r[VALUE] })), g.length, 'value')
    return { team, average: mean(matches.map((m) => m.value)), without: mean(matches.slice(1).map((m) => m.value)), matches }
  })
  return top(robots, SHOW, 'average')
}

export function draw(el, rows) {
  const narrow = el.clientWidth < 500, r = narrow ? 3 : 4.5
  const f = frame(el, { height: 400, margin: { top: 24, left: 30, right: 4 } })
  const x = d3.scaleBand(rows.map((d) => d.team), [0, f.w]).padding(0.14)
  const y = d3.scaleLinear([0, 1.08 * d3.max(rows, (d) => d.matches[0].value)], [f.h, 0])

  legend(f, [{ label: 'Average of all matches', color: PALE }, { label: 'One match', color: C.s1, shape: 'dot' }, { label: 'Best match', color: C.s2, shape: 'dot' }])
  xAxis(f, x, { label: 'Team number' })
  yAxis(f, y, { label: 'Power cells scored' })
  f.g.append('g').selectAll('path').data(rows).join('path')
    .attr('d', (d) => bar(x(d.team), y(d.average), x.bandwidth(), f.h - y(d.average), 'up')).attr('fill', PALE)

  // equal matches sit side by side, so no match hides another
  const dots = rows.flatMap((d) => swarm(d.matches.map((m, i) => ({ ...m, team: d.team, average: d.average, best: i === 0 })), { pos: (m) => y(m.value), r }))
  const marks = f.g.append('g').selectAll('circle').data(dots).join('circle')
    .attr('cx', (d) => x(d.team) + x.bandwidth() / 2 + d.offset).attr('cy', (d) => y(d.value)).attr('r', r)
    .attr('fill', (d) => (d.best ? C.s2 : C.s1)).attr('stroke', C.surface).attr('stroke-width', narrow ? 0.5 : 1)
  tip(marks, (d) => ({ title: `${d.team}, ${d.match}`, rows: [['Power cells', d.value, d.best ? C.s2 : C.s1], ['Average', fmt.one(d.average), PALE]] }))
}

export function takeaway(rows) {
  const lucky = d3.greatest(rows, (d) => (d.average - d.without) / d.average), lead = rows[0]
  const above = lead.matches.filter((m) => m.value > rows[1].average).length
  return `${lead.team} earns its average: it beat the average of every other robot in ${above} of its ${lead.matches.length} matches. ${lucky.team} needs a second look: without its best match, its average falls from ${fmt.one(lucky.average)} to ${fmt.one(lucky.without)}.`
}
