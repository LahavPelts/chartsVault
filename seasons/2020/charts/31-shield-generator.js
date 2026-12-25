import { d3, frame, legend, tip, bar, C, fmt } from '../../../lib/vault.js'
import { summarise } from '../../../lib/data.js'
import { sum } from '../../../lib/stats.js'

export const meta = {
  id: '2020-31',
  title: 'How many robots hang on the switch?',
  question: 'How often do zero, one, two or all three robots of an alliance hang at the end of the match?',
  form: 'Shield generator diagram',
  family: 'field',
  data: ['scouting_6328_ctnct.csv', 'scouting_6328_chezy2021.csv'],
  scope: 'Northern Connecticut 2020 (152 alliances) and Chezy Champs, an off-season event in 2021 (129 alliances)',
  shape: '[{ robots, points, event1, event2, count1, count2 }] one row per number of hanging robots; event1 and event2 are shares',
  read: 'The shield generator holds a long bar, the switch, that swings like a scale. Each hanging robot is worth 25 points, and a level bar adds 15 for the alliance. With 65 points the alliance gets an extra ranking point: two robots hang and the bar is level, or all three hang. The bars show the share of alliances. Scouts did not write down if the bar was level, so the tilt is only a drawing.',
  adapt: 'Works for every endgame with a counted number of robots. Change EVENTS, HANG and LEVEL, and redraw the small picture in generator().',
}

const EVENTS = ['scouting_6328_ctnct', 'scouting_6328_chezy2021'], NAMES = ['Week 1 district event, 2020', 'Chezy Champs, 2021']
const HANG = 25, LEVEL = 15, GOAL = 65

