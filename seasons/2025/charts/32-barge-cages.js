import { d3, frame, legend, tip, C, fmt, cased } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'

export const meta = {
  id: '2025-32',
  title: 'How do you reach 14 barge points?',
  question: 'Which endings of a match earn the barge bonus, and how often does each one happen?',
  form: 'Barge diagram',
  family: 'field',
  data: 'official_breakdowns_wildstang.csv',
  scope: 'Northern Lights regional 2025 (week 1), 162 alliances in qualification matches, official data',
  shape: '[{ states: [three endings], points, alliances, share, reached }] one row per combination, most common first',
  read: 'At the end robots go to the barge, a frame with cages hanging on chains. Hanging from a low (deep) cage is worth 12 points, from a high (shallow) cage 6, and parking under the barge 2. An alliance with 14 points gets an extra ranking point. Each picture is one of the six most common endings, always with the most valuable robot on the left. The other endings happened only a few times each. The data does not say how high the cage of a parked robot hung.',
  adapt: 'Change the points in POINTS and the line in TARGET. At the 2025 Championship the line was 16. For another climbing game, redraw robot() and cage().',
}

const POINTS = { deep: 12, shallow: 6, parked: 2, none: 0 }, NAMES = { deep: 'Deep', shallow: 'Shallow', parked: 'Parked', none: 'Away' }
const TARGET = 14, SHOW = 6
const FLOOR = { deep: 0.25, shallow: 0.95, parked: 0 }, CAGE = { deep: 0.08, shallow: 0.77, parked: 0.77, none: 0.77 }   // metres above the carpet

export function prepare({ official_breakdowns_wildstang }) {
  const quals = official_breakdowns_wildstang.filter((r) => /^qm/.test(r.match)), order = Object.keys(POINTS)
  const states = (r) => [r.endgame1, r.endgame2, r.endgame3].sort((a, b) => order.indexOf(a) - order.indexOf(b))
  return [...groupBy(quals, (r) => states(r).join()).values()].map((g) => {
    const points = d3.sum(states(g[0]), (s) => POINTS[s])
    return { states: states(g[0]), points, alliances: g.length, share: g.length / quals.length, reached: points >= TARGET }
  }).sort((a, b) => b.alliances - a.alliances)
}

export function draw(el, rows) {
  const W = el.clientWidth || 720, columns = W >= 560 ? 3 : 2, shown = rows.slice(0, SHOW), gap = columns === 3 ? 28 : 16, high = 196
  const f = frame(el, { height: Math.ceil(shown.length / columns) * (high + 22) - 14, margin: { top: 4, right: 1, bottom: 0, left: 1 } })
  const w = (f.w - gap * (columns - 1)) / columns, lane = w / 3, m = 48, ground = high - 24, up = (metres) => ground - metres * m, size = Math.min(38, lane - 14)
  const color = (d) => (d.reached ? C.s1 : C.muted)

  legend(f, [{ label: `Reaches the ${TARGET}-point line`, color: C.s1 }, { label: 'Stays below it', color: C.muted }])
  const scene = f.g.append('g').selectAll('g').data(shown).join('g').attr('transform', (d, i) => `translate(${(i % columns) * (w + gap)},${Math.floor(i / columns) * (high + 22)})`)
  scene.append('text').attr('class', 'strong').attr('y', 14).style('font-size', '16px').text((d) => `${d.points} points`)
  scene.append('text').attr('class', 'strong').attr('x', w).attr('y', 14).attr('text-anchor', 'end').style('font-size', '13px').text((d) => fmt.pct(d.share))
  scene.append('text').attr('class', 'soft').attr('x', w).attr('y', 28).attr('text-anchor', 'end').text((d) => `${d.alliances} times`)
  scene.append('text').attr('class', 'soft').attr('y', 28).text((d) => (d.reached ? '✓ bonus' : 'no bonus'))
  scene.append('rect').attr('y', up(2.55)).attr('width', w).attr('height', 9).attr('rx', 2).attr('fill', C.faint).attr('stroke', C.axis)
  scene.append('line').attr('x2', w).attr('y1', ground).attr('y2', ground).attr('stroke', C.axis).attr('stroke-width', 2)

  const spot = scene.selectAll('g').data((d) => d.states.map((state) => ({ state, d }))).join('g').attr('transform', (s, i) => `translate(${(i + 0.5) * lane},0)`)
  const cage = (s) => { const low = up(CAGE[s.state]), top = up(CAGE[s.state] + 0.61); return `M0,${up(2.55) + 9}V${top}M-5,${top}H5V${low}H-5ZM-5,${(top + low) / 2}H5` }
  spot.filter((s) => s.state !== 'none').append('rect').attr('x', -size / 2).attr('y', (s) => up(FLOOR[s.state] + 0.5)).attr('width', size)
    .attr('height', 0.5 * m - 1).attr('rx', 4).attr('fill', (s) => color(s.d))
  cased(spot.append('path').attr('d', cage).attr('fill', 'none').attr('stroke', (s) => (/deep|shallow/.test(s.state) ? C.ink : C.axis)).attr('stroke-width', 1.5))
  spot.append('text').attr('class', (s) => (s.state === 'none' ? 'soft' : '')).attr('y', ground + 16).attr('text-anchor', 'middle')
    .text((s) => `${NAMES[s.state]}${s.state === 'none' ? '' : ` ${POINTS[s.state]}`}`)
  const hit = scene.append('rect').attr('width', w).attr('height', high).attr('fill', 'transparent')
  tip(hit, (d) => ({ title: d.states.map((s) => NAMES[s]).join(' + '),
    rows: [['Barge points', d.points], ['Alliances', `${d.alliances} (${fmt.pct1(d.share)})`], [`${TARGET} points reached`, d.reached ? 'yes' : 'no']] }))
}

export function takeaway(rows) {
  const all = d3.sum(rows, (d) => d.alliances), good = rows.filter((d) => d.reached), reached = d3.sum(good, (d) => d.alliances)
  const parked = rows.find((d) => d.states.every((s) => s === 'parked')), deep = good.every((d) => d.states.includes('deep'))
  return `${fmt.pct(reached / all)} of alliances reached ${TARGET} points${deep ? ', and every one of them had a robot on a deep cage' : ''}. ${parked ? `Parking all three robots gives only ${parked.points}, yet ${parked.alliances} alliances ended that way.` : ''}`.trim()
}
