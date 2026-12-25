import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2024-35',
  title: 'What does a top robot do all match?',
  question: 'After picking up a note, what does a robot do with it, and how often in one match?',
  form: 'Cycle loop diagram',
  family: 'flow',
  data: 'scouting_wildstang.csv',
  scope: 'Newton division 2024, 125 qualification matches, teleop only',
  shape: '[{ who, matches, total, loops: [{ name, kind, times, good }] }] one row per robot shown, the average first',
  read: 'Every loop is one kind of cycle: take a note, bring it somewhere, come back for the next one. The coloured half is the way out with a note, the grey half is the way back. A wider loop means more times per match, and the number says how many. Misses count as well. Scouts counted shots and passes, not pickups, so the number in the middle is the sum of the loops.',
  adapt: 'Change TEAM to your next opponent. List next season’s actions in LOOPS with the columns that count successes and misses.',
}

const EVENT = '2024new', TEAM = 1323
const LOOPS = [   // name, kind, columns that count, columns that count as success, direction in degrees
  ['Shoot close', 'score', ['tele_subwoofer_made', 'tele_subwoofer_missed'], ['tele_subwoofer_made'], 225],
  ['Shoot from range', 'score', ['tele_field_made', 'tele_field_missed'], ['tele_field_made'], 315],
  ['Amp', 'score', ['tele_amp_made', 'tele_amp_missed'], ['tele_amp_made'], 135],
  ['Pass to a partner', 'pass', ['passes'], null, 45],
]

export function prepare({ scouting_wildstang }) {
  const played = scouting_wildstang.filter((r) => r.event === EVENT && !r.set_aside_by_team), per = (own, columns) => mean(own.map((r) => d3.sum(columns, (c) => r[c])))
  const row = (who, own) => {
    const loops = LOOPS.map(([name, kind, all, good]) => ({ name, kind, times: per(own, all), good: good && per(own, good) }))
    return { who, matches: own.length, total: d3.sum(loops, (d) => d.times), loops }
  }
  return [row('Average robot', played), row(`Team ${TEAM}`, played.filter((r) => r.team === TEAM))]
}

export function draw(el, rows) {
  const small = el.clientWidth < 600, cell = small ? 300 : 376, f = frame(el, { height: small ? cell * rows.length : cell, margin: { top: 4, bottom: 4, left: 4, right: 4 } })
  legend(f, [{ label: 'Carrying a note to score', color: C.s1, shape: 'line' }, { label: 'Carrying a note to pass', color: C.s2, shape: 'line' }, { label: 'Coming back empty', color: C.muted, shape: 'line' }])
  const wide = small ? f.w : f.w / rows.length, thick = d3.scaleLinear([0, d3.max(rows, (d) => d3.max(d.loops, (l) => l.times))], [0, small ? 16 : 24]), reach = small ? 105 : 152, HUB = small ? 35 : 46
  const robot = f.g.selectAll('.robot').data(rows).join('g').attr('class', 'robot').attr('transform', (d, i) => (small ? `translate(${wide / 2},${cell * i + cell / 2 + 6})` : `translate(${wide * (i + 0.5)},${cell / 2 + 6})`))
  robot.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', -cell / 2 + 16).style('font-size', '15px').text((d) => d.who)

  const point = (deg, far) => [Math.cos((deg * Math.PI) / 180) * far, Math.sin((deg * Math.PI) / 180) * far]
  const loop = robot.selectAll('.loop').data((d) => d.loops.map((l, i) => {
    const angle = LOOPS[i][4], a = point(angle - 27, reach * 1.18), b = point(angle + 27, reach * 1.18), top = point(angle, reach * 0.79), turn = [a[0] - b[0], a[1] - b[1]].map((v) => v * 0.25)
    return { ...l, who: d.who, angle, a, b, top, turn, w: Math.max(1, thick(l.times)) }
  })).join('g').attr('class', 'loop')
  // half a teardrop each: out along one side, back along the other
  const half = (d, side) => { const c = side > 0 ? d.a : d.b, s = side > 0 ? 1 : -1; return `M0,0C${c[0] * 0.55},${c[1] * 0.55} ${d.top[0] + s * d.turn[0]},${d.top[1] + s * d.turn[1]} ${d.top}` }
  loop.append('path').attr('d', (d) => half(d, -1)).attr('fill', 'none').attr('stroke', C.muted).attr('stroke-width', (d) => d.w)
  loop.append('path').attr('d', (d) => half(d, 1)).attr('fill', 'none').attr('stroke', (d) => (d.kind === 'pass' ? C.s2 : C.s1)).attr('stroke-width', (d) => d.w)
  loop.append('path').attr('fill', (d) => (d.kind === 'pass' ? C.s2 : C.s1)).attr('stroke', C.surface).attr('d', (d) => {
    const s = d.w / 2 + 6, n = Math.hypot(...d.turn), u = d.turn.map((v) => -v / n), p = d.top
    return `M${p[0] + u[0] * s * 1.5},${p[1] + u[1] * s * 1.5}L${p[0] - u[1] * s},${p[1] + u[0] * s}L${p[0] + u[1] * s},${p[1] - u[0] * s}Z`
  })
  tip(loop, (d) => ({ title: `${d.who}: ${d.name.toLowerCase()}`, rows: [['Times per match', fmt.one(d.times)], ...(d.good === null ? [] : [['Went in', fmt.pct(d.good / d.times)]])] }))

  const tag = loop.append('g').style('pointer-events', 'none').attr('text-anchor', 'middle').attr('transform', (d) => `translate(${d.top[0] * (small ? 1.12 : 1.14)},${d.top[1] + (d.top[1] < 0 ? -(d.w / 2 + 30) : d.w / 2 + 26)})`)
  tag.append('text').attr('class', 'strong halo').style('font-size', small ? '15px' : '18px').text((d) => fmt.one(d.times))
  tag.append('text').attr('class', 'halo').attr('y', 15).text((d) => d.name)

  robot.append('circle').attr('r', HUB).attr('fill', C.surface).attr('stroke', C.ink2).attr('stroke-width', 1.5)
  robot.append('text').attr('text-anchor', 'middle').attr('y', small ? -12 : -16).text('Pick up')
  robot.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', 9).style('font-size', small ? '17px' : '21px').text((d) => fmt.one(d.total))
  robot.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('y', small ? 23 : 27).style('font-size', '10px').text('notes')
}

export function takeaway([all, star]) {
  const grow = star.loops.map((d, i) => ({ ...d, ratio: d.times / all.loops[i].times, before: all.loops[i].times })), most = d3.greatest(grow, (d) => d.ratio)
  return `${star.who} handles ${fmt.one(star.total)} notes in teleop, the average robot ${fmt.one(all.total)}: ${fmt.pct(star.total / all.total - 1)} more in the same time. The biggest difference is “${most.name.toLowerCase()}”: ${fmt.one(most.times)} times a match instead of ${fmt.one(most.before)}.`
}
