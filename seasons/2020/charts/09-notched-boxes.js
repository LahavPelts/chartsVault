import { d3, frame, xAxis, legend, tip, seq, roomFor, C, fmt } from '../../../lib/vault.js'
import { boxStats, iqr } from '../../../lib/stats.js'

export const meta = {
  id: '2020-09',
  title: 'Which of these differences is real?',
  question: 'Do robots at a strong off-season event really score more, and did robots improve during each event?',
  form: 'Notched box plot',
  family: 'distribution',
  data: ['scouting_6328_ctnct.csv', 'scouting_6328_chezy2021.csv'],
  scope: 'Northern Connecticut 2020 (week 1, 76 matches) and Chezy Champs (off-season, October 2021, 65 matches), all robots',
  shape: '[{ event, part, n, median, q1, q3, low, high, outliers, notch: [from, to] }] one row per box',
  read: 'A box holds the middle half of all robot scores, and its waist is the median, the one in the middle. The narrow part (the notch) shows how far the median could move by luck: 1.57 × box length ÷ √ of the number of scores. If the notches of two boxes do not overlap, the medians are really different, with about 95% confidence. Scores are power cells, counted by scouts.',
  adapt: 'Compare any groups: two events, two drivers, before and after a repair. Change EVENTS and VALUE.',
}

const VALUE = 'cells'
const EVENTS = { scouting_6328_ctnct: 'Northern Connecticut, week 1', scouting_6328_chezy2021: 'Chezy Champs, off-season' }
const PARTS = ['First half', 'Second half']

export function prepare(files) {
  return Object.entries(EVENTS).flatMap(([file, event]) => {
    const middle = d3.max(files[file], (r) => r.match_number) / 2
    return PARTS.map((part, i) => {
      const values = files[file].filter((r) => (r.match_number > middle) === (i === 1)).map((r) => r[VALUE])
      const s = boxStats(values), reach = 1.57 * iqr(values) / Math.sqrt(s.n)
      return { event, part, ...s, notch: [s.median - reach, s.median + reach] }
    })
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 390, margin: { top: 8, left: roomFor(PARTS), right: 14 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.max)], [0, f.w]).nice(), block = f.h / 2, half = 21
  const events = Object.values(EVENTS), mid = (d) => events.indexOf(d.event) * block + 54 + PARTS.indexOf(d.part) * 58
  const color = (d) => (d.event === events[0] ? C.s2 : C.s1), pale = (d) => seq([0, 1], d.event === events[0] ? 'o' : 'q')(0.3)

  legend(f, [{ label: 'Notch: where the true median could be', color: C.ink2 }, { label: 'Unusually high score', color: C.ink2, shape: 'ring' }])
  xAxis(f, x, { label: 'Power cells scored by one robot in one match', grid: true })
  f.g.append('g').selectAll('text').data(events).join('text').attr('class', 'strong halo').attr('y', (d, i) => i * block + 14).style('font-size', '13px').text((d) => d)
  f.g.append('g').selectAll('text').data(rows).join('text').attr('text-anchor', 'end').attr('x', -10).attr('y', (d) => mid(d) + 4).text((d) => d.part)

  f.g.append('g').attr('stroke', C.ink2).attr('stroke-width', 1.5).selectAll('path').data(rows).join('path')
    .attr('d', (d) => `M${x(d.low)},${mid(d)}H${x(d.q1)}M${x(d.q3)},${mid(d)}H${x(d.high)}M${x(d.low)},${mid(d) - 6}v12M${x(d.high)},${mid(d) - 6}v12`)
  const shape = (d) => {
    const [a, b] = d.notch.map(x), l = x(d.q1), m = x(d.median), r = x(d.q3), waist = half * 0.42, y = mid(d)
    return `M${l},${y - half}H${a}L${m},${y - waist}L${b},${y - half}H${r}V${y + half}H${b}L${m},${y + waist}L${a},${y + half}H${l}Z`
  }
  const marks = f.g.append('g').selectAll('path').data(rows).join('path').attr('d', shape).attr('fill', pale).attr('stroke', color).attr('stroke-width', 1.5)
  f.g.append('g').attr('stroke', C.ink).attr('stroke-width', 3).selectAll('line').data(rows).join('line')
    .attr('x1', (d) => x(d.median)).attr('x2', (d) => x(d.median)).attr('y1', (d) => mid(d) - half * 0.42).attr('y2', (d) => mid(d) + half * 0.42)
  f.g.append('g').attr('fill', C.ink2).selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.notch[0])).attr('width', (d) => x(d.notch[1]) - x(d.notch[0])).attr('y', (d) => mid(d) + half + 3).attr('height', 3)
  f.g.append('g').attr('fill', 'none').attr('stroke', color(rows[0])).selectAll('circle').data(rows.flatMap((d) => [...new Set(d.outliers)].map((v) => ({ ...d, v })))).join('circle')
    .attr('cx', (d) => x(d.v)).attr('cy', mid).attr('r', 3.5).attr('stroke', color).attr('stroke-width', 1.5)
  tip(marks, (d) => ({ title: `${d.event}, ${d.part.toLowerCase()}`, rows: [['Median', fmt.auto(d.median), color(d)], ['Notch', d.notch.map(fmt.one).join(' to ')], ['Middle half', `${fmt.auto(d.q1)} to ${fmt.auto(d.q3)}`], ['Robot scores', d.n]] }))
}

export function takeaway(rows) {
  const apart = (a, b) => a.notch[1] < b.notch[0] || b.notch[1] < a.notch[0], [a1, a2, b1, b2] = rows
  const between = [a1, a2].every((a) => [b1, b2].every((b) => apart(a, b))), changed = [[a1, a2], [b1, b2]].filter(([a, b]) => apart(a, b)).length
  const events = `The gap between the two events ${between ? 'is real' : 'could be luck'}: medians of ${fmt.auto(a1.median)} and ${fmt.auto(a2.median)} cells against ${fmt.auto(b1.median)} and ${fmt.auto(b2.median)}.`
  return `${events} ${changed ? `The change from first to second half is real at ${changed} of the 2 events.` : 'The change from first to second half could be luck at both events, because the notches overlap.'}`
}
