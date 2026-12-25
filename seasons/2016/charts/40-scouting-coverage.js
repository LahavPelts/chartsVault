import { d3, frame, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2016-40',
  title: 'Which matches did we forget to scout?',
  question: 'Does every robot in every match have a scouting record, and where are the holes?',
  form: 'Coverage matrix',
  family: 'quality',
  data: ['scouting_cpr3663.csv', 'matches.csv'],
  scope: 'Glacier Peak district event 2016, 76 qualification matches',
  shape: '[{ number, seat, alliance, station, state, robot }] one row per robot in a match; robot is given only where the record is missing or wrong',
  read: 'Each column is a match and each row is one place on the field: red 1 to 3, blue 1 to 3. Six scouts watch one robot each, so every square should be filled. We compared the scouting table with the official schedule. “Wrong number” is a record whose team or alliance does not fit the schedule, usually a typing error. Records of robots that were absent or stopped working are complete too: they say why there is nothing to count.',
  adapt: 'Needs only your scouting export and the match schedule. Run it at lunch on the first day: a hole found early can still be filled from video.',
}

const EVENT = '2016wasno'
const STATES = { scouted: 'Scouted', absent: 'Scouted: no show', dead: 'Scouted: dead robot', wrong: 'Wrong number', missing: 'Not scouted' }

export function prepare({ scouting_cpr3663, matches }) {
  const records = groupBy(scouting_cpr3663.filter((r) => r.event === EVENT), 'match')
  const schedule = matches.filter((m) => m.event === EVENT && m.level === 'qm')
  const rows = schedule.flatMap((m) => [m.team1, m.team2, m.team3].map((team, i) => {
    const inMatch = records.get(m.match) ?? [], own = inMatch.find((r) => r.team === team && r.alliance === m.alliance)
    const misfit = !own && inMatch.some((r) => !r.in_schedule && (r.team === team || r.alliance === m.alliance))
    const state = own ? (own.no_show ? 'absent' : own.dead_bot ? 'dead' : 'scouted') : misfit ? 'wrong' : 'missing'
    return { number: m.num, seat: `${m.alliance === 'red' ? 'Red' : 'Blue'} ${i + 1}`, alliance: m.alliance, station: i + 1, state, robot: own ? '' : team }
  }))
  return sortBy(sortBy(rows, 'station'), (d) => d.number + (d.alliance === 'red' ? 0 : 0.5))
}

