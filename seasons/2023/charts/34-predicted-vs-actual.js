import { d3, frame, xAxis, yAxis, legend, labelPoints, nearest, C, fmt } from '../../../lib/vault.js'
import { median } from '../../../lib/stats.js'

export const meta = {
  id: '2023-34',
  title: 'How good is the score prediction?',
  question: 'When ratings say an alliance will score 130, what does it really score?',
  form: 'Predicted versus actual plot',
  family: 'prediction',
  data: 'matches.csv',
  scope: 'Hopper division 2023, every alliance in the qualification matches',
  shape: '[{ match, alliance, predicted, actual, miss }] one row per alliance per match',
  read: 'Each dot is one alliance in one match. On the diagonal line the prediction was exactly right; above it the alliance scored more, below it less. The band holds the closer half of all predictions. The prediction adds up the EPA of the three robots before the match (EPA is a rating: the points a robot is expected to add). Scores are official.',
  adapt: 'Use it for any forecast you make yourself: put your own number in predicted. Set NAMED to the number of misses to label.',
}

const EVENT = '2023hop', NAMED = 5

export function prepare({ matches }) {
  return matches.filter((m) => m.event === EVENT && m.level === 'qm' && m.score > 0)
    .map((m) => ({ match: m.num, alliance: m.alliance, predicted: m.pred_score, actual: m.score, miss: m.score - m.pred_score }))
    .sort((a, b) => Math.abs(b.miss) - Math.abs(a.miss))
}

const typical = (rows) => median(rows.map((d) => Math.abs(d.miss)))

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 560, f = frame(el, { height: wide ? 480 : 380, margin: { top: 24, right: 14 } }), half = typical(rows)
  const values = rows.flatMap((d) => [d.predicted, d.actual]), lo = Math.floor((d3.min(values) - 4) / 10) * 10, hi = Math.ceil((d3.max(values) + 4) / 10) * 10
  const x = d3.scaleLinear([lo, hi], [0, f.w]), y = d3.scaleLinear([lo, hi], [f.h, 0]), inside = (d) => Math.abs(d.miss) <= half, r = wide ? 4.5 : 3.5

  legend(f, [{ label: `closer half: at most ${fmt.int(half)} points off`, color: C.s1, shape: 'dot' }, { label: 'further away', color: C.muted, shape: 'dot' }])
  xAxis(f, x, { label: 'Predicted score' })
  yAxis(f, y, { label: 'Real score' })
  const edge = [[lo, lo], [lo, lo + half], [hi - half, hi], [hi, hi], [hi, hi - half], [lo + half, lo]]
  f.g.append('path').attr('d', `M${edge.map(([a, b]) => `${x(a)},${y(b)}`).join('L')}Z`).attr('fill', 'var(--q1)')
  f.g.append('line').attr('x1', 0).attr('x2', f.w).attr('y1', f.h).attr('y2', 0).attr('stroke', C.ink2).attr('stroke-width', 1.5)
  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.predicted)).attr('cy', (d) => y(d.actual)).attr('r', r)
    .attr('fill', (d) => (inside(d) ? C.s1 : C.muted)).attr('stroke', C.surface).attr('stroke-width', 1)
  f.g.append('text').attr('class', 'soft halo').attr('x', 10).attr('y', 14).text('scored more than predicted')
  f.g.append('text').attr('class', 'soft halo').attr('x', f.w - 8).attr('y', f.h - 12).attr('text-anchor', 'end').text('scored less than predicted')

  const px = (d) => x(d.predicted), py = (d) => y(d.actual)
  labelPoints(f, rows.slice(0, wide ? NAMED : 3), { x: px, y: py, r, avoid: rows, cls: 'strong', text: (d) => (wide ? `Match ${d.match}: ${fmt.signed(d.miss, 0)}` : fmt.signed(d.miss, 0)) })
  nearest(f, rows, { x: px, y: py, r }, (d) => ({
    title: `Match ${d.match}, ${d.alliance}`,
    rows: [['Predicted', fmt.int(d.predicted)], ['Real score', d.actual], ['Difference', fmt.signed(d.miss, 0)]],
  }))
}

export function takeaway(rows) {
  const [worst] = rows, close = rows.filter((d) => Math.abs(d.miss) <= 30).length / rows.length
  return `Half of the predictions are at most ${fmt.int(typical(rows))} points off and ${fmt.pct(close)} are within 30. The biggest surprise is match ${worst.match}: an alliance scored ${fmt.int(Math.abs(worst.miss))} points ${worst.miss > 0 ? 'more' : 'less'} than the ${fmt.int(worst.predicted)} expected.`
}
