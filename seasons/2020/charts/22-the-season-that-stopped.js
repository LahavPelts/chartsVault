import { d3, frame, xAxis, yAxis, legend, bar, tip, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2020-22',
  title: 'How much of the 2020 season was lost?',
  question: 'How many matches were played before the season stopped, compared with a full year?',
  form: 'Ghost bars',
  family: 'time',
  data: 'season_calendar.csv',
  scope: 'All official events in the world, 2019 and 2020, matches per competition week',
  shape: '[{ week, ghost, value, ghostEvents, events }] one row per competition week',
  read: 'Filled bars are matches played in 2020. The empty outlines are the ghosts: the same week in 2019, a full season. Week 8 is the championship. In March 2020 all events were stopped because of the COVID-19 pandemic. The 2020 calendar was a little different, so the ghosts show a normal year, not the exact plan.',
  adapt: 'Good for any plan against reality: last year and this year, target and result. Set FULL and SHORT to two years of your data.',
}

const FULL = 2019, SHORT = 2020

export function prepare({ season_calendar }) {
  const find = (year, week) => season_calendar.find((r) => r.year === year && r.week === week)
  return season_calendar.filter((r) => r.year === FULL).map(({ week, matches, events }) => ({
    week, ghost: matches, value: find(SHORT, week)?.matches ?? 0, ghostEvents: events, events: find(SHORT, week)?.events ?? 0,
  }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 400, margin: { top: 30, right: 10, bottom: el.clientWidth < 560 ? 42 : 26 } }), small = f.w < 500
  const x = d3.scaleBand(rows.map((d) => d.week), [0, f.w]).padding(small ? 0.2 : 0.28), y = d3.scaleLinear([0, d3.max(rows, (d) => Math.max(d.ghost, d.value)) * 1.06], [f.h, 0])
  const top = (d) => y(Math.max(d.ghost, d.value)), mid = (d) => x(d.week) + x.bandwidth() / 2
  const last = rows.findLast((d) => d.value > 0), stop = x(last.week) + x.step() - (x.step() - x.bandwidth()) / 2

  legend(f, [{ label: '2020, played', color: C.s1 }, { label: '2019, a full season', color: C.ink2, shape: 'ring' }]).select('i.ring').style('border-radius', '2px')
  xAxis(f, x, { format: (w) => (small ? w : `Week ${w}`), label: small ? 'Competition week' : undefined })
  yAxis(f, y, { label: 'Matches played in the week' })
  f.g.append('g').selectAll('path').data(rows.filter((d) => d.value)).join('path')
    .attr('d', (d) => bar(x(d.week), y(d.value), x.bandwidth(), f.h - y(d.value), 'up')).attr('fill', C.s1)
  f.g.append('g').selectAll('path').data(rows).join('path').attr('d', (d) => bar(x(d.week), y(d.ghost), x.bandwidth(), f.h - y(d.ghost), 'up')).attr('fill', 'none')
    .attr('stroke', C.ink2).attr('stroke-width', 1.5)
  f.g.append('g').selectAll('text').data(rows.filter((d) => d.value)).join('text').attr('class', 'strong halo').attr('x', mid).attr('y', (d) => y(d.value) - 7)
    .attr('text-anchor', 'middle').text((d) => fmt.int(d.value))

  f.g.append('line').attr('class', 'ref').attr('x1', stop).attr('x2', stop).attr('y1', -14).attr('y2', f.h)
  f.g.append('text').attr('class', 'strong halo').attr('x', stop + 7).attr('y', -5).style('font-size', '12px').text('season stopped')
  const hits = f.g.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.week)).attr('width', x.bandwidth()).attr('y', top)
    .attr('height', (d) => f.h - top(d)).attr('fill', 'transparent')
  tip(hits, (d) => ({
    title: `Week ${d.week}`,
    rows: [['2020', `${fmt.int(d.value)} matches, ${d.events} events`, C.s1], ['2019', `${fmt.int(d.ghost)} matches, ${d.ghostEvents} events`]],
  }))
}

export function takeaway(rows) {
  const played = d3.sum(rows, (d) => d.value), full = d3.sum(rows, (d) => d.ghost), early = (key) => fmt.int(d3.sum(rows.slice(0, 2), (d) => d[key]))
  return `Teams played ${fmt.int(played)} matches in 2020, only ${fmt.pct(played / full)} of the ${fmt.int(full)} played in 2019. Weeks 1 and 2 were normal, with ` +
    `${early('value')} matches against ${early('ghost')} the year before, so nearly all of the loss came later.`
}
