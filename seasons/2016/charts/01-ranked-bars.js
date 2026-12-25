import { d3, frame, xAxis, yAxis, bar, tip, roomFor, C, fmt } from '../../../lib/vault.js'
import { top } from '../../../lib/data.js'

export const meta = {
  id: '2016-01',
  title: 'Who scores the most?',
  question: 'Which robots add the most points to their alliance, and how big are the gaps?',
  form: 'Ranked bars',
  family: 'comparison',
  data: 'teams.csv',
  scope: 'Israel Regional 2016, the 15 strongest of 63 robots',
  shape: '[{ team, name, value, seed }] one row per robot, best first',
  read: 'Bar length is EPA, a rating worked out from official match results: the points a robot adds to its alliance in one match. The best robot is on top. Look at the steps between bars as well as the order.',
  adapt: 'Change EVENT and HOW_MANY, or put any other number per robot in value. Keep it to about 20 bars.',
}

const EVENT = '2016ista'
const HOW_MANY = 15

export function prepare({ teams }) {
  const rows = teams.filter((t) => t.event === EVENT).map((t) => ({ team: t.team, name: t.name, value: t.epa, seed: t.rank }))
  return top(rows, HOW_MANY, 'value')
}

export function draw(el, rows) {
  const wide = el.clientWidth > 500
  const label = (d) => (wide ? `${d.team} ${d.name}` : String(d.team))
  const f = frame(el, { height: rows.length * 26 + 52, margin: { top: 4, left: roomFor(rows.map(label)), right: 36 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.value)], [0, f.w])
  const y = d3.scaleBand(rows.map(label), [0, f.h]).padding(0.26)

  xAxis(f, x, { label: 'Points a robot adds per match (EPA)' })
  yAxis(f, y)
  const marks = f.g.append('g').selectAll('path').data(rows).join('path')
    .attr('d', (d) => bar(0, y(label(d)), x(d.value), y.bandwidth())).attr('fill', (d, i) => (i ? C.muted : C.s1))
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', (d, i) => (i ? 'soft' : 'strong'))
    .attr('x', (d) => x(d.value) + 6).attr('y', (d) => y(label(d)) + y.bandwidth() / 2 + 4).text((d) => fmt.one(d.value))
  tip(marks, (d) => ({
    title: `${d.team} ${d.name}`,
    rows: [['Points per match', fmt.one(d.value)], ['Behind the leader', fmt.one(rows[0].value - d.value)], ['Qualification rank', fmt.nth(d.seed)]],
  }))
}

export function takeaway(rows) {
  const [first, second] = rows, gap = first.value - second.value
  const start = `${first.team} adds ${fmt.one(first.value)} points a match, ${fmt.one(gap)} more than ${second.team} in second place`
  return first.seed === 1 ? `${start}. It also finished qualification in first place.`
    : `${start}. Yet it finished qualification only ${fmt.nth(first.seed)}: the official ranking counts wins and bonus points, not points scored.`
}
