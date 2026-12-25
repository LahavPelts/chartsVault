import { d3, frame, xAxis, yAxis, tip, roomFor, C, fmt } from '../../../lib/vault.js'
import { sortBy, summarise } from '../../../lib/data.js'
import { median, quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2016-04',
  title: 'Which defense is fastest to cross?',
  question: 'How long does a robot need to drive over each kind of castle defense?',
  form: 'Lollipop chart',
  family: 'comparison',
  data: 'cycles_citrus1678.csv',
  scope: 'Four events in 2016, 5,862 successful crossings in driver control',
  shape: '[{ defense, value, fast, slow, crossings }] one row per defense, fastest first',
  read: 'The dot is the median time: half of the crossings were faster and half were slower. People timed them with two taps on a tablet, so compare the defenses with each other and do not trust any single time. Failed tries are not included.',
  adapt: 'Use it for any short list of times or averages. It is lighter than bars when all values are similar.',
}

export function prepare({ cycles_citrus1678 }) {
  const done = cycles_citrus1678.filter((r) => r.period === 'teleop' && r.success === 1)
  const seconds = (g) => g.map((r) => r.seconds)
  return sortBy(summarise(done, 'defense_name', {
    value: (g) => median(seconds(g)), fast: (g) => quantile(seconds(g), 0.25), slow: (g) => quantile(seconds(g), 0.75), crossings: (g) => g.length,
  }).map(({ defense_name, ...d }) => ({ defense: defense_name, ...d })), 'value')
}

export function draw(el, rows) {
  const f = frame(el, { height: rows.length * 34 + 52, margin: { top: 4, left: roomFor(rows.map((d) => d.defense)), right: 46 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.value)], [0, f.w]), y = d3.scalePoint(rows.map((d) => d.defense), [0, f.h]).padding(0.6)
  const color = (d) => (d === rows[0] ? C.s2 : C.s1)

  xAxis(f, x, { label: 'Median seconds to cross', grid: true, format: fmt.auto })
  yAxis(f, y, { grid: false }).classed('names', true)
  const marks = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(0,${y(d.defense)})`)
  marks.append('rect').attr('x', 0).attr('y', -14).attr('width', f.w).attr('height', 28).attr('fill', 'transparent')
  marks.append('line').attr('x2', (d) => x(d.value)).attr('stroke', color).attr('stroke-width', 2)
  marks.append('circle').attr('cx', (d) => x(d.value)).attr('r', 7).attr('fill', color)
  marks.append('text').attr('class', (d) => (d === rows[0] ? 'strong' : null)).attr('x', (d) => x(d.value) + 12).attr('y', 4).text((d) => `${fmt.two(d.value)} s`)
  tip(marks, (d) => ({
    title: d.defense,
    rows: [['Median', `${fmt.two(d.value)} s`], ['Middle half', `${fmt.two(d.fast)} to ${fmt.two(d.slow)} s`], ['Crossings timed', fmt.int(d.crossings)]],
  }))
}

export function takeaway(rows) {
  const first = rows[0], last = rows.at(-1)
  return `${first.defense} is fastest: ${fmt.two(first.value)} seconds for a typical crossing. ${last.defense} takes ${fmt.pct(last.value / first.value - 1)} longer, but that is only ${fmt.two(last.value - first.value)} seconds. Time alone is a weak reason to avoid a defense.`
}
