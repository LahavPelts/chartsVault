import { d3, frame, legend, textWidth, tip, C, fmt } from '../../../lib/vault.js'
import { sum } from '../../../lib/stats.js'

export const meta = {
  id: '2020-29',
  title: 'Which hole do power cells go into?',
  question: 'Out of 100 shots, how many go into each hole of the power port, and how many miss?',
  form: 'Power port diagram',
  family: 'field',
  data: ['scouting_6328_ctnct.csv', 'scouting_6328_chezy2021.csv'],
  scope: 'Northern Connecticut 2020 (76 qualification matches) and Chezy Champs, an off-season event in 2021 (65)',
  shape: '[{ event, shots, inner, outer, bottom, missed }] one row per event; the last four are shares that add up to 1',
  read: 'The power port seen from the front, with the holes at about their true size and height. Each dot is 1 of 100 shots, in autonomous and teleop together. The hexagon is the outer port. The round hole behind it is the inner port, worth one more point in teleop. Only the hole counts, not the exact place of a dot. Counted by scouts of team 6328, who say that inner and outer are hard to tell apart from the stands.',
  adapt: 'Put your events in EVENTS. For another goal, change the sizes in PORT and the four shapes in draw().',
}

const EVENTS = { scouting_6328_ctnct: 'Week 1 district event, 2020', scouting_6328_chezy2021: 'Chezy Champs, 2021' }
const PORT = { wall: 48, top: 116, center: 98.25, hexagon: 30, inner: 13, slot: { width: 34, height: 10, floor: 18 } }   // inches
const HOLES = [['inner', 'Inner port', C.s2], ['outer', 'Outer port', C.s1], ['bottom', 'Bottom port', C.s3], ['missed', 'Missed', C.muted]]

export function prepare(files) {
  return Object.entries(EVENTS).map(([file, event]) => {
    const count = (...columns) => sum(files[file].flatMap((r) => columns.flatMap((c) => [r['auto_' + c], r['tele_' + c]])))
    const shots = count('inner', 'outer', 'bottom', 'missed_high', 'missed_bottom')
    return { event, shots, inner: count('inner') / shots, outer: count('outer') / shots, bottom: count('bottom') / shots,
      missed: count('missed_high', 'missed_bottom') / shots }
  })
}

const percent = (share) => (share > 0 && share < 0.005 ? '<1%' : fmt.pct(share))

/** Whole dots that add up to 100: the biggest leftovers are rounded up. */
function hundred(row) {
  const parts = HOLES.map(([key]) => ({ key, n: Math.floor(100 * row[key]), rest: (100 * row[key]) % 1 }))
  d3.sort(parts, (p) => -p.rest).slice(0, 100 - d3.sum(parts, (p) => p.n)).forEach((p) => { p.n++ })
  return Object.fromEntries(parts.map((p) => [p.key, p.n]))
}
/** n evenly spaced places inside a shape: the grid gets finer until enough points fit. */
function fill(n, half, inside) {
  for (let gap = 14; n; gap -= 0.2) {
    const reach = Math.ceil(half / gap) + 1, across = d3.range(-reach, reach + 1)
    const spots = across.flatMap((i) => across.map((j) => [(i + (j % 2 ? 0.5 : 0)) * gap, j * gap * 0.866])).filter(([x, y]) => inside(x, y))
    if (spots.length >= n) return d3.sort(spots, ([x, y]) => Math.hypot(x, y)).slice(0, n)
  }
  return []
}

