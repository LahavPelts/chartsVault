import { d3, frame, xAxis, yAxis, legend, labelPoints, nearest, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2019-17',
  title: 'Which robots have no better alternative?',
  question: 'If we want panels and cargo, which robots can nobody beat on both at once?',
  form: 'Pareto frontier',
  family: 'relationship',
  data: 'scouting_4611_ohcl.csv',
  scope: 'Buckeye Regional 2019, averages of all 60 robots over 90 qualification matches',
  shape: '[{ team, matches, panels, cargo, unbeaten }] one row per robot, most cargo first',
  read: 'Further right means more hatch panels, higher means more cargo. The orange robots at the corners of the stepped line are unbeaten: no other robot is at least as good in both. Every grey robot has a better alternative for scoring pieces, though it may still climb or defend better. The choice along the line depends on what your alliance needs. Counted by scouts.',
  adapt: 'Works for any two numbers where more is better. Change panels and cargo in prepare(); for a number where less is better, put a minus in front.',
}

const placed = (r, piece) => d3.sum(Object.keys(r).filter((k) => /^(ss|tele)_/.test(k) && k.includes(piece)), (k) => r[k])

export function prepare({ scouting_4611_ohcl }) {
  const robots = [...groupBy(scouting_4611_ohcl.filter((r) => r.showed_up), 'team')].map(([team, g]) => ({ team, matches: g.length, panels: mean(g.map((r) => placed(r, 'hatch'))), cargo: mean(g.map((r) => placed(r, 'cargo'))) }))
  const beats = (a, b) => a.panels >= b.panels && a.cargo >= b.cargo && (a.panels > b.panels || a.cargo > b.cargo)
  return sortBy(robots.map((d) => ({ ...d, unbeaten: !robots.some((q) => beats(q, d)) })), 'cargo', 'desc')
}

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 26, right: 26 } }), r = f.w < 500 ? 4 : 5.5
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.panels) * 1.06], [0, f.w]), y = d3.scaleLinear([0, d3.max(rows, (d) => d.cargo) * 1.06], [f.h, 0])
  const px = (d) => x(d.panels), py = (d) => y(d.cargo), front = rows.filter((d) => d.unbeaten)   // cargo falls, so panels rise along the line
  legend(f, [{ label: 'Unbeaten on panels and cargo together', color: C.s2, shape: 'dot' }, { label: 'Another robot is as good or better in both', color: C.muted, shape: 'dot' }])

  const steps = `M0,${py(front[0])}` + front.map((d, i) => `H${px(d)}V${i < front.length - 1 ? py(front[i + 1]) : f.h}`).join('')
  f.g.append('path').attr('d', `${steps}H0Z`).attr('fill', C.faint)
  xAxis(f, x, { label: 'Hatch panels placed per match' })
  yAxis(f, y, { label: 'Cargo placed per match', grid: false })
  f.g.append('path').attr('d', steps).attr('fill', 'none').attr('stroke', C.s2).attr('stroke-width', 2)
  f.g.append('g').selectAll('circle').data(sortBy(rows, 'unbeaten')).join('circle').attr('cx', px).attr('cy', py).attr('r', (d) => (d.unbeaten ? r + 1.5 : r))
    .attr('fill', (d) => (d.unbeaten ? C.s2 : C.muted)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  labelPoints(f, sortBy(front, 'panels', 'desc'), { x: px, y: py, r: r + 2, size: 13, text: (d) => d.team, cls: 'strong', avoid: rows })
  nearest(f, rows, { x: px, y: py, r: r + 1.5 }, (d) => ({ title: `Team ${d.team}`, rows: [['Hatch panels', fmt.one(d.panels)], ['Cargo', fmt.one(d.cargo)], ['Matches scouted', d.matches]] }))
}

export function takeaway(rows) {
  const front = rows.filter((d) => d.unbeaten), even = d3.greatest(front, (d) => Math.min(d.panels, d.cargo)), hatch = front.at(-1), cargo = front[0]
  const start = front.length === 1 ? `Only ${cargo.team} is` : `Only ${front.length} of ${rows.length} robots are`
  return `${start} unbeaten. ${cargo.team} is the cargo choice (${fmt.one(cargo.cargo)} a match) and ${hatch.team} the panel choice (${fmt.one(hatch.panels)}). ${even.team} is the most even: ${fmt.one(even.panels)} panels and ${fmt.one(even.cargo)} cargo.`
}
