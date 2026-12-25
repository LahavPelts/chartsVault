import { d3, frame, rampLegend, tip, seq, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { median } from '../../../lib/stats.js'

export const meta = {
  id: '2026-21',
  title: 'How did scores wind up to the Championship?',
  question: 'Did every week score more than the one before?',
  form: 'Spiral timeline',
  family: 'time',
  data: 'events.csv',
  scope: 'All events of 2026, one block per event',
  shape: '[{ event, name, week, start, score, type, from, to }] one row per event in time order; from and to are turns of the spiral',
  read: 'Start in the middle and follow the spiral clockwise. One turn is one week of competition, and every block is one event. Darker (or brighter in dark mode) means a higher typical score: the median, which half of the alliance scores beat. Inside a week the events stand in order of their first day, and events of the same day from low to high. Blocks are wider in weeks with fewer events. Weeks 6 and 7 include the district championships, where only the better teams play.',
  adapt: 'Any event list with a week, a start date and one number works. For one team, use one turn per event and one block per match.',
}

const GAP = 0.09, WIDEST = 0.115   // part of each turn kept free for the week number, and the widest block

export function prepare({ events }) {
  const weeks = groupBy(d3.sort(events, (e) => e.week, (e) => e.start, (e) => e.score_median), 'week')
  return [...weeks].flatMap(([week, g], turn) => {
    const width = Math.min(WIDEST, (1 - GAP) / g.length)
    return g.map((e, i) => ({ event: e.event, name: e.name, week, start: e.start, score: e.score_median, type: e.type, from: turn + GAP / 2 + i * width, to: turn + GAP / 2 + (i + 1) * width }))
  })
}

export function draw(el, rows) {
  const size = Math.min(el.clientWidth || 720, 580), f = frame(el, { height: size, margin: { top: 4, right: 4, bottom: 4, left: 4 } }), turns = Math.ceil(d3.max(rows, (d) => d.to))
  const cx = f.w / 2, cy = f.h / 2, R = Math.min(f.w, f.h) / 2, r0 = R * 0.2, pitch = (R - r0) / (turns + 1), color = seq([0, 500])
  const radius = (t) => r0 + pitch * t, point = (t, out) => { const a = 2 * Math.PI * t, r = radius(t) + out; return [cx + r * Math.sin(a), cy - r * Math.cos(a)] }
  const band = (d) => { const side = d3.range(0, 9).map((i) => d.from + ((d.to - d.from) * i) / 8); return d3.line()([...side.map((t) => point(t, 1)), ...side.reverse().map((t) => point(t, pitch - 2))]) + 'Z' }
  rampLegend(f, color, { label: size > 500 ? 'Typical alliance score (median)' : 'Median score', format: (v) => (v ? `${v}+` : '0') })

  const marks = f.g.append('g').selectAll('path').data(rows).join('path').attr('d', band).attr('fill', (d) => color(d.score)).attr('stroke', C.surface)
    .attr('stroke-width', size > 500 ? 1 : 0.5)
  const weeks = [...groupBy(rows, 'week').keys()].map((week, turn) => ({ week, at: point(turn, pitch / 2) }))
  f.g.append('g').selectAll('text').data(weeks).join('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('x', (d) => d.at[0]).attr('y', (d) => d.at[1] + 4)
    .style('font-size', size > 500 ? '13px' : '10px').text((d) => d.week)
  f.g.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('x', cx).attr('y', cy - 2).selectAll('tspan').data(['Week 1', 'starts here']).join('tspan')
    .attr('x', cx).attr('dy', (d, i) => i * 13).style('font-size', size > 500 ? '11px' : '9.5px').text((d) => d)
  tip(marks, (d) => ({ title: d.name, rows: [['Week', d.week], ['First day', d.start], ['Median score', fmt.int(d.score)]] }), { focus: false })
}

export function takeaway(rows) {
  const typical = (week) => median(rows.filter((d) => d.week === week).map((d) => d.score)), weeks = [...new Set(rows.map((d) => d.week))], last = weeks.at(-1)
  const jump = d3.greatest(weeks.slice(1), (w) => typical(w) - typical(w - 1)), then = rows.filter((d) => d.week === jump), strong = then.filter((d) => d.type === 'district_cmp').length
  return `The typical event went from a median of ${fmt.int(typical(weeks[0]))} points in week ${weeks[0]} to ${fmt.int(typical(last))} in week ${last}, the Championship. ` +
    `The biggest step came in week ${jump}, from ${fmt.int(typical(jump - 1))} to ${fmt.int(typical(jump))}` +
    `${strong > then.length / 2 ? `: ${strong} of its ${then.length} events were district championships, where only the better teams play.` : '.'}`
}
