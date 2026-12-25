import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2017-30',
  title: 'How far down the rotor chain did they get?',
  question: 'How often did each playoff alliance get rotors 1, 2, 3 and 4 turning?',
  form: 'Gear-train diagram',
  family: 'field',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Los Angeles Regional 2017, all 8 playoff alliances, 17 playoff matches',
  shape: '[{ alliance, captain, matches, reached: [8, 8, 7, 4] }] one row per alliance',
  read: 'Four gear wheels per alliance, rotor 1 to rotor 4 from left to right. Every rotor needs more gears than the one before: 1, 2, 4, then 6. The coloured part is the share of that alliance’s playoff matches with the rotor turning, and the number in the middle counts those matches. Official results.',
  adapt: 'Any chain of steps that must be done in order works. List the steps in ROTORS with what each one costs.',
}

const EVENT = '2017calb'
const ROTORS = [{ name: 'Rotor 1', needs: 1, total: 1 }, { name: 'Rotor 2', needs: 2, total: 3 }, { name: 'Rotor 3', needs: 4, total: 7 }, { name: 'Rotor 4', needs: 6, total: 13 }]
const TILT = [0.42, -0.42, 0.24]   // direction from each wheel to the next, in radians

export function prepare({ matches, teams }) {
  const picked = teams.filter((t) => t.event === EVENT && t.alliance), allianceOf = new Map(picked.map((t) => [t.team, t.alliance]))
  const playoffs = matches.filter((m) => m.event === EVENT && m.level !== 'qm')
  const groups = groupBy(playoffs, (m) => [m.team1, m.team2, m.team3].map((t) => allianceOf.get(t)).find(Boolean))
  return sortBy([...groups].map(([alliance, g]) => ({
    alliance, captain: picked.find((t) => t.alliance === alliance && t.captain).team, matches: g.length, reached: ROTORS.map((r) => g.filter((m) => m.gears >= r.total).length),
  })), 'alliance')
}

// Outline of a gear wheel from the top clockwise. share < 1 gives a slice of it. Teeth grow with the radius, as in real gears.
function wheel(r, teeth, turn, share = 1) {
  const step = (2 * Math.PI) / teeth, tall = r * 0.32 / Math.sqrt(teeth / 8), points = []
  const radius = (a) => { const p = Math.abs((((a - turn) / step) % 1 + 1.5) % 1 - 0.5); return r + (p < 0.16 ? tall / 2 : p > 0.31 ? -tall / 2 : tall / 2 - tall * (p - 0.16) / 0.15) }
  for (let i = 0, n = teeth * 24; i <= n * share + 1e-6; i++) { const a = -Math.PI / 2 + (i / n) * 2 * Math.PI; points.push([radius(a) * Math.cos(a), radius(a) * Math.sin(a)]) }
  return `M${share < 1 ? '0,0L' : ''}${points.map((p) => p.map((v) => v.toFixed(2))).join('L')}Z`
}
// Places the four wheels so that every tooth meets a gap.
function train(unit) {
  const out = []
  ROTORS.forEach((rotor, i) => {
    const r = unit * Math.sqrt(rotor.needs), teeth = Math.round(8 * Math.sqrt(rotor.needs)), step = (2 * Math.PI) / teeth
    if (!i) return out.push({ x: 0, y: 0, r, teeth, turn: 0 })
    const a = out[i - 1], way = TILT[i - 1], back = 2 * Math.PI / a.teeth, phase = (((way - a.turn) / back) % 1 + 1) % 1
    out.push({ x: a.x + (a.r + r) * Math.cos(way), y: a.y + (a.r + r) * Math.sin(way), r, teeth, turn: way + Math.PI - step * (0.5 - phase) })
  })
  return out
}

export function draw(el, rows) {
  const width = el.clientWidth || 720, phone = width < 500, columns = phone ? 2 : 3, gap = phone ? 14 : 26, panelW = (width - gap * (columns - 1) - 8) / columns, unit = panelW / 13.6
  const gears = train(unit), top = d3.min(gears, (g) => g.y - g.r), tall = d3.max(gears, (g) => g.y + g.r) - top, panelH = tall + 50
  const f = frame(el, { height: Math.ceil((rows.length + 1) / columns) * panelH, margin: { top: 0, left: 4, right: 4, bottom: 0 } })
  legend(f, [{ label: 'Rotors 1 to 3 turning', color: C.s1 }, { label: 'Rotor 4 turning (100 bonus points)', color: C.s2 }])

  const place = (i) => `translate(${(i % columns) * (panelW + gap)},${Math.floor(i / columns) * panelH})`, spot = (g) => `translate(${unit * 1.2 + g.x},${28 + g.y - top})`
  const panels = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => place(i))
  const head = panels.append('text').attr('y', 14)
  head.append('tspan').style('font-weight', 650).style('font-size', '12px').text((d) => `Alliance ${d.alliance}`)
  head.append('tspan').attr('dx', 8).attr('class', 'soft').style('fill', C.ink2).text((d) => (phone ? `${d.matches} matches` : `captain ${d.captain}, ${d.matches} matches`))

  const wheels = panels.selectAll('g').data((d) => gears.map((g, i) => ({ ...g, ...d, i, count: d.reached[i], share: d.reached[i] / d.matches }))).join('g').attr('transform', spot)
  wheels.append('path').attr('d', (g) => wheel(g.r * 0.985, g.teeth, g.turn)).attr('fill', C.faint).attr('stroke', C.muted)
  wheels.filter((g) => g.count).append('path').attr('d', (g) => wheel(g.r * 0.985, g.teeth, g.turn, g.share)).attr('fill', (g) => (g.i === ROTORS.length - 1 ? C.s2 : C.s1))
  wheels.append('circle').attr('r', (g) => Math.max(7.5, g.r * 0.42)).attr('fill', C.surface)
  wheels.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('dy', '0.36em').style('font-size', (g) => Math.max(10, Math.min(18, g.r * 0.42)) + 'px').text((g) => g.count)

  // the last cell explains the wheels
  const key = f.g.append('g').attr('transform', place(rows.length))
  key.append('text').attr('class', 'strong').attr('y', 14).style('font-size', '12px').text('Gears each rotor needs')
  const blank = key.selectAll('g').data(gears).join('g').attr('transform', spot)
  blank.append('path').attr('d', (g) => wheel(g.r * 0.985, g.teeth, g.turn)).attr('fill', 'none').attr('stroke', C.axis)
  blank.append('text').attr('text-anchor', 'middle').attr('dy', '0.36em').text((g, i) => ROTORS[i].needs)
  tip(wheels, (g) => ({ title: `Alliance ${g.alliance}, ${ROTORS[g.i].name.toLowerCase()}`, rows: [['Turning in', `${g.count} of ${g.matches} matches`], ['Share', fmt.pct(g.share)], ['Gears for this rotor', ROTORS[g.i].needs], ['Gears in total', ROTORS[g.i].total]] }))
}

export function takeaway(rows) {
  const all = d3.sum(rows, (d) => d.matches), share = (i) => fmt.pct(d3.sum(rows, (d) => d.reached[i]) / all)
  const some = rows.filter((d) => d.reached[3]), best = d3.greatest(rows, (d) => d.reached[3])
  if (!some.length) return `The third rotor turned ${share(2)} of the time in the playoffs, and nobody reached the fourth.`
  return `The third rotor turned ${share(2)} of the time in the playoffs, the fourth only ${share(3)}. ${some.length === 1 ? 'One alliance' : `${some.length} of ${rows.length} alliances`} ever got the fourth going; alliance ${best.alliance} did it ${best.reached[3]} times in ${best.matches} matches.`
}
