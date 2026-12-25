import { d3, frame, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy, matchOrder } from '../../../lib/data.js'

export const meta = {
  id: '2018-31',
  title: 'What happens the match after a failed climb?',
  question: 'Once a robot fails to climb, does it climb, fail, park or do neither the next time we see it?',
  form: 'State diagram',
  family: 'flow',
  data: 'scouting_spartronics4915.csv',
  scope: 'Mount Vernon and Glacier Peak 2018, robots scouted in two or more matches',
  shape: '[{ from, to, times, chance }] one row per arrow',
  read: 'Each circle is how a robot ended a match. An arrow shows how often one ending was followed by another in the next scouted match of the same robot at the same event. A loop means the same ending twice. Neither means it kept playing on the floor. Scouts wrote down the endings. The number under the orange circle’s name says how many failed climbs this is based on.',
  adapt: 'Works for any list of states per robot per match. Rename STATES and set FOCUS to the state you ask about.',
}

const FOCUS = 'Climb failed'
const STATES = {   // name: [does this scouting answer belong here?, position across, position down]
  'Climb failed': [(e) => e.startsWith('failed'), 0.2, 0.5],
  'Climbed': [(e) => e.startsWith('climb'), 0.5, 0.2],
  'Parked': [(e) => e === 'parked', 0.8, 0.5],
  'Neither': [() => true, 0.5, 0.8],
}
const stateOf = (r) => (r.endgame ? Object.keys(STATES).find((s) => STATES[s][0](r.endgame)) : null)

export function prepare({ scouting_spartronics4915: scouting }) {
  const steps = []
  for (const robot of groupBy(scouting.filter((r) => r.on_schedule === 1 && r.entry === 1), (r) => `${r.event} ${r.team}`).values()) {
    for (const [a, b] of d3.pairs(sortBy(robot, (r) => matchOrder(r.match)).map(stateOf))) if (a && b) steps.push({ from: a, to: b })
  }
  return [...groupBy(steps, 'from')].flatMap(([from, g]) => [...groupBy(g, 'to')].map(([to, s]) => ({ from, to, times: s.length, chance: s.length / g.length })))
}

export function draw(el, rows) {
  const f = frame(el, { height: 460, margin: { top: 8, right: 6, bottom: 8, left: 6 } }), narrow = f.w < 500
  const R = narrow ? 32 : 46, W = Math.min(f.w, 700), at = (s) => [(f.w - W) / 2 + STATES[s][1] * W, STATES[s][2] * f.h]
  const width = (d) => 1.5 + d.chance * 13, focus = (d) => d.from === FOCUS

  // each arrow is a curve that leaves one circle and stops just before the next; loops sit on the outer side
  const shape = (d) => {
    const [x0, y0] = at(d.from), [x1, y1] = at(d.to), head = 7 + width(d)
    if (d.from === d.to) {
      const a = Math.atan2(y0 - f.h / 2, x0 - f.w / 2), p = (t, r) => [x0 + Math.cos(a + t) * r, y0 + Math.sin(a + t) * r], far = R + (narrow ? 24 : 44)
      const s = p(-0.42, R + 2), e = p(0.42, R + head), c1 = p(-0.8, far + 30), c2 = p(0.8, far + 30)
      return { d: `M${s}C${c1} ${c2} ${e}`, tip: e, angle: Math.atan2(e[1] - c2[1], e[0] - c2[0]), label: p(0, far) }
    }
    const len = Math.hypot(x1 - x0, y1 - y0), n = [-(y1 - y0) / len, (x1 - x0) / len], bend = len * 0.16
    const c = [(x0 + x1) / 2 + n[0] * bend, (y0 + y1) / 2 + n[1] * bend], edge = (p, r) => { const l = Math.hypot(c[0] - p[0], c[1] - p[1]); return [p[0] + ((c[0] - p[0]) / l) * r, p[1] + ((c[1] - p[1]) / l) * r] }
    const s = edge([x0, y0], R + 2), e = edge([x1, y1], R + head)
    return { d: `M${s}Q${c} ${e}`, tip: e, angle: Math.atan2(y1 - e[1], x1 - e[0]), label: [0, 1].map((i) => 0.25 * s[i] + 0.5 * c[i] + 0.25 * e[i]) }
  }
  const arrows = d3.sort(rows, focus).map((d) => ({ ...d, ...shape(d), color: focus(d) ? C.s2 : C.muted }))

  const g = f.g.append('g').selectAll('g').data(arrows).join('g').attr('opacity', (d) => (focus(d) ? 1 : 0.55))
  g.append('path').attr('d', (d) => d.d).attr('fill', 'none').attr('stroke', (d) => d.color).attr('stroke-width', width)
  g.append('path').attr('d', (d) => { const h = 6 + width(d), w = 3 + width(d) * 0.75; return `M${h - 1},0L0,${w}V${-w}z` })
    .attr('transform', (d) => `translate(${d.tip})rotate(${(d.angle * 180) / Math.PI})`).attr('fill', (d) => d.color)
  tip(g, (d) => ({ title: `${d.from}, then ${d.to.toLowerCase()}`, rows: [['Chance', fmt.pct(d.chance)], ['Times seen', d.times]] }))

  const c = f.g.append('g').style('pointer-events', 'none').selectAll('g').data(Object.keys(STATES)).join('g').attr('transform', (d) => `translate(${at(d)})`)
  c.append('circle').attr('r', R).attr('fill', C.surface).attr('stroke', (d) => (d === FOCUS ? C.s2 : C.axis)).attr('stroke-width', (d) => (d === FOCUS ? 3 : 1.5))
  c.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', (d) => (d === FOCUS ? -2 : 4)).style('font-size', narrow ? '10px' : '13px').text((d) => d)
  c.filter((d) => d === FOCUS).append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('y', 13).text(`${d3.sum(rows.filter(focus), (d) => d.times)} times`)
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(arrows.filter(focus)).join('text').attr('class', 'halo strong')
    .attr('x', (d) => d.label[0]).attr('y', (d) => d.label[1] + 5).attr('text-anchor', 'middle').style('font-size', '15px').text((d) => fmt.pct(d.chance))
}

export function takeaway(rows) {
  const again = rows.find((d) => d.from === FOCUS && d.to === 'Climbed'), after = rows.find((d) => d.from === 'Climbed' && d.to === 'Climbed')
  const total = d3.sum(rows.filter((d) => d.from === FOCUS), (d) => d.times)
  return `After a failed climb, the robot climbed in its next scouted match ${fmt.pct(again.chance)} of the time (${again.times} of ${total}). After a successful climb it was ${fmt.pct(after.chance)}.`
}
