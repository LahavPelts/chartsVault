import { d3, frame, xAxis, yAxis, legend, tip, inkOn, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'

export const meta = {
  id: '2017-38',
  title: 'Can we trust the scouting?',
  question: 'Do the points in the scouting notes match the points on the official scoreboard?',
  form: 'Scouted versus official scatter',
  family: 'quality',
  data: ['scouting_calb4201.csv', 'matches.csv'],
  scope: 'Los Angeles Regional 2017, matches 1 to 56, 93 alliances with all three robots scouted',
  shape: '[{ official, scouted, alliances, matches: [\'qm3 red\'] }] one row per pair of values',
  read: 'Each bubble is a group of alliances with the same two numbers; a bigger bubble means more alliances, and the number inside the biggest ones counts them. On the diagonal the notes and the scoreboard agree. Above it the scouts wrote down more than the scoreboard shows, below it less. More is not always a mistake: a gear can be delivered but never installed in time. Only rotor and climb points are compared. Rotors come from scouted gears: 2, 6 and 12 deliveries allow two, three and four rotors.',
  adapt: 'Rewrite scoutedPoints() and officialPoints() with next season’s actions. Keep only alliances where every robot was scouted.',
}

const EVENT = '2017calb', CLIMB = 50, ROTOR = 40, AUTO_BONUS = 20
const DELIVERIES = [0, 2, 6, 12]   // gears robots must bring for rotors 1 to 4; one spare gear waits on the airship
const scoutedPoints = (robots) => {
  const gears = d3.sum(robots, (r) => r.teleop_gears + r.auto_gear), rotors = DELIVERIES.filter((n) => gears >= n).length
  return ROTOR * rotors + (robots.some((r) => r.auto_gear) ? AUTO_BONUS : 0) + CLIMB * d3.sum(robots, (r) => r.climb)
}
const officialPoints = (m) => m.auto_rotor_points + m.teleop_rotor_points + m.takeoff_points

export function prepare({ scouting_calb4201, matches }) {
  const official = new Map(matches.filter((m) => m.event === EVENT).map((m) => [`${m.match} ${m.alliance}`, officialPoints(m)]))
  const pairs = [...groupBy(scouting_calb4201, (r) => `${r.match} ${r.alliance}`)].filter(([, g]) => g.length === 3)
    .map(([key, g]) => ({ key, official: official.get(key), scouted: scoutedPoints(g) }))
  return [...groupBy(pairs, (p) => `${p.official}/${p.scouted}`).values()]
    .map((g) => ({ official: g[0].official, scouted: g[0].scouted, alliances: g.length, matches: g.map((p) => p.key) }))
}

export function draw(el, rows) {
  const phone = el.clientWidth < 500, f = frame(el, { height: phone ? 380 : 500, margin: { top: 26, right: 14 } })
  const top = d3.max(rows, (d) => Math.max(d.official, d.scouted)) + 25
  const x = d3.scaleLinear([0, top], [0, f.w]), y = d3.scaleLinear([0, top], [f.h, 0]), r = d3.scaleSqrt([0, d3.max(rows, (d) => d.alliances)], [0, phone ? 13 : 19])
  const exact = (d) => d.official === d.scouted

  legend(f, [{ label: 'Notes and scoreboard agree', color: C.s1, shape: 'dot' }, { label: 'They differ', color: C.s2, shape: 'dot' }])
  f.g.append('path').attr('fill', C.faint).attr('d', `M${[[0, 0], [0, CLIMB], [top - CLIMB, top], [top, top], [top, top - CLIMB], [CLIMB, 0]].map(([a, b]) => [x(a), y(b)]).join('L')}Z`)
  xAxis(f, x, { label: 'Official points from rotors and climbs' })
  yAxis(f, y, { label: 'Points according to the scouts', grid: false })
  f.g.append('line').attr('class', 'ref').attr('x1', x(0)).attr('y1', y(0)).attr('x2', x(top)).attr('y2', y(top))

  const marks = f.g.append('g').selectAll('circle').data(d3.sort(rows, (d) => -d.alliances)).join('circle')
    .attr('cx', (d) => x(d.official)).attr('cy', (d) => y(d.scouted)).attr('r', (d) => Math.max(4, r(d.alliances)))
    .attr('fill', (d) => (exact(d) ? C.s1 : C.s2)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(rows.filter((d) => !phone && r(d.alliances) >= 11)).join('text').attr('class', 'strong').attr('text-anchor', 'middle')
    .attr('x', (d) => x(d.official)).attr('y', (d) => y(d.scouted) + 4).style('fill', (d) => inkOn(exact(d) ? C.s1 : C.s2)).text((d) => d.alliances)
  tip(marks, (d) => ({ title: `${d.alliances} ${d.alliances === 1 ? 'alliance' : 'alliances'}`, rows: [['Official', d.official], ['Scouted', d.scouted], ['Difference', fmt.signed(d.scouted - d.official, 0)], ['Example', d.matches[0]]] }))

  const note = (px, py, text, anchor = 'start') => f.g.append('text').attr('class', 'soft').attr('x', px).attr('y', py).attr('text-anchor', anchor).text(text)
  note(8, 14, 'scouts wrote more')
  note(f.w - 4, f.h - 12, 'scouts wrote less', 'end')
  if (!phone) note(x(top - 46), y(top - 100), 'pale band: at most', 'middle').append('tspan').attr('x', x(top - 46)).attr('dy', 14).text('one climb apart')
}

export function takeaway(rows) {
  const all = d3.sum(rows, (d) => d.alliances), count = (limit) => d3.sum(rows, (d) => (Math.abs(d.scouted - d.official) <= limit ? d.alliances : 0))
  const bias = d3.sum(rows, (d) => (d.scouted - d.official) * d.alliances) / all
  const lean = Math.abs(bias) < 5 ? `Differences go both ways, so the average is off by only ${fmt.one(Math.abs(bias))} points.` : `On average the notes run ${fmt.one(Math.abs(bias))} points too ${bias > 0 ? 'high' : 'low'}.`
  const verdict = count(0) / all > 0.8 ? 'Yes' : count(CLIMB) / all > 0.8 ? 'Roughly, but not to the point' : 'Not much'
  return `${verdict}. The notes match the scoreboard exactly for ${count(0)} of ${all} alliances and are at most one climb (${CLIMB} points) off for ${count(CLIMB)}. ${lean}`
}
