import { d3, frame, xAxis, refLine, swarm, labelPoints, tip, C, fmt } from '../../../lib/vault.js'
import { median } from '../../../lib/stats.js'

export const meta = {
  id: '2025-01',
  title: 'Who stands out from the pack?',
  question: 'How strong is each robot compared with everyone else at the event?',
  form: 'Beeswarm',
  family: 'distribution',
  data: 'teams.csv',
  scope: 'Israel district championship 2025, every robot',
  shape: '[{ team, name, value }] one row per robot',
  read: 'Each dot is a robot. Dots pile up where many robots are alike; a dot with space around it is special.',
  adapt: 'Works for any one number per robot: OPR, cycles, climb points. Change value in prepare().',
}

const EVENT = '2025iscmp'

export function prepare({ teams }) {
  return teams
    .filter((t) => t.event === EVENT)
    .map((t) => ({ team: t.team, name: t.name, value: t.epa }))
    .sort((a, b) => b.value - a.value)
}

export function draw(el, rows) {
  const f = frame(el, { height: 300, margin: { top: 24, left: 20, right: 20 } })
  const x = d3.scaleLinear(d3.extent(rows, (d) => d.value), [0, f.w]).nice()
  const r = f.w < 500 ? 5 : 7
  const dots = swarm(rows, { pos: (d) => x(d.value), r })
  const leader = dots.reduce((a, b) => (b.value > a.value ? b : a))

  xAxis(f, x, { label: 'Points a robot adds per match (EPA)' })
  refLine(f, { x: median(rows.map((d) => d.value)), scale: x, label: 'event median' })

  const px = (d) => x(d.value), py = (d) => f.h / 2 + d.offset
  const marks = f.g.append('g').selectAll('circle').data(dots).join('circle')
    .attr('cx', px).attr('cy', py).attr('r', r)
    .attr('fill', (d) => (d === leader ? C.s2 : C.s1)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  labelPoints(f, d3.sort(dots, (d) => -d.value), { x: px, y: py, r, text: (d) => d.team, max: 8 })
  tip(marks, (d) => ({ title: `${d.team} ${d.name}`, rows: [['Points per match', fmt.one(d.value)], ['Place', `${rows.findIndex((q) => q.team === d.team) + 1} of ${rows.length}`]] }))
}

export function takeaway(rows) {
  const mid = median(rows.map((d) => d.value)), [first, second] = rows
  return `${first.team} adds ${fmt.one(first.value)} points a match, ${fmt.one(first.value - second.value)} more than ${second.team} in second and ${fmt.one(first.value / mid)} times the event median.`
}
