import { d3, frame, xAxis, yAxis, labelPoints, legend, nearest, C } from '../../../lib/vault.js'
import { rank, sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2025-14',
  title: 'Does the ranking put the best robots on top?',
  question: 'Who is much better than its place in the ranking says?',
  form: 'Rank-rank scatter',
  family: 'relationship',
  data: 'teams.csv',
  scope: 'Milstein division 2025, all 75 robots, 10 qualification matches each',
  shape: '[{ team, name, official, rating, better }] one row per robot, best rating first',
  read: 'Each dot is a robot. From left to right is its place by rating: EPA, the points a robot adds in one match. From top to bottom is its place in the official qualification ranking. On the diagonal both places are the same. A robot far below the diagonal is better than its ranking says; it may have had a hard schedule or few bonus points. Those are the ones to know before alliance selection. The rating is from the end of the event.',
  adapt: 'Change EVENT. You can also put your own pick list in place of EPA and see where you disagree with the ranking.',
}

const EVENT = '2025mil'
const HIDDEN = 20   // this many places below its rating is worth a name
const CAPTAINS = 8

export function prepare({ teams }) {
  const rated = rank(teams.filter((t) => t.event === EVENT), 'epa', { name: 'rating' })
  return rated.map((t) => ({ team: t.team, name: t.name, official: t.rank, rating: t.rating, better: t.rank - t.rating }))
}

export function draw(el, rows) {
  const wide = el.clientWidth > 500, f = frame(el, { height: wide ? 560 : 420, margin: { top: 26, left: 44, right: 16 } }), n = rows.length, r = wide ? 5.5 : 4
  const x = d3.scaleLinear([0, n + 1], [0, f.w]), y = d3.scaleLinear([0, n + 1], [0, f.h]), places = [1, ...d3.range(10, n + 1, wide ? 10 : 20)]
  const hidden = (d) => d.better >= HIDDEN && d.rating <= n / 2   // only the stronger half gets a name
  legend(f, [{ label: `Strong robot, ranked at least ${HIDDEN} places lower`, color: C.s2, shape: 'dot' }, { label: 'All other robots', color: C.muted, shape: 'dot' }])
  f.g.append('path').attr('d', `M0,0L0,${f.h}L${f.w},${f.h}Z`).attr('fill', C.faint)
  xAxis(f, x, { label: 'Place by rating (EPA)', values: places })
  yAxis(f, y, { label: 'Official ranking', values: places, grid: false })
  f.g.append('line').attr('class', 'ref').attr('x2', f.w).attr('y2', f.h)
  f.g.append('text').attr('class', 'soft').attr('x', 10).attr('y', f.h - 12).text('Better than its ranking')
  f.g.append('text').attr('class', 'soft').attr('x', f.w - 6).attr('y', 14).attr('text-anchor', 'end').text('Ranked higher than its rating')

  const px = (d) => x(d.rating), py = (d) => y(d.official), shown = sortBy(rows, hidden)
  f.g.append('g').selectAll('circle').data(shown).join('circle').attr('cx', px).attr('cy', py).attr('r', r).attr('fill', (d) => (hidden(d) ? C.s2 : C.muted))
    .attr('stroke', C.surface).attr('stroke-width', 1.5)
  const leaders = rows.filter((d) => d.rating <= CAPTAINS && d.official <= CAPTAINS)
  labelPoints(f, [...sortBy(rows.filter(hidden), 'better', 'desc'), ...(wide ? leaders : [])], { x: px, y: py, r, text: (d) => d.team, avoid: rows })
  nearest(f, rows, { x: px, y: py, r }, (d) => ({ title: `${d.team} ${d.name}`, rows: [['Official ranking', d.official], ['Place by rating', d.rating]] }))
}

export function takeaway(rows) {
  const both = rows.filter((d) => d.rating <= CAPTAINS && d.official <= CAPTAINS).length, most = d3.greatest(rows.filter((d) => d.rating <= CAPTAINS), (d) => d.better)
  return `${both === CAPTAINS ? 'At the top it does' : 'Only partly'}: ${both} of the ${CAPTAINS} best-rated robots were also in the top ${CAPTAINS} of the ranking. The biggest surprise among them is ${most.team}, number ${most.rating} by rating but ranked ${most.official} of ${rows.length}. A team that only reads the ranking would miss it.`
}
