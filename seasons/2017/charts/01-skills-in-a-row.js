import { d3, frame, xAxis, yAxis, legend, tip, cat, C, roomFor, fmt } from '../../../lib/vault.js'
import { top } from '../../../lib/data.js'

export const meta = {
  id: '2017-01',
  title: 'How do the top robots compare in each phase?',
  question: 'Two strong robots can have the same total. Does it come from auto, from teleop or from the climb?',
  form: 'Cleveland dot plot',
  family: 'comparison',
  data: 'teams.csv',
  scope: 'Israel district championship 2017, the 12 strongest of 45 robots',
  shape: '[{ team, name, total, Auto, Teleop, Climb }] one row per robot, best total first',
  read: 'Each row is one robot with three dots on the same points scale. Numbers beside dots mark the best of each phase. The total at the right is the robot’s EPA: the points it adds to a match, worked out from official scores. A climb was worth 50 points, so a climb dot a little above 50 is an estimate running high.',
  adapt: 'List your own phases in PHASES as name: column. All of them must use the same unit.',
}

const EVENT = '2017iscmp', SHOW = 12
const PHASES = { Auto: 'auto_epa', Teleop: 'teleop_epa', Climb: 'endgame_epa' }
const names = Object.keys(PHASES)

export function prepare({ teams }) {
  const rows = teams.filter((t) => t.event === EVENT)
    .map((t) => ({ team: t.team, name: t.name, total: t.epa, ...Object.fromEntries(names.map((n) => [n, t[PHASES[n]]])) }))
  return top(rows, SHOW, 'total')
}

export function draw(el, rows) {
  const color = cat(names), small = el.clientWidth < 500, r = small ? 5 : 6
  const label = (d) => (small ? String(d.team) : `${d.team}  ${d.name}`)
  const f = frame(el, { height: 26 + rows.length * 29 + 44, margin: { top: 26, left: roomFor(rows.map(label)), right: 44 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d3.max(names, (n) => d[n]))], [0, f.w]).nice()
  const y = d3.scaleBand(rows.map((d) => d.team), [0, f.h]), mid = (d) => y(d.team) + y.bandwidth() / 2

  legend(f, names.map((n) => ({ label: n, color: color(n), shape: 'dot' })))
  xAxis(f, x, { label: 'Points per match', grid: true })
  yAxis(f, y, { format: (t) => label(rows.find((d) => d.team === t)) })

  f.g.append('g').attr('stroke', C.axis).attr('stroke-width', 2).selectAll('line').data(rows).join('line')
    .attr('x1', (d) => x(d3.min(names, (n) => d[n]))).attr('x2', (d) => x(d3.max(names, (n) => d[n]))).attr('y1', mid).attr('y2', mid)
  const dots = rows.flatMap((d) => names.map((phase) => ({ ...d, phase, value: d[phase], best: d[phase] === d3.max(rows, (q) => q[phase]) })))
  // dots that would hide each other step a little up and down
  for (const a of dots) {
    const twin = dots.find((b) => b.team === a.team && b !== a && Math.abs(x(a.value) - x(b.value)) < r)
    a.nudge = twin ? Math.sign(names.indexOf(a.phase) - names.indexOf(twin.phase)) * r * 0.8 : 0
  }
  const marks = f.g.append('g').selectAll('circle').data(dots).join('circle')
    .attr('cx', (d) => x(d.value)).attr('cy', (d) => mid(d) + d.nudge).attr('r', r)
    .attr('fill', (d) => color(d.phase)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  f.g.append('g').selectAll('text').data(dots.filter((d) => d.best)).join('text').attr('class', 'strong halo')
    .attr('x', (d) => x(d.value) + r + 4).attr('y', (d) => mid(d) + 4).text((d) => fmt.int(d.value))

  const right = f.w + 40
  f.g.append('text').attr('class', 'soft').attr('x', right).attr('y', -10).attr('text-anchor', 'end').text('Total')
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong')
    .attr('x', right).attr('y', (d) => mid(d) + 4).attr('text-anchor', 'end').text((d) => fmt.int(d.total))
  tip(marks, (d) => ({ title: `${d.team} ${d.name}`, rows: [...names.map((n) => [n, fmt.one(d[n]), color(n)]), ['Total', fmt.one(d.total)]] }))
}

export function takeaway(rows) {
  const range = (n) => d3.extent(rows, (d) => d[n]), widest = d3.greatest(names, (n) => range(n)[1] - range(n)[0])
  const lead = rows[0], teleop = d3.greatest(rows, (d) => d.Teleop), [low, high] = range(widest)
  return `${widest} separates these robots most, from ${fmt.int(low)} to ${fmt.int(high)} points. ${lead.team} has the best total (${fmt.int(lead.total)})${teleop === lead ? ' and also the best teleop' : `, but ${teleop.team} is stronger in teleop: ${fmt.int(teleop.Teleop)} points against ${fmt.int(lead.Teleop)}`}.`
}
