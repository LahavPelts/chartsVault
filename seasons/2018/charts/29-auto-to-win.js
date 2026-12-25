import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'

export const meta = {
  id: '2018-29',
  title: 'Does the auto winner keep the scale and win?',
  question: 'When an alliance wins autonomous, how often does it also hold the scale longer, and does that decide the match?',
  form: 'Parallel sets',
  family: 'flow',
  data: 'matches.csv',
  scope: '13 events of 2018, 926 matches; ties in auto, on the scale or in the result are left out',
  shape: '[{ lead, scale, result, matches }] one row per path through the three columns',
  read: 'Follow the alliance that scored more in auto (the first 15 seconds) from left to right. Ribbon height is the number of matches. Holding the scale counts the whole match. The numbers are official.',
  adapt: 'Any three yes/no or small-group steps work. Change STEPS and the three labels made in prepare().',
}

const STEPS = [
  { key: 'lead', title: 'Lead after auto', values: ['20 or more', '10 to 19', '1 to 9'] },
  { key: 'scale', title: 'Held the scale', values: ['Longer', 'Shorter'] },
  { key: 'result', title: 'Result', values: ['Won', 'Lost'] },
]
const scalePoints = (r) => r.auto_scale_secs + r.teleop_scale_secs

export function prepare({ matches }) {
  const paths = new Map()
  for (const [a, b] of groupBy(matches.filter((r) => r.teleop_scale_secs !== null), (r) => r.event + r.match).values()) {
    if (!b || a.auto === b.auto || a.score === b.score || scalePoints(a) === scalePoints(b)) continue
    const [me, other] = a.auto > b.auto ? [a, b] : [b, a], gap = me.auto - other.auto
    const path = [gap >= 20 ? '20 or more' : gap >= 10 ? '10 to 19' : '1 to 9', scalePoints(me) > scalePoints(other) ? 'Longer' : 'Shorter', me.score > other.score ? 'Won' : 'Lost']
    paths.set(path.join('|'), (paths.get(path.join('|')) ?? 0) + 1)
  }
  return [...paths].map(([path, matches]) => { const [lead, scale, result] = path.split('|'); return { lead, scale, result, matches } })
}

export function draw(el, rows) {
  const f = frame(el, { height: 430, margin: { top: 26, right: 1, bottom: 6, left: 1 } })
  const total = d3.sum(rows, (d) => d.matches), box = Math.min(128, f.w * 0.24), gap = 14
  const x = (i) => (i * (f.w - box)) / (STEPS.length - 1), k = (f.h - gap * 2) / total
  const color = (d) => (d.result === 'Won' ? C.s1 : C.muted)

  // every path keeps one place inside each column, so a ribbon can be followed all the way through
  const orders = [['lead', 'scale', 'result'], ['scale', 'result', 'lead'], ['result', 'scale', 'lead']]
  const rankOf = (key, d) => STEPS.find((s) => s.key === key).values.indexOf(d[key])
  const nodes = [], at = new Map(rows.map((d) => [d, []]))
  STEPS.forEach((step, i) => {
    let y = (f.h - total * k - gap * (step.values.length - 1)) / 2
    for (const value of step.values) {
      const inside = d3.sort(rows.filter((d) => d[step.key] === value), ...orders[i].map((key) => (d) => rankOf(key, d))), n = d3.sum(inside, (d) => d.matches)
      nodes.push({ i, title: step.title, value, n, y, h: n * k })
      for (const d of inside) { at.get(d)[i] = y; y += d.matches * k }
      y += gap
    }
  })

  legend(f, [{ label: 'the auto winner won the match', color: C.s1 }, { label: 'it lost the match', color: C.muted }])
  f.g.append('g').selectAll('text').data(STEPS).join('text').attr('class', 'soft')
    .attr('x', (d, i) => x(i) + [0, box / 2, box][i]).attr('y', -10).attr('text-anchor', (d, i) => ['start', 'middle', 'end'][i]).text((d) => d.title)

  const link = d3.area((p) => p[0], (p) => p[1], (p) => p[2]).curve(d3.curveBumpX)
  const ribbons = f.g.append('g').selectAll('path').data([0, 1].flatMap((i) => rows.map((d) => ({ ...d, i, from: at.get(d)[i], to: at.get(d)[i + 1] })))).join('path')
    .attr('d', (d) => link([[x(d.i) + box, d.from, d.from + d.matches * k], [x(d.i + 1), d.to, d.to + d.matches * k]]))
    .attr('fill', color).attr('fill-opacity', 0.6).attr('stroke', C.surface).attr('stroke-width', 1)
  tip(ribbons, (d) => ({ title: `${d.matches} matches`, rows: [['Lead after auto', d.lead], ['Held the scale', d.scale.toLowerCase()], ['Result', d.result.toLowerCase()]] }))

  const n = f.g.append('g').selectAll('g').data(nodes).join('g').attr('transform', (d) => `translate(${x(d.i)},${d.y})`)
  n.append('rect').attr('width', box).attr('height', (d) => d.h).attr('rx', 3).attr('fill', C.faint).attr('stroke', C.axis)
  n.append('text').attr('class', 'strong').attr('x', box / 2).attr('y', (d) => d.h / 2 - 3).attr('text-anchor', 'middle').style('font-size', '13px').text((d) => d.value)
  n.append('text').attr('class', 'soft').attr('x', box / 2).attr('y', (d) => d.h / 2 + 13).attr('text-anchor', 'middle').text((d) => `${d.n}, ${fmt.pct(d.n / total)}`)
  tip(n, (d) => ({ title: `${d.title}: ${d.value.toLowerCase()}`, rows: [['Matches', d.n], ['Share', fmt.pct(d.n / total)]] }))
}

export function takeaway(rows) {
  const count = (test) => d3.sum(rows.filter(test), (d) => d.matches)
  const kept = count((d) => d.scale === 'Longer'), lost = count((d) => d.scale === 'Shorter')
  return `Auto winners held the scale longer in ${fmt.pct(kept / (kept + lost))} of matches, and won ${fmt.pct(count((d) => d.scale === 'Longer' && d.result === 'Won') / kept)} of those. When they lost the scale, they won only ${fmt.pct(count((d) => d.scale === 'Shorter' && d.result === 'Won') / lost)}.`
}
