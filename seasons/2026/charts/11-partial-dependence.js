import { d3, frame, xAxis, yAxis, tip, C, fmt } from '../../../lib/vault.js'
import { logisticFit, mean, quantile, sd } from '../../../lib/stats.js'

export const meta = {
  id: '2026-11',
  title: 'If only one thing changes, who wins?',
  question: 'How does the chance to win move when an alliance changes just one part of its score?',
  form: 'Partial dependence curves',
  family: 'relationship',
  data: ['matches.csv', 'events.csv'],
  scope: 'The 8 Championship divisions 2026, qualification matches without ties; the chances come from a model',
  shape: '[{ part, points: [{ x, chance }], low, high, gain }] one row per part of the score; low and high hold the middle 80% of alliances',
  read: 'A small model (logistic regression) learned from these matches how each part of the score goes with winning. Each panel changes one part and leaves everything else as it was in the real matches; the curve is the average chance to win. Steep means important. The thick piece of the curve covers the middle 80% of alliances, so read the difference there. All panels have the same height scale. The model does not know the opponent, and a strong part often comes with a strong alliance, so this shows what goes together and not what causes a win. Climbs are left out because fewer than one in ten alliances had any.',
  adapt: 'List the parts of the next game in PARTS. Use events of one level only: a score that wins in week 1 loses at the Championship.',
}

const PARTS = {
  'Auto fuel': (m) => m.auto_fuel,
  'Teleop fuel': (m) => m.transition_fuel + m.first_shift_fuel + m.second_shift_fuel,
  'Endgame fuel': (m) => m.endgame_fuel,
  'Points from fouls': (m) => m.foul,
}
const NAMES = Object.keys(PARTS), STEPS = 40

export function prepare({ matches, events }) {
  const divisions = new Set(events.filter((e) => e.type === 'champs_div').map((e) => e.event))
  const played = matches.filter((m) => divisions.has(m.event) && m.level === 'qm' && m.result !== 'T' && m.auto_fuel !== null)
  const X = played.map((m) => NAMES.map((n) => PARTS[n](m))), size = NAMES.map((_, j) => sd(X.map((r) => r[j])))
  const Z = X.map((r) => r.map((v, j) => v / size[j])), model = logisticFit(Z, played.map((m) => +(m.result === 'W')))
  return NAMES.map((part, j) => {
    const values = X.map((r) => r[j]), end = quantile(values, 0.99)
    const chance = (x) => mean(Z.map((r) => model.predict(r.with(j, x / size[j])))), low = quantile(values, 0.1), high = quantile(values, 0.9)
    const xs = d3.sort([...d3.range(STEPS + 1).map((i) => (i * end) / STEPS), low, high])
    return { part, points: xs.map((x) => ({ x, chance: chance(x) })), low, high, gain: chance(high) - chance(low) }
  })
}

export function draw(el, rows) {
  const columns = (el.clientWidth || 720) < 560 ? 2 : 4, lines = Math.ceil(rows.length / columns), gap = 16, panelH = columns === 4 ? 270 : 170, room = 66
  const f = frame(el, { height: lines * (panelH + room) + 48, margin: { top: 48, left: 40, right: 12, bottom: 0 } }), w = (f.w - gap * (columns - 1)) / columns
  const y = d3.scaleLinear([0, 1], [panelH, 0]), best = d3.greatest(rows, (d) => d.gain)
  f.g.append('text').attr('class', 'soft').attr('x', -f.margin.left + 2).attr('y', -36).text('Chance to win, all other parts as they were')

  f.g.append('text').attr('class', 'soft').attr('x', f.w).attr('y', lines * (panelH + room) - 26).attr('text-anchor', 'end').text('Points an alliance gets from this part')

  rows.forEach((d, i) => {
    const g = f.g.append('g').attr('transform', `translate(${(i % columns) * (w + gap)},${Math.floor(i / columns) * (panelH + room)})`), color = d === best ? C.s2 : C.s1
    const x = d3.scaleLinear([0, d.points.at(-1).x], [0, w]), p = { ...f, w, h: panelH, g }, line = d3.line((q) => x(q.x), (q) => y(q.chance))
    xAxis(p, x, { ticks: w < 140 ? 3 : 4 })
    yAxis(p, y, { format: i % columns ? () => '' : fmt.pct, values: [0, 0.25, 0.5, 0.75, 1] })
    g.append('text').attr('class', 'strong').attr('y', -10).style('font-size', '12px').text(d.part)
    const main = d.points.filter((q) => q.x >= d.low && q.x <= d.high), [from, to] = [main[0], main.at(-1)]
    g.append('path').attr('d', line(d.points)).attr('fill', 'none').attr('stroke', color).attr('stroke-width', 1.5).attr('opacity', 0.7)
    g.append('path').attr('d', line(main)).attr('fill', 'none').attr('stroke', color).attr('stroke-width', 5).attr('stroke-linecap', 'round')
    g.append('g').selectAll('text').data([[from, 17], [to, -11]]).join('text').attr('class', 'halo strong').attr('text-anchor', 'middle')
      .attr('x', ([q]) => Math.max(14, Math.min(w - 14, x(q.x)))).attr('y', ([q, dy]) => y(q.chance) + dy).text(([q]) => fmt.pct(q.chance))
    const dot = g.append('circle').attr('r', 4.5).attr('fill', color).attr('stroke', C.surface).attr('stroke-width', 2).style('display', 'none')
    let near = to
    tip(g.append('rect').datum(d).attr('width', w).attr('height', panelH).attr('fill', 'transparent')
      .on('pointermove', (e) => { near = d3.least(d.points, (q) => Math.abs(x(q.x) - d3.pointer(e)[0])); dot.style('display', null).attr('cx', x(near.x)).attr('cy', y(near.chance)) })
      .on('pointerleave', () => { near = to; dot.style('display', 'none') }),
    () => ({ title: d.part, rows: [['Points from this part', fmt.int(near.x)], ['Chance to win', fmt.pct(near.chance), color]] }))
  })
}

export function takeaway(rows) {
  const [first, second] = d3.sort(rows, (d) => -d.gain), ends = (d) => [d.low, d.high].map((v) => fmt.pct(d.points.find((q) => q.x === v).chance))
  const [a, b] = ends(first), [c, e] = ends(second)
  return `${first.part} matters most. Going from a low ${fmt.int(first.low)} to a high ${fmt.int(first.high)} moves the chance to win from ${a} to ${b}. For ${second.part.toLowerCase()}, the same step from low to high only moves it from ${c} to ${e}.`
}