export function prepare(files) {
  const alliances = EVENTS.map((e) => summarise(files[e], ['match', 'alliance'], { seen: (g) => g.length, hanging: (g) => sum(g.map((r) => r.climbed)) })
    .filter((a) => a.seen === 3))
  return [0, 1, 2, 3].map((robots) => {
    const [count1, count2] = alliances.map((list) => list.filter((a) => a.hanging === robots).length)
    return { robots, points: robots * HANG, event1: count1 / alliances[0].length, event2: count2 / alliances[1].length, count1, count2 }
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 420, margin: { top: 30, left: 6, right: 6, bottom: 24 } }), small = f.w < 500
  const x = d3.scaleBand(rows.map((d) => d.robots), [0, f.w]).paddingInner(0.08), w = x.bandwidth(), picture = 176, colors = [C.s1, C.s2]
  const y = d3.scaleLinear([0, d3.max(rows, (d) => Math.max(d.event1, d.event2))], [f.h, picture + 62])
  legend(f, NAMES.map((label, i) => ({ label, color: colors[i] })))

  const enough = rows.filter((d) => d.points + LEVEL >= GOAL), left = x(enough[0].robots) - 4
  f.g.append('rect').attr('x', left).attr('y', -26).attr('width', f.w - left + 4).attr('height', f.h + 28).attr('rx', 4).attr('fill', C.faint)
  f.g.append('text').attr('class', 'soft').attr('x', left + (f.w - left) / 2).attr('y', -10).attr('text-anchor', 'middle')
    .text(small ? 'Can reach 65 points' : 'Can reach 65 points for the extra ranking point')

  const column = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${x(d.robots) + w / 2},0)`)
  column.each(function (d) { generator(d3.select(this), d.robots, Math.min(w / 2 - 3, 76)) })
  column.append('text').attr('class', 'strong').attr('y', picture).attr('text-anchor', 'middle').style('font-size', small ? '12px' : '14px')
    .text((d) => (small ? `${d.robots} hang${d.robots === 1 ? 's' : ''}` : `${d.robots || 'No'} robot${d.robots === 1 ? ' hangs' : 's hang'}`))
  column.append('text').attr('class', 'soft').attr('y', picture + 17).attr('text-anchor', 'middle')
    .text((d) => (d.robots ? (small ? `${d.points} or ${d.points + LEVEL}` : `${d.points} points, ${d.points + LEVEL} if level`) : `0${small ? '' : ' points'}`))

  const bars = rows.flatMap((d) => NAMES.map((name, i) => ({ ...d, name, i, share: d['event' + (i + 1)], count: d['count' + (i + 1)] }))),
    thick = Math.min(24, w / 2 - 8), gap = small ? 6 : 16
  const px = (b) => x(b.robots) + w / 2 + (b.i ? gap / 2 : -gap / 2 - thick)
  const marks = f.g.append('g').selectAll('path').data(bars).join('path').attr('d', (b) => bar(px(b), y(b.share), thick, f.h - y(b.share), 'up'))
    .attr('fill', (b) => colors[b.i])
  f.g.append('line').attr('x2', f.w).attr('y1', f.h).attr('y2', f.h).attr('stroke', C.axis)
  f.g.append('g').selectAll('text').data(bars).join('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('x', (b) => px(b) + thick / 2)
    .attr('y', (b) => y(b.share) - 5)
    .style('font-size', small ? '11px' : '13px').text((b) => fmt.pct(b.share))
  f.g.append('text').attr('class', 'soft').attr('y', f.h + 16).text('Share of alliances')
  tip(marks, (b) => ({ title: `${b.robots} hanging`, rows: [[b.name, fmt.pct1(b.share), colors[b.i]], ['Alliances', b.count], ['Hang points', b.points]] }))
}

/** The switch from the side: a frame, a bar on a hinge and robots below it. One robot alone tips the bar. */
function generator(g, robots, half) {
  const angle = { 1: 11, 3: 0 }[robots] ?? 0, floor = 150, hinge = 40, size = half * 0.42, places = { 0: [], 1: [0.62], 2: [-0.62, 0.62], 3: [-0.68, 0, 0.68] }[robots]
  g.append('path').attr('d', `M${-half},${floor}L${-half * 0.72},12H${half * 0.72}L${half},${floor}`).attr('fill', 'none').attr('stroke', C.axis)
    .attr('stroke-width', 4).attr('stroke-linejoin', 'round')
  g.append('line').attr('x1', -half - 3).attr('x2', half + 3).attr('y1', floor).attr('y2', floor).attr('stroke', C.axis)
  g.append('line').attr('y1', 12).attr('y2', hinge).attr('stroke', C.axis).attr('stroke-width', 3)
  g.append('line').attr('x1', -half * 0.92).attr('x2', half * 0.92).attr('y1', hinge).attr('y2', hinge).attr('transform', `rotate(${angle},0,${hinge})`)
    .attr('stroke', C.ink2).attr('stroke-width', 5).attr('stroke-linecap', 'round')
  for (const p of places) {
    const cx = p * half, top = hinge + cx * Math.tan((angle * Math.PI) / 180)
    g.append('line').attr('x1', cx).attr('x2', cx).attr('y1', top).attr('y2', top + 26).attr('stroke', C.ink2).attr('stroke-width', 2)
    g.append('rect').attr('x', cx - size / 2).attr('y', top + 26).attr('width', size).attr('height', size).attr('rx', 3).attr('fill', C.ink2)
    g.append('rect').attr('x', cx - size / 2 - 2).attr('y', top + 26 + size * 0.72).attr('width', size + 4).attr('height', size * 0.28).attr('rx', 2).attr('fill', C.muted)
  }
  g.append('circle').attr('cy', hinge).attr('r', 4).attr('fill', C.surface).attr('stroke', C.ink2).attr('stroke-width', 2)
}

export function takeaway(rows) {
  const two = (key) => sum(rows.filter((d) => d.robots >= 2).map((d) => d[key]))
  return `At the strong off-season event two or more robots hang in ${fmt.pct(two('event2'))} of the alliances. At a normal week 1 event it is ${fmt.pct(two('event1'))}, and in ${fmt.pct(rows[0].event1)} nobody hangs. A second climber is what opens the way to 65 points.`
}
