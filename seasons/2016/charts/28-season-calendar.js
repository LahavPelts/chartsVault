import { d3, frame, rampLegend, roomFor, seq, inkOn, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'

export const meta = {
  id: '2016-28',
  title: 'When is the season busiest?',
  question: 'On which days and in which weeks do most events start?',
  form: 'Calendar heat map',
  family: 'time',
  data: 'events.csv',
  scope: 'All 135 official events in the world, 2016',
  shape: '[{ date, weekday, week, events, teams }] one row per day, Monday first',
  read: 'Read it like a wall calendar: one row per week, named after its Monday. The small number is the day of the month, the big number is how many events started that day, and a stronger colour means more. The first day is often only for setup, with matches on the days after.',
  adapt: 'Any list with a date works: practice sessions, parts deliveries, scouting reports per day.',
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function prepare({ events }) {
  const starts = groupBy(events, 'start'), dates = events.map((e) => new Date(`${e.start}T00:00Z`))
  const first = d3.utcMonday(d3.min(dates)), end = d3.utcMonday.offset(d3.utcMonday(d3.max(dates)), 1)
  return d3.utcDays(first, end).map((day) => {
    const date = day.toISOString().slice(0, 10), g = starts.get(date) ?? []
    return { date, weekday: DAYS[(day.getUTCDay() + 6) % 7], week: d3.utcMonday.count(first, day), events: g.length, teams: d3.sum(g, (e) => e.teams) }
  })
}

const weeks = (rows) => [...groupBy(rows, 'week').values()].map((g) => ({ week: g[0].week, from: g[0].date, events: d3.sum(g, (d) => d.events), teams: d3.sum(g, (d) => d.teams) }))
const dayName = (date) => d3.utcFormat('%b %-d')(new Date(date))

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 520, totals = weeks(rows)
  const note = (d) => (small || !d.events ? String(d.events || '') : `${d.events} event${d.events === 1 ? '' : 's'}, ${fmt.int(d.teams)} teams`)
  const f = frame(el, { height: totals.length * 42 + 26, margin: { top: 22, left: small ? 50 : 56, right: roomFor(totals.map(note), { size: 13 }), bottom: 4 } })
  const x = d3.scaleBand(DAYS, [0, f.w]).padding(0.05), y = d3.scaleBand(totals.map((d) => d.week), [0, f.h]).padding(0.08)
  const color = seq([1, d3.max(rows, (d) => d.events)]), fill = (d) => (d.events ? color(d.events) : C.faint)

  rampLegend(f, color, { label: 'Events starting that day' })
  f.g.append('g').selectAll('text').data(DAYS).join('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('x', (d) => x(d) + x.bandwidth() / 2).attr('y', -8).text((d) => d)
  const cells = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${x(d.weekday)},${y(d.week)})`)
  cells.append('rect').attr('width', x.bandwidth()).attr('height', y.bandwidth()).attr('rx', 3).attr('fill', fill)
  cells.append('text').attr('x', 5).attr('y', 13).style('font-size', '10px').style('fill', (d) => (d.events ? inkOn(fill(d)) : C.ink2)).text((d) => (d.date.endsWith('-01') ? dayName(d.date) : +d.date.slice(8)))
  cells.filter((d) => d.events).append('text').attr('text-anchor', 'middle').attr('x', x.bandwidth() * (small ? 0.62 : 0.5)).attr('y', y.bandwidth() / 2 + (small ? 9 : 6))
    .style('font-size', small ? '14px' : '16px').style('font-weight', 650).style('fill', (d) => inkOn(fill(d))).text((d) => d.events)
  tip(cells, (d) => ({ title: `${d.weekday}, ${dayName(d.date)}`, rows: [['Events starting', d.events, fill(d)], ['Teams at them', fmt.int(d.teams)]] }), { focus: false })

  const middle = (d) => y(d.week) + y.bandwidth() / 2 + 4, most = d3.max(totals, (d) => d.events)
  f.g.append('g').selectAll('text').data(totals).join('text').attr('class', 'strong').attr('x', -10).attr('text-anchor', 'end').attr('y', middle).style('font-size', '12px').text((d) => dayName(d.from))
  f.g.append('g').selectAll('text').data(totals).join('text').attr('x', f.w + 8).attr('y', middle).attr('class', (d) => (d.events === most ? 'strong' : 'soft')).style('font-size', '12px').text(note)
}

export function takeaway(rows) {
  const best = d3.greatest(weeks(rows), (d) => d.events), total = d3.sum(rows, (d) => d.events)
  const early = d3.sum(rows.filter((d) => ['Wed', 'Thu', 'Fri'].includes(d.weekday)), (d) => d.events)
  return `The week of ${dayName(best.from)} was the busiest: ${best.events} events started, with ${fmt.int(best.teams)} teams. ${early} of the ${total} events began on a Wednesday, Thursday or Friday.`
}
