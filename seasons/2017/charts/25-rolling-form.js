import { d3, frame, xAxis, yAxis, legend, tip, textWidth, C, fmt } from '../../../lib/vault.js'
import { robotRows, rollingMean, sortBy, withinGroup } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2017-25',
  title: 'Is this alliance partner getting better?',
  question: 'Do the scores of a team’s alliances rise during the season, or do they only jump up and down?',
  form: 'Rolling average',
  family: 'time',
  data: ['matches.csv', 'events.csv'],
  scope: 'Team 5654 in 2017, 40 matches at three of its events (two more events are not in the file)',
  shape: '[{ game, event, place, match, score, usual, form }] one row per match in the order played, usual = average of all alliances at the event, form = average of the last 5',
  read: 'Each dot is the score of the alliance the team played in, without playoff bonus points. The line is the average of the last 5 matches, so one lucky match cannot move it far. The dashed line is the average of all alliances at that event. It goes up too, because partners are stronger at bigger events. A robot that really gets better moves further above the dashed line.',
  adapt: 'Set TEAM. A longer WINDOW gives a calmer line that reacts later. Use your own scouted points per robot to leave the partners out.',
}

const TEAM = 5654
const WINDOW = 5
const PLACES = { district: 'District event', district_cmp: 'District champs', einstein: 'World finals' }

export function prepare({ matches, events }) {
  const type = new Map(events.map((e) => [e.event, e.type]))
  const points = (m) => m.score - m.playoff_bonus, usual = d3.rollup(matches, (g) => mean(g.map(points)), (m) => m.event)
  const rows = sortBy(robotRows(matches).filter((m) => m.team === TEAM), 'time').map((m, i) => ({
    all: 'season', game: i + 1, event: m.event, place: PLACES[type.get(m.event)] ?? m.event, match: m.match, score: points(m), usual: usual.get(m.event),
  }))
  return withinGroup(rows, 'all', 'score', 'form', (v, i) => (i < WINDOW - 1 ? null : rollingMean(WINDOW)(v, i)))
}

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 26, right: 40, bottom: 78 } }), small = f.w < 500
  const x = d3.scaleLinear([0.5, rows.length + 0.5], [0, f.w]), y = d3.scaleLinear([0, d3.max(rows, (d) => d.score)], [f.h, 12]).nice()
  const stops = [...d3.group(rows, (d) => d.event).values()].map((g) => ({ place: g[0].place, usual: g[0].usual, from: g[0].game - 0.5, to: g.at(-1).game + 0.5 }))

  legend(f, [{ label: 'One match', color: C.muted, shape: 'dot' }, { label: `Average of the last ${WINDOW} matches`, color: C.s1, shape: 'line' }, { label: 'All alliances at the event', color: C.ink2, shape: 'dash' }])
  xAxis(f, x, { label: 'Matches in the order played' }).select('.axis-label').attr('y', 68)
  yAxis(f, y, { label: 'Alliance score' })

  // a bracket under the axis for every event
  const stop = f.g.append('g').selectAll('g').data(stops).join('g').attr('transform', `translate(0,${f.h + 30})`)
  stop.append('rect').attr('x', (d) => x(d.from) + 2).attr('width', (d) => x(d.to) - x(d.from) - 4).attr('height', 3).attr('fill', C.muted)
  stop.append('text').attr('class', 'strong').attr('x', (d) => Math.min((x(d.from) + x(d.to)) / 2, f.w + 34 - textWidth(d.place, 11, 650) / 2)).attr('y', 17).attr('text-anchor', 'middle').text((d) => d.place)
  f.g.append('g').selectAll('line').data(stops.slice(1)).join('line').attr('x1', (d) => x(d.from)).attr('x2', (d) => x(d.from)).attr('y2', f.h + 30).attr('stroke', C.axis)

  f.g.append('g').selectAll('line').data(stops).join('line').attr('class', 'ref').attr('x1', (d) => x(d.from) + 2).attr('x2', (d) => x(d.to) - 2).attr('y1', (d) => y(d.usual)).attr('y2', (d) => y(d.usual))

  const dots = f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.game)).attr('cy', (d) => y(d.score)).attr('r', small ? 4 : 5)
    .attr('fill', C.muted).attr('stroke', C.surface).attr('stroke-width', 1.5)
  const form = rows.filter((d) => d.form !== null), last = form.at(-1), first = form[0]
  f.g.append('path').attr('d', d3.line((d) => x(d.game), (d) => y(d.form))(form)).attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 3).attr('stroke-linejoin', 'round').style('pointer-events', 'none')
  const end = f.g.append('g').style('pointer-events', 'none').selectAll('g').data([first, last]).join('g').attr('transform', (d) => `translate(${x(d.game)},${y(d.form)})`)
  end.append('circle').attr('r', 5).attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 2)
  end.append('text').attr('class', 'strong halo').attr('x', (d) => (d === last ? 9 : 0)).attr('y', (d) => (d === last ? 5 : 21)).attr('text-anchor', (d) => (d === last ? 'start' : 'middle')).style('font-size', '15px').text((d) => fmt.int(d.form))
  tip(dots, (d) => ({ title: `${d.place}, ${d.match}`, rows: [['Alliance score', d.score], [`Last ${WINDOW} matches`, d.form === null ? 'too early' : fmt.int(d.form), C.s1], ['All alliances here', fmt.int(d.usual)]] }))
}

export function takeaway(rows) {
  const form = rows.filter((d) => d.form !== null), first = form[0], last = form.at(-1), rise = last.form - first.form
  const start = `The ${WINDOW}-match average of ${TEAM} went from ${fmt.int(first.form)} to ${fmt.int(last.form)} points.`, level = `from ${fmt.int(first.usual)} at its first event to ${fmt.int(last.usual)} at its last`
  if (rise <= 0) return `${start} That is no sign of getting better.`
  if (last.usual - first.usual > rise / 2) return `${start} But the average of all alliances also rose, ${level}. So the rise alone does not prove that the robot got better.`
  return `${start} The average of all alliances changed much less, ${level}. So the team probably did get better.`
}
