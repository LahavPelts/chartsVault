import { d3, legend, tip, C, fmt } from '../../../lib/vault.js'
import { field } from '../../../lib/field.js'
import { groupBy, sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2017-32',
  title: 'Who carries the gears in an average match?',
  question: 'How many gears reach the airship per match, and is the work shared?',
  form: 'Field flow arrows',
  family: 'field',
  data: 'scouting_calb4201.csv',
  scope: 'Los Angeles Regional 2017, 93 alliances with all three robots scouted',
  shape: '[{ route, phase, gears }] average gears per alliance and match on each route',
  read: 'Arrow width is gears per match. Robots are sorted inside each alliance, so “busiest” is whoever carried most that day. These are averages drawn as simple routes, not tracked paths: some gears were picked up from the floor. Drawn for blue; red is the mirror image.',
  adapt: 'Give each route a start and an end on the field and one number for its width. Edit AUTO and TELEOP.',
}

const AIRSHIP = 'blue_airship_deck'
const AUTO = { boiler_side: { name: 'Auto, from the boiler side', from: [0.35, 6.4] }, center: { name: 'Auto, from the center', from: [0.35, 4.115] }, loading_side: { name: 'Auto, from the loading side', from: [0.35, 1.5] } }
const TELEOP = ['Busiest robot', 'Second robot', 'Third robot']

export function prepare({ scouting_calb4201 }) {
  const full = [...groupBy(scouting_calb4201, (r) => r.match + r.alliance).values()].filter((g) => g.length === 3).map((g) => sortBy(g, 'teleop_gears', 'desc'))
  return [
    ...TELEOP.map((route, i) => ({ route, phase: 'teleop', gears: d3.mean(full, (g) => g[i].teleop_gears) })),
    ...Object.entries(AUTO).map(([start, { name }]) => ({ route: name, start, phase: 'auto', gears: d3.mean(full, (g) => d3.sum(g, (r) => (r.start_position === start ? r.auto_gear : 0))) })),
  ]
}

export function draw(el, rows, { season }) {
  const f = field(el, season, { maxHeight: 440, margin: { top: 26, right: 26, bottom: 26, left: 26 } }), phone = f.w < 500
  legend(f, [{ label: 'Loading station to airship, teleop', color: C.s1 }, { label: 'Start to airship, auto', color: C.s2 }])
  const wide = d3.scaleLinear([0, d3.max(rows, (d) => d.gears)], [0, 0.8 * f.k]), ship = f.at(AIRSHIP)
  // teleop routes fan out above each other between the loading station and the airship
  const lanes = [{ start: 0.75, bend: 2.0, end: [4.85, 3.55] }, { start: 1.45, bend: 5.0, end: [4.85, 4.4] }, { start: 1.9, bend: 7.4, end: [4.75, 5.05] }]
  const routes = rows.map((d, i) => {
    const w = Math.max(1.5, wide(d.gears)), auto = d.phase === 'auto'
    const from = auto ? AUTO[d.start].from : [15.6, lanes[i].start], end = auto ? [d.start === 'center' ? 2.75 : 3.15, d.start === 'boiler_side' ? 5.05 : d.start === 'center' ? 4.115 : 3.15] : lanes[i].end
    const mid = auto ? [(from[0] + end[0]) / 2, (from[1] + end[1]) / 2] : [9.6, lanes[i].bend]
    return { ...d, w, p: [from, mid, end].map(([x, y]) => [f.X(x), f.Y(y)]), color: auto ? C.s2 : C.s1 }
  })
  const g = f.g.append('g').selectAll('g').data(routes).join('g')
  g.append('path').attr('d', ribbon).attr('fill', (d) => d.color).attr('stroke', C.surface).attr('stroke-width', 1)
  tip(g, (d) => ({ title: d.route, rows: [['Gears per match', fmt.two(d.gears), d.color], ['Share of all gears', fmt.pct(d.gears / d3.sum(rows, (r) => r.gears))]] }))

  const labels = f.g.append('g').style('pointer-events', 'none')
  labels.selectAll('text.t').data(routes.filter((d) => d.phase === 'teleop')).join('text').attr('class', 'halo strong')
    .attr('x', (d) => bezier(d.p, 0.64)[0]).attr('y', (d) => bezier(d.p, 0.64)[1] - d.w / 2 - 7).attr('text-anchor', 'middle').style('font-size', phone ? '11px' : '12px')
    .text((d) => `${phone ? d.route.split(' ')[0] : d.route}: ${fmt.one(d.gears)}`)
  labels.append('text').attr('class', 'halo strong').attr('text-anchor', 'middle').attr('x', f.X(ship.x)).attr('y', f.Y(ship.y) + 4).text(phone ? 'Ship' : 'Airship')
  labels.append('text').attr('class', 'halo').attr('text-anchor', 'end').attr('x', f.w).attr('y', f.h + 17).text(phone ? 'Station' : 'Loading station')
  if (!phone) labels.selectAll('text.a').data(routes.filter((d) => d.phase === 'auto')).join('text').attr('class', 'halo')
    .attr('x', (d) => d.p[0][0]).attr('y', (d) => d.p[0][1] + (d.start === 'loading_side' ? 17 : -9)).text((d) => `auto ${fmt.two(d.gears)}`)
}

const bezier = ([a, b, c], t) => [0, 1].map((i) => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * b[i] + t * t * c[i])
// A curved arrow of constant width with a pointed end.
function ribbon({ p, w }) {
  const length = Math.hypot(p[2][0] - p[0][0], p[2][1] - p[0][1]), neck = 1 - Math.min(0.35, (w * 0.8 + 5) / length), left = [], right = []
  const side = (t, half) => { const [x, y] = bezier(p, t), dx = (1 - t) * (p[1][0] - p[0][0]) + t * (p[2][0] - p[1][0]), dy = (1 - t) * (p[1][1] - p[0][1]) + t * (p[2][1] - p[1][1]), n = Math.hypot(dx, dy); return [x - (dy / n) * half, y + (dx / n) * half] }
  for (let i = 0; i <= 24; i++) { const t = (neck * i) / 24; left.push(side(t, w / 2)); right.unshift(side(t, -w / 2)) }
  return `M${[...left, side(neck, w / 2 + 4), p[2], side(neck, -w / 2 - 4), ...right].map((q) => q.map((v) => v.toFixed(1))).join('L')}Z`
}

export function takeaway(rows) {
  const total = d3.sum(rows, (d) => d.gears), teleop = rows.filter((d) => d.phase === 'teleop'), first = teleop[0], sum = d3.sum(teleop, (d) => d.gears)
  return `An average alliance delivered ${fmt.one(total)} gears a match, ${fmt.one(total - sum)} of them in auto. Its busiest robot carried ${fmt.pct(first.gears / sum)} of the teleop gears, ${fmt.one(first.gears)} against ${fmt.one(teleop.at(-1).gears)} for the third robot.`
}
