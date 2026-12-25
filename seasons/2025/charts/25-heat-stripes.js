import { d3, frame, rampLegend, seq, tip, C, fmt } from '../../../lib/vault.js'
import { sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2025-25',
  title: 'Can you see the season heat up?',
  question: 'Did events score more and more from the first week to the championship?',
  form: 'Heat stripes',
  family: 'time',
  data: 'events.csv',
  scope: 'All 203 official events of 2025, in order of their first day',
  shape: '[{ event, name, start, week, value, matches }] one row per event, oldest first',
  read: 'One stripe is one event, from the first of the season on the left to the final on the right. The stronger the orange, the higher the scores. The colour is the median score of an alliance: half of the scores were higher, half were lower. Events that began on the same day are next to each other, lowest first.',
  adapt: 'Works for any long series: matches of one event, or years of one team. Leave the axes away, the colours are the message.',
}

export function prepare({ events }) {
  const rows = events.filter((e) => e.score_median !== null)
    .map((e) => ({ event: e.event, name: e.name, start: e.start, week: e.week, value: e.score_median, matches: e.matches }))
  return sortBy(sortBy(rows, 'value'), 'start')
}

export function draw(el, rows) {
  const f = frame(el, { height: 330, margin: { top: 40, left: 0, right: 0, bottom: 46 } }), narrow = f.w < 500
  const x = d3.scaleLinear([0, rows.length], [0, f.w]), color = seq(d3.extent(rows, (d) => d.value), 'o'), first = rows[0], last = rows.at(-1)
  rampLegend(f, color, { label: 'Median alliance score', format: fmt.int })

  // whole pixels, so no light gaps shine through between stripes
  const edge = (i) => Math.round(x(i))
  const stripes = f.g.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d, i) => edge(i)).attr('width', (d, i) => edge(i + 1) - edge(i))
    .attr('height', f.h).attr('fill', (d) => color(d.value))
  tip(stripes, (d) => ({ title: d.name, rows: [['Median score', fmt.int(d.value)], ['Week', d.week], ['First day', d.start], ['Matches', d.matches]] }))

  const day = d3.utcFormat('%-d %B'), note = (d, at, anchor, name) => {
    const t = f.g.append('text').attr('x', at).attr('y', -22).attr('text-anchor', anchor)
    t.append('tspan').attr('class', 'strong').style('font-size', '13px').style('font-weight', 650).text(`${name}: ${fmt.int(d.value)} points`)
    t.append('tspan').attr('class', 'soft').attr('x', at).attr('dy', 15).style('fill', C.ink2).text(day(new Date(d.start)))
  }
  note(first, 0, 'start', narrow ? 'First' : 'First event')
  note(last, f.w, 'end', narrow ? 'Last' : 'Last event')

  const weeks = d3.rollups(rows.map((d, i) => ({ ...d, i })), (g) => [edge(g[0].i), edge(g.at(-1).i + 1)], (d) => d.week)
    .map(([week, [from, to]]) => ({ week, from, to }))
  const g = f.g.append('g').attr('transform', `translate(0,${f.h})`).selectAll('g').data(weeks).join('g')
  g.append('path').attr('d', (d) => `M${d.from + 1.5},6v4H${d.to - 1.5}v-4`).attr('fill', 'none').attr('stroke', C.axis)
  g.append('text').attr('x', (d) => (d.from + d.to) / 2).attr('y', 26).attr('text-anchor', 'middle').attr('class', 'soft')
    .text((d) => (narrow ? d.week : d.to - d.from > 50 ? `Week ${d.week}` : `W${d.week}`))
  if (narrow) f.g.append('text').attr('class', 'soft').attr('x', f.w / 2).attr('y', f.h + 41).attr('text-anchor', 'middle').text('Week of the season')
}

export function takeaway(rows) {
  const of = (w) => d3.median(rows.filter((d) => d.week === w), (d) => d.value), weeks = [...new Set(rows.map((d) => d.week))], low = d3.least(weeks, of),
    last = weeks.at(-1), before = weeks.at(-2)
  return `A typical week ${weeks[0]} event had a median score of ${fmt.int(of(weeks[0]))}, week ${before} ${fmt.int(of(before))} and week ${last}, the championship, ${fmt.int(of(last))}.${low !== weeks[0] ? ` It was not a straight climb: week ${low} was the coolest with ${fmt.int(of(low))}.` : ''}`
}
