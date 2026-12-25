import { d3, frame, labelPoints, nearest, legend, C, fmt } from '../../../lib/vault.js'
import { summarise } from '../../../lib/data.js'
import { mean, max, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2026-12',
  title: 'Which job pulls each robot most?',
  question: 'Is a robot mostly a scorer, a passer, a defender or a climber?',
  form: 'RadViz',
  family: 'relationship',
  data: 'scouting_4089.csv',
  scope: 'Pacific Northwest championship 2026, 87 qualification matches, 50 robots',
  shape: '[{ team, total, x, y, jobs: { "Score fuel": { value, share } } }] one row per robot; share 1 is the best robot at that job',
  read: 'Think of four magnets on a circle, one per job. Every robot is pulled to each magnet, and harder to the jobs it does more of. Each job is first put on a scale from 0 to 1, where 1 is the best robot at the event. A robot near a magnet does mainly that job. A robot in the middle is balanced, or it does a little of everything. The place only shows the mix, so dot size shows how much the robot does in total. Almost nobody climbed at this event, so few dots move that way. Several scouts watched each robot: their counts are averaged, and a climb counts when most of them saw it.',
  adapt: 'Put three to six jobs in JOBS. Place jobs that rarely go together on opposite sides, because opposite magnets cancel each other out.',
}

const JOBS = {   // clockwise from the top
  'Score fuel': { value: (r) => r.auto_fuel + r.tele_fuel, unit: 'fuel' },
  'Pass fuel': { value: (r) => r.fuel_fed, unit: 'fuel' },
  'Defend': { value: (r) => r.contact_defense_seconds + r.camping_defense_seconds, unit: 's' },
  'Climb': { value: (r) => 100 * /^L\d/.test(r.endgame_climb), unit: '% of matches', vote: true },   // yes or no: most scouts decide
}
const NAMES = Object.keys(JOBS), NAMED = 7

export function prepare({ scouting_4089 }) {
  const averages = Object.fromEntries(NAMES.map((n) => [n, (g) => { const v = mean(g.map(JOBS[n].value)); return JOBS[n].vote ? 100 * (v > 50) : v }]))
  const again = Object.fromEntries(NAMES.map((n) => [n, (g) => mean(g.map((r) => r[n]))]))
  const robots = summarise(summarise(scouting_4089, ['team', 'match'], averages), 'team', again), best = Object.fromEntries(NAMES.map((n) => [n, max(robots.map((r) => r[n]))]))
  const rows = robots.map((r) => {
    const share = NAMES.map((n) => r[n] / best[n]), total = sum(share), pull = (side) => sum(share.map((s, i) => s * side((2 * Math.PI * i) / NAMES.length))) / total
    return { team: r.team, total, x: pull(Math.sin), y: -pull(Math.cos), jobs: Object.fromEntries(NAMES.map((n, i) => [n, { value: r[n], share: share[i] }])) }
  })
  return d3.sort(rows, (d) => -d.total)
}

const main = (d) => d3.greatest(NAMES, (n) => d.jobs[n].share), count = (rows, n) => rows.filter((d) => main(d) === n).length

export function draw(el, rows) {
  const f = frame(el, { height: Math.min(560, (el.clientWidth || 720) + 40), margin: { top: 40, bottom: 42, left: 14, right: 14 } }), R = Math.min(f.h / 2, f.w / 2 - 34)
  const cx = f.w / 2, cy = f.h / 2, r = d3.scaleSqrt([0, d3.max(rows, (d) => d.total)], [0, f.w < 500 ? 9 : 13]), px = (d) => cx + R * d.x, py = (d) => cy + R * d.y
  const named = rows.slice(0, NAMED)
  legend(f, [{ label: `The ${NAMED} robots that do most in total`, color: C.s2, shape: 'dot' }, { label: 'Other robots, bigger means more in total', color: C.s1, shape: 'dot' }])

  f.g.append('circle').attr('cx', cx).attr('cy', cy).attr('r', R).attr('fill', 'none').attr('stroke', C.axis)
  const anchors = NAMES.map((name, i) => ({ name, a: (2 * Math.PI * i) / NAMES.length })), ax = (d) => cx + R * Math.sin(d.a), ay = (d) => cy - R * Math.cos(d.a)
  f.g.append('g').attr('stroke', C.grid).selectAll('line').data(anchors).join('line').attr('x1', cx).attr('y1', cy).attr('x2', ax).attr('y2', ay)
  f.g.append('g').selectAll('circle').data(anchors).join('circle').attr('cx', ax).attr('cy', ay).attr('r', 6).attr('fill', C.ink)
  const label = f.g.append('g').selectAll('text').data(anchors).join('text').attr('class', 'halo').attr('y', (d) => ay(d) + (Math.cos(d.a) > 0.5 ? -28 : 22))
    .attr('text-anchor', (d) => (Math.sin(d.a) > 0.5 ? 'end' : Math.sin(d.a) < -0.5 ? 'start' : 'middle'))
  const lx = (d) => ax(d) + 26 * Math.sin(d.a)
  label.append('tspan').attr('x', lx).style('font-size', '13px').style('font-weight', 650).text((d) => d.name)
  label.append('tspan').attr('x', lx).attr('dy', 14).style('fill', C.ink2).text((d) => `main job of ${count(rows, d.name)}`)

  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', px).attr('cy', py).attr('r', (d) => Math.max(4, r(d.total)))
    .attr('fill', (d) => (named.includes(d) ? C.s2 : C.s1)).attr('fill-opacity', 0.8).attr('stroke', C.surface).attr('stroke-width', 1.5)
  labelPoints(f, named, { x: px, y: py, r: 11, text: (d) => d.team, avoid: rows, max: f.w < 500 ? 3 : NAMED, cls: 'strong' })
  nearest(f, rows, { x: px, y: py, r: 12 }, (d) => ({ title: String(d.team), rows: NAMES.map((n) => [n, `${fmt.auto(d.jobs[n].value)} ${JOBS[n].unit}`]) }))
}

export function takeaway(rows) {
  const order = d3.sort(NAMES, (n) => -count(rows, n)), even = d3.least(rows.slice(0, NAMED), (d) => Math.hypot(d.x, d.y)), value = (n) => fmt.int(even.jobs[n].value)
  return `For ${count(rows, order[0])} of ${rows.length} robots the strongest pull is "${order[0].toLowerCase()}", for ${count(rows, order[1])} it is "${order[1].toLowerCase()}". ` +
    `Of the ${NAMED} busiest robots, ${even.team} is the most balanced: per match it scores ${value('Score fuel')} fuel and passes ${value('Pass fuel')}` + (even.jobs.Climb.value ? `, and it climbs in ${value('Climb')}% of its matches.` : '.')
}
