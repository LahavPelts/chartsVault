import { d3, frame, legend, choose, memory, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy, join } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2019-04',
  title: 'What shape is this robot?',
  question: 'Where is one robot far above the average robot, and where is it ordinary?',
  form: 'Radar against the average',
  family: 'comparison',
  data: ['scouting_6135_ontario.csv', 'teams.csv'],
  scope: 'Ontario championship 2019, Science division, 40 robots, 9 to 12 scouted matches each',
  shape: '[{ team, name, total, skills: { Cargo: 4.8, ... } }] one row per robot, best total first',
  read: 'Each corner is one skill. Opening points are for leaving the start platform. The outer ring is the best robot of the division at that skill and the centre is zero. The grey shape is the average robot. Look at where the green shape leaves the grey one. Do not compare areas: they change with the order of the corners. Numbers were counted by scouts.',
  adapt: 'List five to seven skills in SKILLS and put related skills next to each other. The list offers the SHOW best robots.',
}

const EVENT = '2019oncmp1', FIRST = 1325, SHOW = 14
const HATCH = 2, CARGO = 3, CLIMB = [0, 3, 6, 12], LEAVE = 3
const placed = (r, test) => d3.sum(Object.keys(r).filter((k) => /^(ss|tele)_/.test(k) && test.test(k)), (k) => r[k])
const SKILLS = {
  'Hatch panels': (r) => placed(r, /hatch/),
  'Cargo': (r) => placed(r, /cargo/),
  'Middle and high rocket': (r) => placed(r, /mid|high/),
  'Climb points': (r) => CLIMB[r.climb_level],
  'Opening points': (r) => (r.crossed_line ? LEAVE * r.start_level : 0),
  'Pieces in first 15 s': (r) => placed(r, /^ss/),
}

export function prepare({ scouting_6135_ontario, teams }) {
  const rows = [...groupBy(scouting_6135_ontario.filter((r) => r.event === EVENT), 'team')].map(([team, g]) => {
    const skills = Object.fromEntries(Object.entries(SKILLS).map(([name, value]) => [name, mean(g.map(value))]))
    return { team, total: HATCH * skills['Hatch panels'] + CARGO * skills.Cargo + skills['Climb points'] + skills['Opening points'], skills }
  })
  return sortBy(join(rows, teams.filter((t) => t.event === EVENT).map((t) => ({ team: t.team, name: t.name })), 'team'), 'total', 'desc')
}

const compare = (rows, robot) => Object.keys(robot.skills).map((name) => {
  const all = rows.map((d) => d.skills[name]), best = d3.max(all), average = d3.mean(all), value = robot.skills[name]
  return { name, value, average, best, share: value / best, usual: average / best }
})

export function draw(el, rows) {
  const state = memory(el, { team: FIRST }), robot = rows.find((d) => d.team === state.team) ?? rows[0], corners = compare(rows, robot)
  const narrow = el.clientWidth < 500, f = frame(el, { height: narrow ? 316 : 460, margin: { top: 44, bottom: 44, left: 10, right: 10 } })
  const size = Math.min(f.h / 2, f.w / 2 - (narrow ? 74 : 90)), g = f.g.append('g').attr('transform', `translate(${f.w / 2},${f.h / 2})`)
  const at = (i, share) => { const a = (i / corners.length) * 2 * Math.PI; return [Math.sin(a) * share * size, -Math.cos(a) * share * size] }
  const shape = (value) => d3.line()(corners.map((c, i) => at(i, value(c)))) + 'Z'
  choose(f, { label: 'Robot', options: rows.slice(0, SHOW).map((d) => ({ value: d.team, label: `${d.team} ${d.name}` })), value: robot.team }, (team) => { state.team = team; draw(el, rows) })
  legend(f, [{ label: `Team ${robot.team}`, color: C.s1 }, { label: 'Average robot', color: C.muted }, { label: 'Best robot at each skill', color: C.axis, shape: 'line' }])

  for (const ring of [0.25, 0.5, 0.75, 1]) g.append('path').attr('d', shape(() => ring)).attr('fill', 'none').attr('stroke', ring === 1 ? C.axis : C.grid)
  g.append('g').selectAll('line').data(corners).join('line').attr('x2', (c, i) => at(i, 1)[0]).attr('y2', (c, i) => at(i, 1)[1]).attr('stroke', C.grid)
  g.append('path').attr('d', shape((c) => c.usual)).attr('fill', C.muted).attr('fill-opacity', 0.45).attr('stroke', C.muted).attr('stroke-width', 2)
  g.append('path').attr('d', shape((c) => c.share)).attr('fill', C.s1).attr('fill-opacity', 0.22).attr('stroke', C.s1).attr('stroke-width', 2.5).attr('stroke-linejoin', 'round')
  const dots = g.append('g').selectAll('circle').data(corners).join('circle').attr('cx', (c, i) => at(i, c.share)[0]).attr('cy', (c, i) => at(i, c.share)[1])
    .attr('r', 5.5).attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 2)
  tip(dots, (c) => ({ title: `${robot.team}: ${c.name}`,
    rows: [['This robot', fmt.one(c.value), C.s1], ['Average robot', fmt.one(c.average), C.muted], ['Best robot', fmt.one(c.best)]] }))

  const label = g.append('g').selectAll('text').data(corners).join('text')
    .attr('text-anchor', (c, i) => { const [x] = at(i, 1); return Math.abs(x) < 1 ? 'middle' : x > 0 ? 'start' : 'end' })
    .attr('transform', (c, i) => { const [x, y] = at(i, 1); return `translate(${x + Math.sign(Math.round(x)) * 10},${y + (Math.abs(x) < 1 ? (y < 0 ? -26 : 20) : 0)})` })
  label.each(function (c) {
    const words = narrow && c.name.length > 14 ? [c.name.slice(0, c.name.lastIndexOf(' ', 11)), c.name.slice(c.name.lastIndexOf(' ', 11) + 1)] : [c.name]
    const t = d3.select(this)
    words.forEach((w, i) => t.append('tspan').attr('class', 'strong').style('font-weight', 650).attr('x', 0).attr('dy', i ? 13 : 0).text(w))
    t.append('tspan').attr('x', 0).attr('dy', 14).text(narrow ? `${fmt.one(c.value)} (${fmt.one(c.average)})` : `${fmt.one(c.value)} (average ${fmt.one(c.average)})`)
  })
}

export function takeaway(rows) {
  const robot = rows.find((d) => d.team === FIRST) ?? rows[0], corners = compare(rows, robot)
  const strong = d3.greatest(corners, (c) => c.value / c.average), plain = d3.least(corners, (c) => c.value / c.average)
  const top = strong.share === 1 ? ', the most in the division' : ''
  return `${robot.team} stands out in ${strong.name.toLowerCase()}: ${fmt.one(strong.value)} a match, ${fmt.one(strong.value / strong.average)} times the average${top}. Its most ordinary skill is ${plain.name.toLowerCase()}, ${fmt.one(plain.value)} against an average of ${fmt.one(plain.average)}.`
}
