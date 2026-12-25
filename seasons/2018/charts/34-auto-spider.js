import { d3, tip, legend, cat, C, fmt } from '../../../lib/vault.js'
import { field } from '../../../lib/field.js'
import { summarise } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2018-34',
  title: 'From which start do auto cubes reach the scale?',
  question: 'Does the starting place decide whether a robot scores on the switch or on the scale in auto?',
  form: 'Spider field map',
  family: 'field',
  data: 'cycles_spartronics4915.csv',
  scope: 'Mount Vernon and Glacier Peak 2018, every auto cube with a time',
  shape: '[{ start, target, cubes, seconds }] one row per line',
  read: 'Lines run from the starting place to the target, thicker for more cubes. Seconds are the average time after the match starts. Scouts noted the side of the hall, not left or right of the driver, so which side is on top here is our choice. They did not note which plate was used.',
  adapt: 'Give STARTS and TARGETS a place on your field in metres. Any trip from A to B can be drawn this way.',
}

const STARTS = { judge_side: ['Judges’ side', 6.95], middle: ['Middle', 4.115], spectator_side: ['Audience side', 1.28] }   // name, metres from the lower wall
const TARGETS = { switch: ['Switch', 'blue_switch'], scale: ['Scale', 'scale_arm'] }
const START_X = 0.55

export function prepare({ cycles_spartronics4915: cycles }) {
  const seen = cycles.filter((r) => r.on_schedule === 1 && r.entry === 1 && STARTS[r.start_position])
  return summarise(seen, ['start_position', 'target'], { cubes: (g) => g.length, seconds: (g) => mean(g.map((r) => r.s_elapsed)) })
    .map(({ start_position, target, ...d }) => ({ start: start_position, target, ...d }))
}

export function draw(el, rows, { season }) {
  const small = (el.clientWidth || 720) < 500
  const f = field(el, season, { half: 'blue', maxHeight: 520, margin: { top: 4, bottom: 4, left: 4, right: small ? 26 : 50 } })
  const color = cat(Object.keys(TARGETS)), width = d3.scaleLinear([0, d3.max(rows, (d) => d.cubes)], [1, small ? 16 : 26])
  const line = (d) => {
    const [x0, y0] = [f.X(START_X), f.Y(STARTS[d.start][1])], end = f.at(TARGETS[d.target][1])
    const away = d.start === 'middle' ? 0 : d.start === 'judge_side' ? 1 : -1, x1 = f.X(end.x), y1 = f.Y(end.y + away * (d.target === 'scale' ? 1.1 : 1.35))
    // names of scale lines sit outside, names of switch lines inside, so no text lies on a line
    const t = d.target === 'scale' ? (away ? 0.66 : 0.84) : 0.55, side = d.target === 'scale' ? -away || -1 : away || -1
    return { ...d, x0, y0, x1, y1, lx: x0 + t * (x1 - x0), ly: y0 + t * (y1 - y0) + side * (width(d.cubes) / 2 + (away ? (small ? 17 : 20) : 12)) + 4 }
  }
  const lines = d3.sort(rows.map(line), (d) => -d.cubes)

  legend(f, Object.keys(TARGETS).map((t) => ({ label: `to the ${t}`, color: color(t), shape: 'line' })))
  const marks = f.g.append('g').selectAll('line').data(lines).join('line').attr('x1', (d) => d.x0).attr('y1', (d) => d.y0).attr('x2', (d) => d.x1).attr('y2', (d) => d.y1)
    .attr('stroke', (d) => color(d.target)).attr('stroke-width', (d) => width(d.cubes)).attr('stroke-opacity', 0.85).attr('stroke-linecap', 'round')
  tip(marks, (d) => ({ title: `${STARTS[d.start][0]} to the ${d.target}`, rows: [['Cubes', d.cubes], ['Average time', `${fmt.one(d.seconds)} s`]] }))
  f.g.append('g').selectAll('circle').data(Object.keys(STARTS)).join('circle').attr('cx', f.X(START_X)).attr('cy', (s) => f.Y(STARTS[s][1])).attr('r', small ? 8 : 11).attr('fill', C.ink2).attr('stroke', C.surface).attr('stroke-width', 2)

  const text = f.g.append('g').style('pointer-events', 'none')
  text.selectAll('.start').data(Object.keys(STARTS)).join('text').attr('class', 'halo strong').attr('x', f.X(START_X) - (small ? 10 : 14)).attr('y', (s) => f.Y(STARTS[s][1]) + (s === 'judge_side' ? -18 : small ? 24 : 32)).style('font-size', small ? '11px' : '13px').text((s) => STARTS[s][0])
  const labels = text.selectAll('.cubes').data(lines).join('text').attr('class', 'halo strong').attr('text-anchor', 'middle').style('font-size', small ? '10.5px' : '13px').attr('transform', (d) => `translate(${d.lx},${d.ly})`)
  labels.text((d) => `${d.cubes} ${d.cubes === 1 ? 'cube' : 'cubes'}`).append('tspan').style('font-weight', 400).attr('dx', 5).text((d) => `${fmt.one(d.seconds)} s`)
}

export function takeaway(rows) {
  const cubes = (test) => d3.sum(rows.filter(test), (d) => d.cubes), scale = cubes((d) => d.target === 'scale'), sw = cubes((d) => d.target === 'switch')
  return `The sides are the way to the scale: ${cubes((d) => d.target === 'scale' && d.start !== 'middle')} of ${scale} scale cubes came from there. The middle start is for the switch and brought ${cubes((d) => d.target === 'switch' && d.start === 'middle')} of its ${sw} cubes.`
}
