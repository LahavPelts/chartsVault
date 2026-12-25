import { d3, frame, yAxis, tip, seq, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { boxStats, mean } from '../../../lib/stats.js'

export const meta = {
  id: '2020-08',
  title: 'Do defended robots still score?',
  question: 'How many power cells does a shooter score when an opponent gets in its way, and when nobody does?',
  form: 'Box plot with points',
  family: 'distribution',
  data: 'scouting_6328_ctnct.csv',
  scope: 'Northern Connecticut 2020 (week 1), 76 qualification matches, robots that average 2 or more cells with drivers',
  shape: '[{ group, value, team, match }] one row per robot and match',
  read: 'Every dot is one robot in one match, and equal scores stand side by side. The box holds the middle half of the matches; the thick line in it is the median, the match in the middle. The thin lines reach the last normal match. Scouts wrote down who was defended. Opponents choose whom to defend, and one cell between two medians can be luck, so this is a hint, not a proof.',
  adapt: 'Works for any yes or no column that splits your matches in two. Change GROUPS and VALUE.',
}

const VALUE = 'tele_cells'
const MIN_AVERAGE = 2   // robots that hardly shoot would hide the effect
const GROUPS = { 'Nobody defended it': (r) => r.was_defended === 0, 'Defended': (r) => r.was_defended === 1 }

export function prepare({ scouting_6328_ctnct: scouting }) {
  const played = scouting.filter((r) => !r.disabled)
  const shooters = [...groupBy(scouting, 'team').values()].filter((g) => mean(g.map((r) => r[VALUE])) >= MIN_AVERAGE).map((g) => g[0].team)
  return Object.entries(GROUPS).flatMap(([group, test]) => played.filter((r) => shooters.includes(r.team) && test(r))
    .map((r) => ({ group, value: r[VALUE], team: r.team, match: r.match })))
}

export function draw(el, rows) {
  const narrow = el.clientWidth < 500, f = frame(el, { height: narrow ? 640 : 430, margin: { top: 60, left: 30, right: 4, bottom: 12 } })
  // side by side on a wide screen, one above the other on a phone
  const between = 66, h = narrow ? (f.h - between) / 2 : f.h
  const groups = [...groupBy(rows, 'group')], y = d3.scaleLinear([0, d3.max(rows, (d) => d.value) + 1], [h - 6, 0])
  const widest = groups.map(([, g]) => d3.max([...groupBy(g, 'value').values()], (v) => v.length)), box = narrow ? 30 : 46, gap = narrow ? 14 : 24
  // both groups get the same dot size, and the space each one needs
  const room = narrow ? (f.w - 14 - box - gap) / d3.max(widest) : (f.w - 2 * (box + gap) - 40) / d3.sum(widest)
  const r = Math.min(4.5, (room - 1) / 2), step = 2 * r + 1, color = [C.s1, C.s2]
  const place = (i) => (narrow ? [14, i * (h + between)] : [i ? 14 + box + gap + widest[0] * step + 40 : 14, 0])

  yAxis({ ...f, h }, y, { label: 'Power cells scored with drivers in one match' }).select('.axis-label').attr('y', -44)
  if (narrow) yAxis({ ...f, h, g: f.g.append('g').attr('transform', `translate(0,${h + between})`) }, y)
  groups.forEach(([group, g], i) => {
    const s = boxStats(g.map((d) => d.value)), at = f.g.append('g').attr('transform', `translate(${place(i)})`), c = box / 2
    at.append('text').attr('class', 'strong').attr('y', -20).style('font-size', '13px').text(group)
    at.append('text').attr('class', 'soft').attr('y', -5).text(`${s.n} robot scores`)
    at.append('path').attr('stroke', C.ink2).attr('stroke-width', 1.5).attr('fill', 'none').attr('d', `M${c},${y(s.q3)}V${y(s.high)}M${c - 8},${y(s.high)}h16M${c},${y(s.q1)}V${y(s.low)}M${c - 8},${y(s.low)}h16`)
    const mark = at.append('rect').datum(s).attr('width', box).attr('y', y(s.q3)).attr('height', y(s.q1) - y(s.q3)).attr('rx', 2).attr('fill', seq([0, 1], i ? 'o' : 'q')(0.3)).attr('stroke', C.ink2)
    at.append('line').attr('x2', box).attr('y1', y(s.median)).attr('y2', y(s.median)).attr('stroke', C.ink).attr('stroke-width', 3)
    at.append('text').attr('class', 'strong').attr('x', c).attr('y', y(s.median) - 6).attr('text-anchor', 'middle').style('font-size', '13px').style('pointer-events', 'none').text(fmt.auto(s.median))
    tip(mark, () => ({ title: group, rows: [['Median', fmt.auto(s.median)], ['Middle half', `${fmt.auto(s.q1)} to ${fmt.auto(s.q3)}`], ['Best match', s.max]] }))

    const dots = [...groupBy(g, 'value').values()].flatMap((v) => v.map((d, k) => ({ ...d, k })))
    const marks = at.append('g').selectAll('circle').data(dots).join('circle').attr('cx', (d) => box + gap + d.k * step).attr('cy', (d) => y(d.value)).attr('r', r).attr('fill', color[i])
    tip(marks, (d) => ({ title: `${d.team}, ${d.match}`, rows: [['Power cells', d.value, color[i]]] }))
  })
}

export function takeaway(rows) {
  const [free, defended] = [...groupBy(rows, 'group').values()].map((g) => boxStats(g.map((d) => d.value)))
  const [often, still] = [...groupBy(rows, 'group').values()].map((g) => fmt.pct(g.filter((d) => d.value >= free.median).length / g.length))
  if (defended.median >= free.median) return `Yes. The median is ${fmt.auto(defended.median)} cells for defended robots and ${fmt.auto(free.median)} for the others.`
  return `Yes, only a little less. The median is ${fmt.auto(defended.median)} cells for defended robots and ${fmt.auto(free.median)} for the others. Defended robots scored ${fmt.auto(free.median)} or more in ${still} of their matches, the others in ${often}.`
}
