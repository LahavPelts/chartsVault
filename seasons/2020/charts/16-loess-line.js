import { d3, frame, xAxis, yAxis, legend, nearest, C, fmt } from '../../../lib/vault.js'
import { sortBy } from '../../../lib/data.js'
import { loess } from '../../../lib/stats.js'

export const meta = {
  id: '2020-16',
  title: 'Do robots that shoot more miss more?',
  question: 'Does accuracy fall when a robot takes many shots in one match?',
  form: 'Smoothed curve (LOESS)',
  family: 'relationship',
  data: 'scouting_6328_chezy2021.csv',
  scope: 'Chezy Champs, off-season event in October 2021, every robot that shot in 65 qualification matches',
  shape: '[{ match, shots, scored, accuracy, curve }] one row per robot per match, fewest shots first',
  read: 'Each faint dot is one robot in one match; stronger spots are several dots on top of each other. The curve (LOESS) is a kind of moving average: at every point it fits a short straight line to the closest half of the dots, and the nearest dots count most. It shows what goes together, not why: the best shooters also shoot the most. Shots were counted by people.',
  adapt: 'Works for any two numbers. A smaller SPAN follows the dots more closely, a larger one is calmer.',
}

const SPAN = 0.5   // share of the dots used for each point of the curve

export function prepare({ scouting_6328_chezy2021 }) {
  const rows = sortBy(scouting_6328_chezy2021.filter((r) => r.shots > 0), 'shots')
    .map((r) => ({ match: r.match, shots: r.shots, scored: r.cells, accuracy: r.cells / r.shots }))
  const at = [...new Set(rows.map((d) => d.shots))]
  const curve = new Map(loess(rows.map((d) => d.shots), rows.map((d) => d.accuracy), { span: SPAN, at }).map((v, i) => [at[i], Math.min(1, v)]))
  return rows.map((d) => ({ ...d, curve: curve.get(d.shots) }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 420, margin: { top: 30, right: 24 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.shots)], [0, f.w]).nice(), y = d3.scaleLinear([0, 1.05], [f.h, 0])
  const small = f.w < 500

  legend(f, [{ label: 'one robot in one match', color: C.s1, shape: 'dot' }, { label: 'smoothed average', color: C.s2, shape: 'line' }])
  xAxis(f, x, { label: 'Shots in the match (scored and missed)' })
  yAxis(f, y, { label: 'Share of shots scored', format: fmt.pct, ticks: 5 })
  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.shots)).attr('cy', (d) => y(d.accuracy))
    .attr('r', small ? 4 : 5).attr('fill', C.s1).attr('fill-opacity', 0.28)

  const curve = d3.rollups(rows, (g) => g[0].curve, (d) => d.shots)
  f.g.append('path').attr('d', d3.line((d) => x(d[0]), (d) => y(d[1]))(curve)).attr('fill', 'none').attr('stroke', C.s2).attr('stroke-width', 3).attr('stroke-linecap', 'round')
  const marks = [5, 20, 40].map((s) => d3.least(curve, (d) => Math.abs(d[0] - s)))
  const g = f.g.append('g').selectAll('g').data(marks).join('g').attr('transform', (d) => `translate(${x(d[0])},${y(d[1])})`)
  g.append('circle').attr('r', 4.5).attr('fill', C.s2).attr('stroke', C.surface).attr('stroke-width', 2)
  g.append('text').attr('class', 'strong halo').attr('y', 22).attr('text-anchor', 'middle').style('font-size', '13px').text((d) => fmt.pct(d[1]))
  nearest(f, rows, { x: (d) => x(d.shots), y: (d) => y(d.accuracy) }, (d) => ({
    title: `One robot in ${d.match}`, rows: [['Scored', `${d.scored} of ${d.shots}`], ['Accuracy', fmt.pct(d.accuracy)], ['Curve at this point', fmt.pct(d.curve), C.s2]],
  }))
}

export function takeaway(rows) {
  const rate = (g) => d3.sum(g, (d) => d.scored) / d3.sum(g, (d) => d.shots)
  const few = rate(rows.filter((d) => d.shots <= 10)), many = rate(rows.filter((d) => d.shots > 30))
  return `${many > few ? 'No, the opposite' : 'Yes'}: robots score ${fmt.pct(few)} of their shots in matches with 10 shots or fewer, and ${fmt.pct(many)} in matches with ` +
    `more than 30. ${many > few ? 'It is mostly the good shooters that shoot a lot.' : 'Many shots and good aim do not go together here.'}`
}