export function draw(el, rows) {
  const small = el.clientWidth < 520, left = 46, right = 52, last = d3.max(rows, (d) => d.number), per = small ? 19 : 38   // matches per block
  const blocks = d3.range(Math.ceil(last / per)), size = Math.min(20, (el.clientWidth - left - right) / per), step = 6 * size + 5 + 34
  const f = frame(el, { height: blocks.length * step - 8, margin: { top: 22, left, right, bottom: 0 } })
  const seats = [...new Set(rows.map((d) => d.seat))], sy = (d) => Math.floor((d.number - 1) / per) * step + seats.indexOf(d.seat) * size + (d.alliance === 'blue' ? 5 : 0), sx = (d) => ((d.number - 1) % per) * size
  const color = { scouted: C.s1, absent: C.s1, dead: C.s1, wrong: C.s4, missing: C.s2 }
  const sign = { scouted: '', absent: 'M-3,0H3', dead: 'M-1,-1H1V1H-1Z', wrong: 'M0,-3.5V1M0,3V4', missing: 'M-3,-3L3,3M3,-3L-3,3' }
  const square = (sel, state, s) => sel.attr('width', s).attr('height', s).attr('rx', 2).attr('fill', (d) => color[state(d)]).attr('fill-opacity', (d) => (['absent', 'dead'].includes(state(d)) ? 0.4 : 1))
  const mark = (sel, state) => sel.attr('d', (d) => sign[state(d)]).attr('fill', 'none').attr('stroke', (d) => (['wrong', 'missing'].includes(state(d)) ? 'var(--on-light)' : C.ink)).attr('stroke-width', 1.8)

  const key = f.head.append('div').attr('class', 'vc-legend').selectAll('span').data(Object.keys(STATES)).join('span'), swatch = key.append('svg').attr('width', 14).attr('height', 14)
  square(swatch.append('rect'), (s) => s, 14)
  mark(swatch.append('path').attr('transform', 'translate(7,7)'), (s) => s)
  key.append('em').style('font-style', 'normal').text((s) => STATES[s])
  const lost = groupBy(rows.filter((d) => d.state === 'missing'), 'number'), empty = (n) => lost.get(n)?.length === seats.length
  const edges = [...lost.keys()].filter((n) => empty(n) && !(empty(n - 1) && empty(n + 1)))   // first and last match of every hole, named on the axis
  const near = (n) => edges.some((e) => e !== n && Math.abs(e - n) < 3)
  const block = f.g.append('g').selectAll('g').data(blocks).join('g').attr('transform', (b) => `translate(0,${b * step})`)
  block.selectAll('.seat').data(seats).join('text').attr('x', -8).attr('y', (s, i) => (i + 0.5) * size + (i > 2 ? 5 : 0) + 4).attr('text-anchor', 'end').text((s) => s)
  block.selectAll('.match').data((b) => d3.range(b * per + 1, Math.min(last, (b + 1) * per) + 1).filter((n) => (n % (small ? 5 : 10) === 0 && n > b * per + 3) || n === b * per + 1).filter((n) => !near(n)).concat(edges.filter((n) => Math.floor((n - 1) / per) === b))).join('text')
    .attr('class', (n) => (edges.includes(n) ? 'strong' : 'soft')).attr('text-anchor', 'middle').attr('x', (n) => (((n - 1) % per) + 0.5) * size).attr('y', -6).text((n) => n)
  block.append('text').attr('class', 'soft').attr('x', per * size + 6).attr('y', -6).text('complete')
  block.selectAll('.total').data((b) => seats.map((s) => { const g = rows.filter((d) => d.seat === s && Math.floor((d.number - 1) / per) === b); return g.filter((d) => d.state !== 'missing' && d.state !== 'wrong').length / g.length })).join('text')
    .attr('class', (p) => (p < 1 ? 'strong' : 'soft')).attr('x', per * size + 6).attr('y', (p, i) => (i + 0.5) * size + (i > 2 ? 5 : 0) + 4).text((p) => fmt.pct(p))

  const cells = square(f.g.append('g').selectAll('rect').data(rows).join('rect').attr('x', sx).attr('y', sy), (d) => d.state, size - 2)
  mark(f.g.append('g').style('pointer-events', 'none').selectAll('path').data(rows.filter((d) => sign[d.state])).join('path')
    .attr('transform', (d) => `translate(${sx(d) + size / 2 - 1},${sy(d) + size / 2 - 1})`), (d) => d.state)
  tip(cells, (d) => ({ title: `Match ${d.number}, ${d.seat.toLowerCase()}`, rows: [['Record', STATES[d.state]], ...(d.robot ? [['Robot', d.robot]] : [])] }))
}

export function takeaway(rows) {
  const missing = rows.filter((d) => d.state === 'missing'), wrong = rows.filter((d) => d.state === 'wrong').length, last = d3.max(rows, (d) => d.number)
  const empty = [...groupBy(missing, 'number')].filter(([, g]) => g.length === 6).map(([n]) => n), first = d3.min(empty), atEnd = empty.length > 1 && last - first + 1 === empty.length
  const where = atEnd ? `matches ${first} to ${last}, the last ones of the event, which nobody scouted` : `${empty.length} ${empty.length === 1 ? 'match' : 'matches'} that nobody scouted`
  return `${fmt.pct(1 - (missing.length + wrong) / rows.length)} of all ${rows.length} records are there and fit the schedule. ${empty.length ? `${empty.length * 6} of the ${missing.length} missing ones come from ${where}.` : `${missing.length} are missing.`} ${wrong} more ${wrong === 1 ? 'has' : 'have'} a wrong number.`
}
