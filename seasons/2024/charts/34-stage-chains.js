import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2024-34',
  title: 'Which chain do robots climb?',
  question: 'Which of the three stage chains do robots hang from, and how often do two share one?',
  form: 'Stage diagram',
  family: 'field',
  data: 'official_breakdowns_wildstang.csv',
  scope: 'Central Illinois and Midwest regionals 2024, official results of 226 alliances in qualification matches',
  shape: '[{ chain, label, robots, shared, spotlights, robotsSeen }] one row per chain, left to right',
  read: 'The stage is a triangle with a chain on each side, seen from above, with the drivers at the bottom of the picture. Every dot is one robot that ended a match hanging from that chain. Two robots on the same chain earn 2 extra points, called harmony. A spotlight note is a note that the human player threw onto the microphone above a chain. Left and right are the driver’s left and right.',
  adapt: 'Works for any climbing structure with a few places: change CHAINS and the corner points in CORNERS.',
}

const CHAINS = [['stage_left', 'Left chain', 'mic_left'], ['center_stage', 'Centre chain', 'mic_center'], ['stage_right', 'Right chain', 'mic_right']]
const CORNERS = { podium: 'blue_stage_leg_podium', left: 'blue_stage_leg_amp_side', right: 'blue_stage_leg_table_side' }   // keys in season.json
const SIDES = { stage_left: ['podium', 'left'], center_stage: ['left', 'right'], stage_right: ['right', 'podium'] }

export function prepare({ official_breakdowns_wildstang: games }) {
  return CHAINS.map(([chain, label, mic]) => {
    const onIt = games.map((r) => [r.endgame1, r.endgame2, r.endgame3].filter((e) => e === chain).length)
    return { chain, label, robots: d3.sum(onIt), shared: d3.sum(onIt.filter((n) => n > 1)), spotlights: d3.sum(games, (r) => r[mic]), robotsSeen: games.length * 3 }
  })
}

export function draw(el, rows, { season }) {
  const small = el.clientWidth < 560, f = frame(el, { height: small ? 370 : 410, margin: { top: 6, bottom: 6, left: 4, right: 4 } })
  legend(f, [{ label: 'Robot alone on the chain', color: C.s1, shape: 'dot' }, { label: 'Two robots shared the chain', color: C.s2, shape: 'dot' }, { label: 'Spotlight notes', color: C.s4, shape: 'ring' }])
  const at = (key) => season.field.elements.find((e) => e.key === key), core = at('blue_stage_core'), k = small ? 52 : 88, r = small ? 3 : 4.6
  const cx = f.w / 2, cy = small ? 160 : 192, X = (p) => cx - (p.y - core.y) * k, Y = (p) => cy - (p.x - core.x) * k     // turned so the drivers are at the bottom
  const corner = Object.fromEntries(Object.entries(CORNERS).map(([name, key]) => [name, [X(at(key)), Y(at(key))]]))

  f.g.append('path').attr('d', `M${Object.values(corner).join('L')}Z`).attr('fill', C.faint).attr('stroke', C.axis)
  f.g.append('circle').attr('cx', cx).attr('cy', cy).attr('r', core.r * k).attr('fill', C.surface).attr('stroke', C.axis)
  f.g.append('text').attr('class', 'strong').attr('x', cx).attr('y', cy + 4).attr('text-anchor', 'middle').text('Stage')

  const place = rows.map((d) => {
    const [a, b] = SIDES[d.chain].map((c) => corner[c]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], out = Math.hypot(mid[0] - cx, mid[1] - cy), u = [(mid[0] - cx) / out, (mid[1] - cy) / out]
    const dots = d3.packSiblings(d3.range(d.robots).map((i) => ({ r: r + 0.8, shared: i < d.shared }))), size = d3.packEnclose(dots).r, far = size + (small ? 16 : 26)
    return { ...d, a, b, mid, u, dots, size, x: mid[0] + u[0] * far, y: mid[1] + u[1] * far }
  })
  const chains = f.g.append('g').attr('fill', 'none').attr('stroke', C.ink2)
  chains.selectAll('path').data(place).join('path').attr('d', (d) => `M${d.a}Q${d.mid[0] + d.u[0] * 14},${d.mid[1] + d.u[1] * 14} ${d.b}`).attr('stroke-width', 5).attr('stroke-dasharray', '7 2.5')
  f.g.append('g').selectAll('circle').data(Object.values(corner)).join('circle').attr('cx', (d) => d[0]).attr('cy', (d) => d[1]).attr('r', small ? 6 : 9).attr('fill', C.surface).attr('stroke', C.ink2).attr('stroke-width', 2)

  const group = f.g.append('g').selectAll('g').data(place).join('g').attr('transform', (d) => `translate(${d.x},${d.y})`)
  group.append('circle').attr('r', (d) => d.size + 3).attr('fill', C.surface).attr('fill-opacity', 0)
  group.selectAll('.robot').data((d) => d.dots).join('circle').attr('class', 'robot').attr('cx', (d) => d.x).attr('cy', (d) => d.y).attr('r', r).attr('fill', (d) => (d.shared ? C.s2 : C.s1))
  tip(group, (d) => ({ title: d.label, rows: [['Robots that climbed here', `${d.robots} of ${d.robotsSeen}`], ['Alone', d.robots - d.shared, C.s1], ['Two together', d.shared, C.s2], ['Spotlight notes', d.spotlights, C.s4]] }))

  // labels: beside the top cluster, below the two lower ones
  const label = f.g.append('g').style('pointer-events', 'none').selectAll('g').data(place).join('g').attr('transform', (d) => (d.chain === 'center_stage' ? `translate(${d.x + d.size + 14},${d.y - 14})` : `translate(${d.x},${d.y + d.size + 22})`))
    .attr('text-anchor', (d) => (d.chain === 'center_stage' ? 'start' : 'middle'))
  label.append('text').attr('class', 'strong').style('font-size', small ? '12px' : '14px').text((d) => `${d.label}: ${d.robots} robots`)
  label.append('text').attr('class', 'soft').attr('y', 17).text((d) => (d.shared ? `${d.shared} of them shared it` : 'never shared'))
  const notes = label.append('g').attr('transform', (d) => `translate(${d.chain === 'center_stage' ? 5 : -44},34)`)
  notes.append('circle').attr('cy', -4).attr('r', 4).attr('fill', 'none').attr('stroke', C.s4).attr('stroke-width', 2)
  notes.append('text').attr('class', 'soft').attr('x', 10).attr('text-anchor', 'start').text((d) => `${d.spotlights} spotlight note${d.spotlights === 1 ? '' : 's'}`)
  f.g.append('text').attr('class', 'soft').attr('x', cx).attr('y', corner.podium[1] + (small ? 24 : 32)).attr('text-anchor', 'middle').text('Drivers’ side')
}

export function takeaway(rows) {
  const all = d3.sum(rows, (d) => d.robots), least = d3.least(rows, (d) => d.robots), shared = d3.sum(rows, (d) => d.shared), sides = rows.filter((d) => d !== least)
  return `Only ${least.robots} of ${all} climbs used the ${least.label.toLowerCase()} (${fmt.pct(least.robots / all)}); ${sides.map((d) => `${d.robots} used the ${d.label.toLowerCase()}`).join(' and ')}. Sharing was rare too: ${shared} robots, or ${fmt.pct(shared / all)}, hung next to a partner.`
}
