import { d3, frame, xAxis, yAxis, legend, crosshair, C, fmt } from '../../../lib/vault.js'
import { mean, loess } from '../../../lib/stats.js'

export const meta = {
  id: '2024-37',
  title: 'When do score predictions become useful?',
  question: 'How far off is the predicted score, and does it get better as the event goes on?',
  form: 'Forecast error over time',
  family: 'prediction',
  data: 'matches.csv',
  scope: 'Israel district events 1 and 2 of 2024, both in the first week, 122 qualification matches',
  shape: '[{ event, match, alliance, score, predicted, error, simple }] one row per alliance per match, in the order played',
  read: 'Each dot is one alliance in one match. Its height is how many points the prediction missed by, too high or too low. The solid line is the typical miss at that moment of the event. The dashed line shows a lazy method for comparison: always guess the average of all scores so far. When the solid line is well below the dashed one, the prediction is worth using.',
  adapt: 'Works for any prediction made before each match. Return the predicted and the real score in prepare(). SPAN sets how smooth the lines are.',
}

const EVENTS = ['2024isde1', '2024isde2'], SPAN = 0.45, PART = 20

export function prepare({ matches }) {
  return EVENTS.flatMap((event) => {
    const played = d3.sort(matches.filter((r) => r.event === event && r.level === 'qm' && r.pred_score !== null), (r) => r.num), before = d3.rollup(played, (g) => d3.sum(g, (r) => r.score), (r) => r.num)
    return played.map((r) => {
      const past = [...before].filter(([num]) => num < r.num), average = past.length ? d3.sum(past, (d) => d[1]) / (2 * past.length) : null
      return { event, match: r.num, alliance: r.alliance, score: r.score, predicted: r.pred_score, error: Math.abs(r.score - r.pred_score), simple: average === null ? null : Math.abs(r.score - average) }
    })
  }).sort((a, b) => a.match - b.match)
}

export function draw(el, rows) {
  const small = el.clientWidth < 500, f = frame(el, { height: 420, margin: { top: 26, right: small ? 14 : 132 } })
  const last = d3.max(rows, (d) => d.match), at = d3.range(1, last + 1), known = rows.filter((d) => d.simple !== null)
  const x = d3.scaleLinear([0, last], [0, f.w]), y = d3.scaleLinear([0, d3.max(rows, (d) => d.error)], [f.h, 0]).nice()
  const smooth = (list, key) => loess(list.map((d) => d.match), list.map((d) => d[key]), { span: SPAN, at })
  const lines = [{ name: 'Prediction', values: smooth(rows, 'error'), color: C.s1 }, { name: 'Average so far', values: smooth(known, 'simple'), color: C.ink2 }]
  const line = d3.line((v, i) => x(at[i]), (v) => y(v))

  if (small) legend(f, [{ label: 'Prediction', color: C.s1, shape: 'line' }, { label: 'Guessing the average so far', color: C.ink2, shape: 'dash' }])
  yAxis(f, y, { label: 'Points off, too high or too low' })
  xAxis(f, x, { label: 'Qualification match' })
  f.g.append('g').attr('fill', C.muted).attr('fill-opacity', 0.75).selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.match)).attr('cy', (d) => y(d.error)).attr('r', small ? 2.5 : 3.5)
  f.g.append('path').attr('d', d3.area((i) => x(at[i]), (i) => y(lines[1].values[i]), (i) => y(Math.min(lines[0].values[i], lines[1].values[i])))(d3.range(last))).attr('fill', C.s1).attr('fill-opacity', 0.16)
  for (const l of lines) f.g.append('path').attr('d', line(l.values)).attr('fill', 'none').attr('stroke', C.surface).attr('stroke-width', 6)
  f.g.append('path').attr('class', 'ref').attr('d', line(lines[1].values))
  f.g.append('path').attr('d', line(lines[0].values)).attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 3)
  if (!small) {
    const end = f.g.append('g').selectAll('g').data(lines).join('g').attr('transform', (d) => `translate(${f.w + 10},${y(d.values.at(-1)) + 2})`)
    end.append('text').attr('class', 'strong').text((d) => d.name)
    end.append('text').attr('class', 'soft').attr('y', 15).text((d) => `${fmt.int(d.values.at(-1))} points off at the end`)
  }
  crosshair(f, { xs: at, x, dots: (m, i) => lines.map((l) => ({ y: y(l.values[i]), color: l.color })) },
    (m, i) => ({ title: `Around match ${m}`, rows: lines.map((l) => [l.name, `${fmt.one(l.values[i])} points off`, l.color]) }))
}

export function takeaway(rows) {
  const part = (list) => ({ p: mean(list.map((d) => d.error)), s: mean(list.map((d) => d.simple)) }), known = rows.filter((d) => d.simple !== null), first = part(known.filter((d) => d.match <= PART)), later = part(known.filter((d) => d.match > PART))
  return `In the first ${PART} matches the prediction missed by ${fmt.one(first.p)} points, ${first.s - first.p < 2 ? 'hardly better than' : 'against'} the ${fmt.one(first.s)} of simply guessing the average. After that it missed by ${fmt.one(later.p)} and the simple guess by ${fmt.one(later.s)}.${later.s - later.p > first.s - first.p ? ` Wait about ${PART} matches before you trust it.` : ''}`
}
