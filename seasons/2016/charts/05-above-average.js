import { d3, frame, yAxis, bar, tip, diverge, C, fmt } from '../../../lib/vault.js'
import { sortBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2016-05',
  title: 'Who is above the average, and by how much?',
  question: 'How far is each robot from the average robot at this event?',
  form: 'Diverging bars from the average',
  family: 'comparison',
  data: 'teams.csv',
  scope: 'Silicon Valley Regional 2016, all 64 robots',
  shape: '[{ place, team, value, difference }] one row per robot, best first',
  read: 'Every bar is one robot, best on the left. Bars start at the event average: up is better than average, down is worse. The rating is EPA, the points a robot adds in one match. Robots below the average are shown without a team number.',
  adapt: 'Works for any number per robot. Swap the average for the median, or for your own robot, to ask a different question.',
}

const EVENT = '2016casj'

export function prepare({ teams }) {
  const here = sortBy(teams.filter((t) => t.event === EVENT), 'epa', 'desc'), average = mean(here.map((t) => t.epa))
  return here.map((t, i) => ({ place: i + 1, team: t.epa > average ? t.team : 'not named', value: t.epa, difference: t.epa - average }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 400, margin: { top: 26, left: 36, right: 6, bottom: 10 } })
  const x = d3.scaleBand(rows.map((d) => d.place), [0, f.w]).padding(0.16), [low, high] = d3.extent(rows, (d) => d.difference)
  const y = d3.scaleLinear([low, 1.05 * high], [f.h, 0]), size = Math.max(-low, high), color = diverge([-size / 2, 0, size / 2])
  const average = rows[0].value - rows[0].difference
  // names go to the right of a bar, so only bars that stand clear of the next one get a name
  const clear = rows.filter((d, i) => i < 8 && d.difference > 0 && y(rows[i + 1].difference) - y(d.difference) > 11)

  yAxis(f, y, { label: 'Points per match above or below the average', format: (v) => fmt.signed(v, 0) || '0' })
  const marks = f.g.append('g').selectAll('path').data(rows).join('path')
    .attr('d', (d) => bar(x(d.place), Math.min(y(0), y(d.difference)), x.bandwidth(), Math.abs(y(d.difference) - y(0)), d.difference > 0 ? 'up' : 'down'))
    .attr('fill', (d) => color(d.difference))
  f.g.append('line').attr('x2', f.w).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', C.ink2).attr('stroke-width', 1.5)
  f.g.append('text').attr('class', 'soft').attr('x', f.w).attr('y', y(0) - 7).attr('text-anchor', 'end').text(`event average: ${fmt.one(average)} points`)
  const names = f.g.append('g').selectAll('text').data(clear).join('text').attr('x', (d) => x(d.place) + x.bandwidth() + 5).attr('y', (d) => y(d.difference) + 8)
  names.append('tspan').style('font-weight', 650).text((d) => d.team)
  names.append('tspan').attr('dx', 6).style('fill', C.ink2).text((d) => fmt.signed(d.difference, 0))
  tip(marks, (d) => ({
    title: d.difference > 0 ? `Team ${d.team}` : 'A robot below the average',
    rows: [['Points per match', fmt.one(d.value)], ['From the average', fmt.signed(d.difference)], ['Place', `${d.place} of ${rows.length}`]],
  }))
}

export function takeaway(rows) {
  const above = rows.filter((d) => d.difference > 0), far = above.filter((d) => d.difference > 2 * d3.deviation(rows, (r) => r.difference))
  const stars = far.length ? `${far.length === 1 ? 'One star robot pulls' : `The top ${far.length} pull`} the average up` : 'The best robots pull the average up'
  return `Only ${above.length} of ${rows.length} robots are above the average. ${stars}: ${rows[0].team} alone is ${fmt.one(rows[0].difference)} points above it, so a robot just under the average is still a normal robot.`
}
