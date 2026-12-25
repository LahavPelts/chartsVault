import { d3, frame, xAxis, yAxis, refLine, legend, tip, C, fmt } from '../../../lib/vault.js'
import { sortBy } from '../../../lib/data.js'
import { loess, median } from '../../../lib/stats.js'

export const meta = {
  id: '2025-07',
  title: 'How much weaker is every later pick?',
  question: 'What can you expect from the robot you get at each place in the draft?',
  form: 'Expected value by pick',
  family: 'ranking',
  data: ['teams.csv', 'epa_history.csv'],
  scope: 'Israel district championship 2025, one draft of 16 picks',
  shape: '[{ pick, round, alliance, team, name, value, expected, spare }] one row per pick, in draft order',
  read: 'Picks run from left to right. In round one alliance 1 chooses first; in round two the order turns around and alliance 8 chooses first. A dot is the robot’s rating just before the draft: EPA, the points a robot adds in one match. The line is the smooth trend, the value you can expect at that place. The dashed line is the best robot that nobody picked. This is one event, so take the shape from it and not the exact numbers.',
  adapt: 'Needs a draft with alliance and pick filled in. Change EVENT, or use your own pick score as value to see where your list runs dry.',
}

const EVENT = '2025iscmp'
const ALLIANCES = 8

export function prepare({ teams, epa_history }) {
  const rating = new Map(sortBy(epa_history.filter((r) => r.event === EVENT && r.match.startsWith('qm')), 'seq').map((r) => [r.team, r.epa]))   // the last qualification match stays
  const here = teams.filter((t) => t.event === EVENT), place = (t) => (t.pick === 1 ? t.alliance : 2 * ALLIANCES + 1 - t.alliance)
  const picks = sortBy(here.filter((t) => t.pick === 1 || t.pick === 2), place), values = picks.map((t) => rating.get(t.team))
  const expected = loess(picks.map(place), values, { span: 0.7 }), spare = d3.max(here.filter((t) => t.pick === null), (t) => rating.get(t.team))
  return picks.map((t, i) => ({ pick: place(t), round: t.pick, alliance: t.alliance, team: t.team, name: t.name, value: values[i], expected: expected[i], spare }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 400, margin: { top: 40, right: 20 } }), n = rows.length
  const x = d3.scaleLinear([0.5, n + 0.5], [0, f.w]), y = d3.scaleLinear([0, d3.max(rows, (d) => d.value)], [f.h, 0]).nice()
  legend(f, [{ label: 'Robot picked', color: C.s1, shape: 'dot' }, { label: 'Expected value', color: C.s2, shape: 'line' }, { label: 'Best robot not picked', color: C.ink2, shape: 'dash' }])
  const second = f.g.append('rect').attr('x', x(ALLIANCES + 0.5)).attr('width', f.w - x(ALLIANCES + 0.5)).attr('height', f.h).attr('fill', C.faint)
  xAxis(f, x, { label: 'Place in the draft', values: f.w > 400 ? rows.map((d) => d.pick) : [1, 4, 8, 12, 16], format: d3.format('d') })
  yAxis(f, y, { label: 'Points added per match (EPA)' })
  second.lower()
  f.g.append('g').selectAll('text').data([1, 2]).join('text').attr('class', 'soft').attr('x', (r) => x(r === 1 ? ALLIANCES / 2 + 0.5 : ALLIANCES * 1.5 + 0.5)).attr('y', 14)
    .attr('text-anchor', 'middle').text((r) => `${r === 1 ? 'First' : 'Second'} round`)
  refLine(f, { y: rows[0].spare, scale: y, label: `${fmt.one(rows[0].spare)}`, anchor: 'start' })

  f.g.append('path').attr('d', d3.line((d) => x(d.pick), (d) => y(d.expected)).curve(d3.curveMonotoneX)(rows)).attr('fill', 'none').attr('stroke', C.s2).attr('stroke-width', 2)
  const px = (d) => x(d.pick), py = (d) => y(d.value)
  const dots = f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', px).attr('cy', py).attr('r', 6).attr('fill', C.s1).attr('stroke', C.surface)
    .attr('stroke-width', 1.5)
  const named = rows.filter((d, i) => d.value > d.spare && (f.w > 500 || i % 2 === 0))   // no team numbers below the dashed line
  f.g.append('g').attr('text-anchor', 'middle').selectAll('text').data(named).join('text').attr('class', 'halo').style('font-weight', 500)
    .attr('x', px).attr('y', (d) => py(d) + (d.value > d.expected ? -11 : 20)).text((d) => d.team)
  tip(dots, (d) => ({ title: `Pick ${d.pick}: ${d.team} ${d.name}`, rows: [['Picked by', `alliance ${d.alliance}`], ['Rating before the draft', fmt.one(d.value)], ['Expected here', fmt.one(d.expected)]] }))
}

export function takeaway(rows) {
  const middle = (round) => median(rows.filter((d) => d.round === round).map((d) => d.value)), below = rows.filter((d) => d.value < d.spare).length
  const late = below ? ` ${below === 1 ? 'One pick was' : `${below} picks were`} rated below the best robot nobody took, so the last picks were not simply the best robots left.` : ''
  return `The middle first-round pick adds ${fmt.one(middle(1))} points a match and the middle second-round pick ${fmt.one(middle(2))}, a drop of ${fmt.pct(1 - middle(2) / middle(1))}.${late}`
}
