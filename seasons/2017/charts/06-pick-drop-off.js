import { d3, frame, xAxis, yAxis, legend, bar, tip, C, fmt } from '../../../lib/vault.js'
import { rank, sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2017-06',
  title: 'Where does the pick list drop off?',
  question: 'Between which two places on the list do you lose the most by waiting one more pick?',
  form: 'Gap-to-next bars',
  family: 'ranking',
  data: 'teams.csv',
  scope: 'Carson division 2017, the 24 highest-rated of 68 robots',
  shape: '[{ place, team, name, rating, gap, next }] one row per robot, best first',
  read: 'Each bar is how many points per match you lose if you get the next robot on the list instead of this one. A tall bar is a cliff: try to get that robot or one before it. A row of short bars is a plateau: those robots are worth about the same, so there is no hurry. Ratings are EPA, the points a robot adds to a match, estimated from official scores. An estimate can be off by 10 points or more, so a cliff is a strong hint, not proof.',
  adapt: 'Use your own pick list score as rating. BIG is how many cliffs get a colour and a name.',
}

const EVENT = '2017cars', SHOW = 24, BIG = 2

export function prepare({ teams }) {
  const list = rank(teams.filter((t) => t.event === EVENT), 'epa', { name: 'place' })
  return list.slice(0, SHOW).map((t, i) => ({ place: t.place, team: t.team, name: t.name, rating: t.epa, gap: t.epa - list[i + 1].epa, next: list[i + 1].team }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 380, margin: { top: 24, left: 34, right: 8 } })
  const x = d3.scaleBand(rows.map((d) => d.place), [0, f.w]).padding(0.25), y = d3.scaleLinear([0, 1.18 * d3.max(rows, (d) => d.gap)], [f.h, 0])
  const cliffs = sortBy(rows, 'gap', 'desc').slice(0, BIG), small = f.w < 500, color = (d) => (cliffs.includes(d) ? C.s2 : C.muted)

  legend(f, [{ label: `${BIG} biggest drops`, color: C.s2 }, { label: 'Other places', color: C.muted }])
  xAxis(f, x, { label: 'Place on the list', values: rows.map((d) => d.place).filter((p) => !small || p === 1 || p % 4 === 0) })
  yAxis(f, y, { label: 'Points per match lost by taking the next robot' })

  const marks = f.g.append('g').selectAll('path').data(rows).join('path')
    .attr('d', (d) => bar(x(d.place), y(d.gap), x.bandwidth(), Math.max(1, f.h - y(d.gap)), 'up')).attr('fill', color)
  const names = f.g.append('g').selectAll('g').data(cliffs).join('g').attr('transform', (d) => `translate(${small && d === rows[0] ? 0 : x(d.place) + x.bandwidth() / 2},${y(d.gap)})`).attr('text-anchor', (d) => (small && d === rows[0] ? 'start' : 'middle'))
  names.append('text').attr('class', 'strong halo').attr('y', -19).text((d) => fmt.one(d.gap))
  names.append('text').attr('class', 'halo').attr('y', -6).text((d) => (small ? d.team : `after ${d.team}`))
  tip(marks, (d) => ({ title: `${fmt.nth(d.place)}: ${d.team} ${d.name}`, rows: [['Rating', fmt.one(d.rating)], [`Lead over ${d.next}`, fmt.one(d.gap)]] }))
}

export function takeaway(rows) {
  const cliff = d3.greatest(rows, (d) => d.gap), after = rows.filter((d) => d.place > cliff.place).slice(0, 12)
  const spread = after.length > 1 ? after[0].rating - after.at(-1).rating : Infinity
  const flat = spread < cliff.gap ? ` After that the list is flat: ${after.length} places together cover only ${fmt.one(spread)} points, so waiting costs little.` : ''
  return `The cliff is after place ${cliff.place}: ${cliff.team} is worth ${fmt.one(cliff.gap)} points a match more than ${cliff.next}.${flat}`
}
