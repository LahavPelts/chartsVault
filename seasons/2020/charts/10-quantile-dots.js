import { d3, frame, xAxis, choose, slider, memory, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, top } from '../../../lib/data.js'
import { kde, mean, normalCdf } from '../../../lib/stats.js'

export const meta = {
  id: '2020-10',
  title: 'What will this robot score next time?',
  question: 'How likely is it that a robot reaches the number of power cells we need?',
  form: 'Quantile dot plot',
  family: 'distribution',
  data: 'scouting_6328_chezy2021.csv',
  scope: 'Chezy Champs, an off-season event in October 2021 with the 2020 game: 65 qualification matches, the 12 robots that scored most',
  shape: '[{ team, average, matches: [cells], dots: [20 values] }] one row per robot, best first',
  read: 'There are 20 dots, and each one is a 5% chance. Count the coloured dots: 12 of 20 means the robot reaches the target about 12 times in 20. The dots come from the robot’s own matches (the small lines below), smoothed because a next match never copies an old one. Cells were counted by scouts. With about ten matches this is a rough guess.',
  adapt: 'Works for any score per match. Give prepare() your column and set TARGET to what your alliance needs.',
}

const VALUE = 'cells'
const SHOW = 12
const DOTS = 20
const TARGET = 25
const START = 1690

/** The score that share p of all next matches stays under, from a smoothed list of matches. Never below zero. */
function smoothQuantile(values, p) {
  const h = kde(values).bandwidth
  let lo = d3.min(values) - 5 * h, hi = d3.max(values) + 5 * h
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (mean(values.map((v) => normalCdf(mid, v, h))) < p) lo = mid; else hi = mid }
  return Math.max(0, lo)
}

export function prepare({ scouting_6328_chezy2021: scouting }) {
  const robots = [...groupBy(scouting, 'team')].map(([team, g]) => ({ team, average: mean(g.map((r) => r[VALUE])), matches: g.map((r) => r[VALUE]) }))
  return top(robots, SHOW, 'average').map((d) => ({ ...d, dots: d3.range(DOTS).map((i) => smoothQuantile(d.matches, (i + 0.5) / DOTS)) }))
}

/** Dots closer than one dot width go on the same stack. */
function stack(values, width) {
  const stacks = []
  for (const v of values) { const s = stacks.at(-1); if (s && v - s[0] < width) s.push(v); else stacks.push([v]) }
  return stacks
}

export function draw(el, rows) {
  const state = memory(el, { team: rows.some((d) => d.team === START) ? START : rows[0].team, target: TARGET }), robot = rows.find((d) => d.team === state.team)
  const limit = Math.ceil(d3.max(rows, (d) => d3.max([...d.dots, ...d.matches])) / 5) * 5, dot = limit / 24, size = ((el.clientWidth || 720) - 32) / 24, r = size / 2 - 1
  // tall enough for the highest stack of any robot, so the picture keeps its size when you choose another one
  const highest = d3.max(rows, (d) => d3.max(stack(d.dots, dot), (s) => s.length))
  const f = frame(el, { height: 44 + (highest + 0.5) * size + 62, margin: { top: 44, left: 16, right: 16, bottom: 62 } }), x = d3.scaleLinear([0, limit], [0, f.w])
  choose(f, { label: 'Robot', options: rows.map((d) => d.team), value: state.team }, (v) => { state.team = v; draw(el, rows) })
  slider(f, { label: 'Cells we need', min: 1, max: 50, step: 1, value: state.target }, (v) => { state.target = v; mark() })
  xAxis(f, x, { label: 'Power cells in the next match' })

  // each stack stands at the average of its dots
  const dots = stack(robot.dots, dot).flatMap((s) => s.map((value, i) => ({ value, i, at: x(mean(s)) })))
  const marks = f.g.append('g').selectAll('circle').data(dots).join('circle').attr('cx', (d) => Math.max(r, d.at)).attr('cy', (d) => f.h - (d.i + 0.5) * size).attr('r', r)
  f.g.append('g').attr('stroke', C.ink2).attr('stroke-width', 2).selectAll('line').data(robot.matches).join('line').attr('x1', x).attr('x2', x).attr('y1', f.h + 42).attr('y2', f.h + 54)
  f.g.append('text').attr('class', 'soft').attr('x', -10).attr('y', f.h + 34).text(`Its ${robot.matches.length} real matches`)
  const line = f.g.append('line').attr('class', 'ref').attr('y1', -14).attr('y2', f.h), text = f.g.append('text').attr('y', -26).style('font-size', '14px').attr('class', 'strong halo')
  tip(marks, (d) => ({ title: `${robot.team}: one chance in ${DOTS}`, rows: [['Power cells, about', fmt.int(d.value)]] }))

  function mark() {
    const p = x(state.target), hits = robot.dots.filter((v) => v >= state.target).length
    marks.attr('fill', (d) => (d.value >= state.target ? C.s1 : C.muted))
    line.attr('x1', p).attr('x2', p)
    text.attr('x', Math.max(90, Math.min(f.w - 90, p))).attr('text-anchor', 'middle').text(`${hits} of ${DOTS} dots reach ${state.target} cells`)
  }
  mark()
}

export function takeaway(rows) {
  const hits = (d) => d.dots.filter((v) => v >= TARGET).length, robot = rows.find((d) => d.team === START) ?? rows[0], best = d3.greatest(rows, hits), next = d3.max(rows.filter((d) => d !== best), hits)
  const start = `${robot.team} averages ${fmt.one(robot.average)} cells, but that is not a promise: it should reach ${TARGET} in about ${hits(robot)} of ${DOTS} matches.`
  return best === robot ? `${start} The next best robot gets ${next} of ${DOTS}.` : `${start} ${best.team} is the safest choice for that target, with ${hits(best)} of ${DOTS}.`
}
