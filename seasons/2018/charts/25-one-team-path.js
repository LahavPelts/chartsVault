import { d3, frame, xAxis, yAxis, legend, labelPoints, tip, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2018-25',
  title: 'Where did this team find more points?',
  question: 'Did the team keep improving in autonomous or in driver control?',
  form: 'Connected scatter',
  family: 'relationship',
  data: 'epa_history.csv',
  scope: 'Team 1323 MadTown Robotics, 53 matches of 2018',
  shape: '[{ match, event, auto, teleop }] one row per match, in the order played',
  read: 'Each dot is the team’s rating after one match, and the line joins the dots in the order they were played. Moving right means better in autonomous, moving up means better in driver control. A rating (EPA) is the points a robot adds per match, from official results. All teams start low, so part of the first jump is the rating catching up.',
  adapt: 'Change TEAM and name its events in EVENTS. Any two numbers that change together over time work.',
}

const TEAM = 1323
const EVENTS = { '2018cada': 'Sacramento', '2018cafr': 'Central Valley', '2018roe': 'Championship division', '2018cmptx': 'Championship final field' }
const COLORS = [C.s1, C.s2, C.s3, C.ink]

export function prepare({ epa_history }) {
  return epa_history.filter((r) => r.team === TEAM).sort((a, b) => a.seq - b.seq)
    .map((r) => ({ match: r.seq, name: r.match, event: EVENTS[r.event] ?? r.event, auto: r.auto_epa, teleop: r.teleop_epa }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 480, margin: { top: 28, left: 46, right: 24 } }), small = f.w < 420
  const pad = (key, by) => { const [lo, hi] = d3.extent(rows, (d) => d[key]); return [lo - by, hi + by] }
  const x = d3.scaleLinear(pad('auto', 1.5), [0, f.w]), y = d3.scaleLinear(pad('teleop', 4), [f.h, 0])
  const px = (d) => x(d.auto), py = (d) => y(d.teleop), events = d3.groups(rows, (d) => d.event)
  const color = (name) => COLORS[events.findIndex(([e]) => e === name) % COLORS.length]

  legend(f, events.map(([name], i) => ({ label: `${i + 1}. ${name}`, color: color(name), shape: 'dot' })))
  xAxis(f, x, { label: 'Rating in autonomous (points per match)', grid: true })
  yAxis(f, y, { label: 'Rating in driver control (points per match)' })

  // each piece of the path takes the colour of the event it was played at
  const steps = d3.pairs(rows).map(([a, b]) => ({ a, b }))
  f.g.append('g').attr('stroke-width', 2).attr('stroke-linecap', 'round').selectAll('line').data(steps).join('line')
    .attr('x1', (d) => px(d.a)).attr('y1', (d) => py(d.a)).attr('x2', (d) => px(d.b)).attr('y2', (d) => py(d.b)).attr('stroke', (d) => color(d.b.event)).attr('opacity', 0.6)
  const marks = f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', px).attr('cy', py).attr('r', small ? 3.5 : 4.5)
    .attr('fill', (d) => color(d.event)).attr('stroke', C.surface).attr('stroke-width', 1)

  const ends = [{ ...rows[0], text: 'Start of the season' }, { ...rows.at(-1), text: 'Last match' }, ...events.slice(0, -1).map(([, g], i) => ({ ...g.at(-1), text: `End of event ${i + 1}` }))]
  f.g.append('g').attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 2).selectAll('circle').data(ends).join('circle').attr('cx', px).attr('cy', py).attr('r', 7)
  labelPoints(f, ends, { x: px, y: py, r: 8, size: 12, text: (d) => d.text, avoid: rows })
  tip(marks, (d) => ({ title: `Match ${d.match} of ${rows.length}`, rows: [['Event', `${d.event} ${d.name}`, color(d.event)], ['Autonomous', fmt.one(d.auto)], ['Driver control', fmt.one(d.teleop)]] }))
}

export function takeaway(rows) {
  const last = rows.at(-1), end = rows.findLast((d) => d.event === rows[0].event)
  const auto = last.auto - end.auto, teleop = last.teleop - end.teleop, driving = teleop > auto
  const change = (a, b) => (fmt.int(a) === fmt.int(b) ? `stayed at ${fmt.int(a)}` : `went from ${fmt.int(a)} to ${fmt.int(b)}`)
  return `After the first event, the autonomous rating ${change(end.auto, last.auto)} points and driver control ${change(end.teleop, last.teleop)}. The extra points came from ${driving ? 'driving' : 'autonomous'}, not from ${driving ? 'autonomous' : 'driving'}.`
}
