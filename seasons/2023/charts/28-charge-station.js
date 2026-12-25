import { d3, frame, bar, tip, C, fmt } from '../../../lib/vault.js'
import { countBy } from '../../../lib/data.js'

export const meta = {
  id: '2023-28',
  title: 'Where are the robots when the match ends?',
  question: 'Out of 100 robots, how many end on a level charge station, and what happens to the others?',
  form: 'Charge station diagram',
  family: 'field',
  data: 'scouting_wildstang.csv',
  scope: 'Archimedes division 2023, 774 scouted robot-matches in qualification',
  shape: '[{ outcome, label, points, count, share, robots }] one row per way to end, robots add up to 100',
  read: 'The charge station is a platform that tips like a seesaw. This is a side view. Every small robot stands for 1 of 100, and a stronger colour means more points. Level means the platform was balanced, tilted means the robot was on it but it was not balanced. Counted by scouts; they and the official result agree for 88% of robots.',
  adapt: 'Change EVENT. For another game, change OUTCOMES and draw its climbing structure in station().',
}

const EVENT = '2023arc'
const OUTCOMES = [
  { outcome: 'engaged', label: 'On it, level', points: 10, color: 'var(--q8)' },
  { outcome: 'docked', label: 'On it, tilted', points: 6, color: 'var(--q6)' },
  { outcome: 'parked', label: 'Parked', points: 2, color: 'var(--q4)' },
  { outcome: 'failed', label: 'Tried, failed', points: 0, color: C.muted },
  { outcome: 'not_attempted', label: 'Did not try', points: 0, color: C.muted },
]

export function prepare({ scouting_wildstang }) {
  const list = scouting_wildstang.filter((r) => r.event === EVENT && r.endgame !== null), counts = countBy(list, 'endgame')
  const rows = OUTCOMES.map((o) => { const count = counts[o.outcome] ?? 0, share = count / list.length; return { ...o, count, share, robots: Math.floor(100 * share) } })
  // whole robots that add up to exactly 100: the biggest leftovers are rounded up
  d3.sort(rows, (d) => d.robots - 100 * d.share).slice(0, 100 - d3.sum(rows, (d) => d.robots)).forEach((d) => { d.robots++ })
  return rows
}

const DECK = 26, TILT = 9   // height of the platform above the floor, degrees when it tips

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 560, w = (el.clientWidth || 720) - 16
  // one floor on a wide screen, two floors on a phone
  const floors = small ? [[0.62, 0.38], [0.34, 0.33, 0.33]] : [[0.38, 0.2, 0.14, 0.14, 0.14]]
  const across = small ? [9, 4, 4, 4, 4] : [11, 5, 4, 4, 4], heights = small ? [198, 100] : [216], under = 72
  const [RW, RH] = small ? [17, 14] : [20, 19]   // size of one robot
  const f = frame(el, { height: d3.sum(heights) + under * floors.length + 6, margin: { top: 4, bottom: 2, left: 8, right: 8 } })
  let at = 0, floor = 0
  const zones = floors.flatMap((shares, i) => {
    floor += heights[i] + (i ? under : 0)
    f.g.append('line').attr('x2', f.w).attr('y1', floor).attr('y2', floor).attr('stroke', C.axis).attr('stroke-width', 1.5)
    at = 0
    return shares.map((s) => { const zone = { x: (at + s / 2) * w, w: s * w, floor }; at += s; return zone })
  })
  const g = f.g.append('g').selectAll('g').data(rows.map((d, i) => ({ ...d, ...zones[i], across: across[i] }))).join('g')
    .attr('transform', (d) => `translate(${d.x},${d.floor})`)
  g.append('rect').attr('x', (d) => -d.w / 2 + 2).attr('y', -90).attr('width', (d) => d.w - 4).attr('height', 90 + under - 6).attr('fill', 'transparent')
  g.each(function (d) {
    const scene = d3.select(this), wide = d.across * (RW + 2) + 8, onDeck = d.points >= 6
    if (onDeck) station(scene, wide, d.outcome === 'docked')
    const turn = d.outcome === 'docked' ? `rotate(${TILT},0,${-DECK})` : null, base = onDeck ? -DECK - 3 : 0
    const robots = scene.append('g').attr('transform', turn).selectAll('g').data(d3.range(d.robots)).join('g')
      .attr('transform', (i) => {
        const line = Math.floor(i / d.across), n = Math.min(d.across, d.robots - line * d.across)
        return `translate(${((i % d.across) - (n - 1) / 2) * (RW + 2)},${base - line * (RH + 4)})`
      })
    robots.append('path').attr('d', bar(-RW / 2 + 2, -RH, RW - 4, RH - 6, 'up', 3)).attr('fill', d.color)
    robots.append('rect').attr('x', -RW / 2).attr('y', -7).attr('width', RW).attr('height', 5).attr('rx', 1.5).attr('fill', d.color)
    robots.append('circle').attr('cx', -4.5).attr('cy', -1.8).attr('r', 1.8).attr('fill', C.ink2)
    robots.append('circle').attr('cx', 4.5).attr('cy', -1.8).attr('r', 1.8).attr('fill', C.ink2)
  })
  const write = (cls, y, size, text) => g.append('text').attr('class', cls).attr('y', y).attr('text-anchor', 'middle').style('font-size', size).text(text)
  write('strong', 25, '20px', (d) => fmt.int(d.robots))
  write('strong', 42, '11px', (d) => d.label)
  write('soft', 57, '11px', (d) => (d.points ? `${d.points} points` : 'no points'))
  tip(g, (d) => ({ title: d.label, rows: [['Robot-matches', fmt.int(d.count)], ['Share', fmt.pct1(d.share)], ['Points each', d.points]] }))
}
/** The platform from the side: a stand in the middle, a deck that can tip, and a ramp at both ends. */
function station(g, wide, tilted) {
  g.append('path').attr('d', `M-14,0L-5,${-DECK}H5L14,0Z`).attr('fill', C.muted)
  const deck = g.append('g').attr('transform', tilted ? `rotate(${TILT},0,${-DECK})` : null)
  deck.append('rect').attr('x', -wide / 2).attr('y', -DECK - 3).attr('width', wide).attr('height', 5).attr('rx', 2).attr('fill', C.ink2)
  if (!tilted) for (const side of [-1, 1]) g.append('line').attr('x1', (side * wide) / 2).attr('y1', -DECK).attr('x2', side * (wide / 2 + 10)).attr('y2', -2)
    .attr('stroke', C.ink2).attr('stroke-width', 3).attr('stroke-linecap', 'round')
}

export function takeaway(rows) {
  const n = Object.fromEntries(rows.map((d) => [d.outcome, d])), tried = n.engaged.count + n.docked.count + n.failed.count
  return `${n.engaged.robots} of 100 robots end on a level platform. When a robot tries, it works ${fmt.pct(n.engaged.count / tried)} of the time. Another ${n.not_attempted.robots + n.parked.robots} never tried to drive onto it, and ${n.parked.robots} of those took the ${n.parked.points} points for parking.`
}