export function draw(el, rows) {
  const W = el.clientWidth || 720, across = W < 560 ? 1 : rows.length, panelW = W / across, k = 3.1, tall = PORT.top * k + 62
  const f = frame(el, { height: Math.ceil(rows.length / across) * tall, margin: { top: 40, right: 0, bottom: 0, left: 0 } })
  legend(f, [{ label: 'one dot = 1 of 100 shots', color: C.s1, shape: 'dot' }])
  const y = (inches) => (PORT.top - inches) * k, r = 3.5, hexR = (PORT.hexagon * k) / Math.sqrt(3), innerR = (PORT.inner * k) / 2, slot = PORT.slot
  const slotW = slot.width * k, slotH = slot.height * k, slotY = y(slot.floor + slot.height / 2), portX = Math.min(130, panelW * 0.36), side = (PORT.wall * k) / 2

  f.g.append('g').selectAll('g').data(rows).join('g')
    .attr('transform', (d, i) => `translate(${(i % across) * panelW + portX},${Math.floor(i / across) * tall})`).each(function (row) {
    const g = d3.select(this), n = hundred(row)
    const shares = (key) => HOLES.map(([id, name, color]) => [name + (id === key ? ' (this one)' : ''), fmt.pct1(row[id]), color])
    g.append('text').attr('class', 'strong').attr('x', -side).attr('y', -20).style('font-size', '14px').text(row.event)
    g.append('rect').attr('x', -side).attr('width', 2 * side).attr('height', y(0)).attr('fill', C.faint).attr('stroke', C.axis)
    g.append('line').attr('x1', -portX + 8).attr('x2', panelW - portX - 14).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', C.axis).attr('stroke-width', 1.5)
    g.append('path').attr('d', `M${-side - 18},${y(PORT.center)}h10m-5,0V${y(0)}`).attr('fill', 'none').attr('stroke', C.axis)
    g.append('text').attr('class', 'soft').attr('transform', `translate(${-side - 19},${y(PORT.center / 2)})rotate(-90)`).attr('text-anchor', 'middle')
      .text(`${fmt.one(PORT.center * 0.0254)} m`)
    const hole = (shape) => shape.attr('fill', C.surface).attr('stroke', C.ink2).attr('stroke-width', 1.5)
    hole(g.append('path')).attr('d', `M${d3.range(6).map((i) => [hexR * Math.cos((i * Math.PI) / 3), y(PORT.center) + hexR * Math.sin((i * Math.PI) / 3)]).join('L')}Z`)
    hole(g.append('circle')).attr('cy', y(PORT.center)).attr('r', innerR)
    hole(g.append('rect')).attr('x', -slotW / 2).attr('y', slotY - slotH / 2).attr('width', slotW).attr('height', slotH)

    const inHexagon = (x, v) => Math.abs(v) < (PORT.hexagon * k) / 2 - r - 1 && Math.abs(v) + Math.sqrt(3) * Math.abs(x) < Math.sqrt(3) * hexR - 2 * (r + 1) && Math.hypot(x, v) > innerR + r + 1
    const spots = {
      inner: fill(n.inner, innerR, (x, v) => Math.hypot(x, v) < innerR - r - 1).map(([x, v]) => [x, y(PORT.center) + v]),
      outer: fill(n.outer, hexR, inHexagon).map(([x, v]) => [x, y(PORT.center) + v]),
      bottom: fill(n.bottom, slotW / 2, (x, v) => Math.abs(x) < slotW / 2 - r - 2 && Math.abs(v) < slotH / 2 - r - 1).map(([x, v]) => [x, slotY + v]),
      missed: d3.range(n.missed).map((i) => [side + 22 + (i % 10) * 9.5, y(0) - r - 2 - Math.floor(i / 10) * 9.5]),
    }
    const dots = g.append('g').selectAll('circle').data(HOLES.flatMap(([key, , color]) => spots[key].map(([x, v]) => ({ key, color, x, v })))).join('circle')
      .attr('cx', (d) => d.x).attr('cy', (d) => d.v).attr('r', r).attr('fill', (d) => d.color)
    tip(dots, (d) => ({ title: row.event, rows: [...shares(d.key), ['Shots counted', fmt.int(row.shots)]] }), { focus: false })

    // a thin line leads from each hole to its number
    const labels = { inner: [innerR * 0.7, y(PORT.center) - innerR * 0.7, y(110)], outer: [hexR * 0.82, y(PORT.center) + 14, y(90)], bottom: [slotW / 2, slotY, y(40)],
      missed: [null, null, y(0) - 58] }
    for (const [key, name] of HOLES) {
      const [x1, y1, at] = labels[key], x = key === 'missed' ? side + 18 : side + 36
      if (x1 !== null) g.append('path').attr('d', `M${x1},${y1}L${side + 12},${at - 6}H${x - 5}`).attr('fill', 'none').attr('stroke', C.ink2)
      g.append('text').attr('class', 'strong').attr('x', x).attr('y', at).style('font-size', '20px').text(percent(row[key]))
      g.append('text').attr('class', 'soft').attr('x', x + textWidth(percent(row[key]), 20, 700) + 6).attr('y', at).text(name.toLowerCase())
    }
  })
}

export function takeaway(rows) {
  const [a, b] = rows, made = (d) => 1 - d.missed, inner = (d) => d.inner / made(d)
  return `At both events the outer port gets the most: ${fmt.pct(a.outer)} and ${fmt.pct(b.outer)} of all shots land there. The strong Chezy Champs field missed ${fmt.pct(b.missed)} instead of ${fmt.pct(a.missed)}, but not by finding the inner port more often: that took ${fmt.pct(inner(a))} and ${fmt.pct(inner(b))} of the scored cells.`
}
