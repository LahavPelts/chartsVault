import { d3, frame, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'

export const meta = {
  id: '2016-31',
  title: 'Can an average alliance take the tower?',
  question: 'How many of the ten tower hits come from high goals and low goals, and how many robots reach the batter?',
  form: 'Tower diagram',
  family: 'field',
  data: 'scouting_citrus1678.csv',
  scope: 'Hopper division 2016, 125 qualification matches (247 of 250 alliances were scouted completely)',
  shape: '[{ part, group, value, missed }] averages per alliance and match; group is wall (hits) or robots',
  read: 'The tower is ten rows of stone, one for each hit it can take at the Championship. Rows are coloured from the top for high goals and from the bottom for low goals; plain stone is still standing. The three robots stand on the batter, the ramp around the tower. All numbers are averages per alliance and match, counted by scouts. They miss a few low goals: the official average is 8.9 hits.',
  adapt: 'Works for any goal with a target count. Set EVENT and STRENGTH (8 hits before the Championship, 10 there).',
}

const EVENT = '2016hop', STRENGTH = 10, ROBOTS = 3

export function prepare({ scouting_citrus1678 }) {
  const alliances = [...groupBy(scouting_citrus1678.filter((r) => r.event === EVENT), (r) => `${r.match} ${r.alliance}`).values()]
    .filter((g) => g.length === ROBOTS && g.every((r) => r.tele_high_made !== null))   // a robot nobody scouted would count as zero
  const mean = (...columns) => d3.mean(alliances, (g) => d3.sum(g, (r) => d3.sum(columns, (c) => r[c])))
  const high = mean('auto_high_made', 'tele_high_made'), low = mean('auto_low_made', 'tele_low_made'), scale = mean('scale'), challenge = mean('challenge')
  return [
    { part: 'High goals', group: 'wall', value: high, missed: mean('auto_high_missed', 'tele_high_missed') },
    { part: 'Still standing', group: 'wall', value: Math.max(0, STRENGTH - high - low), missed: null },
    { part: 'Low goals', group: 'wall', value: low, missed: mean('auto_low_missed', 'tele_low_missed') },
    { part: 'Scaled the tower', group: 'robots', value: scale, missed: null },
    { part: 'On the batter', group: 'robots', value: challenge, missed: null },
    { part: 'Somewhere else', group: 'robots', value: ROBOTS - scale - challenge, missed: null },
  ]
}

export function draw(el, rows) {
  const small = el.clientWidth < 520, f = frame(el, { height: small ? 482 : 448, margin: { top: 28, right: 8, bottom: 8, left: 8 } })
  const wall = rows.filter((d) => d.group === 'wall'), robots = rows.filter((d) => d.group === 'robots')
  const W = small ? 120 : 210, left = small ? 14 : f.w * 0.23, row = 31, floor = 10 + STRENGTH * row, y = d3.scaleLinear([0, STRENGTH], [10, floor])
  const color = { 'High goals': C.s2, 'Low goals': C.s1, 'Still standing': C.faint, 'Scaled the tower': C.s3, 'On the batter': C.s4, 'Somewhere else': C.faint }

  // the wall: value decides the height, the stone pattern on top is one row per hit
  let at = 0
  const parts = wall.map((d) => { const p = { ...d, from: at, to: at + d.value }; at = p.to; return p })
  const blocks = f.g.append('g').selectAll('rect').data(parts).join('rect').attr('x', left).attr('width', W).attr('y', (d) => y(d.from)).attr('height', (d) => y(d.to) - y(d.from)).attr('fill', (d) => color[d.part])
  const deco = f.g.append('g').style('pointer-events', 'none')
  const stones = d3.range(STRENGTH).map((i) => `M${left},${y(i)}h${W}` + d3.range(i % 2 ? 0.125 : 0.25, 1, 0.25).map((t) => `M${left + t * W},${y(i)}v${row}`).join('')).join('')
  deco.append('path').attr('d', stones).attr('stroke', C.surface).attr('stroke-width', 2)
  const battlement = d3.range(5).map((i) => `V${i % 2 ? 0 : -16}h${W / 5}`).join('')
  deco.append('path').attr('d', `M${left},10${battlement}V10z`).attr('fill', C.muted)
  deco.append('path').attr('d', `M${left},${floor}V${y(0)}M${left + W},${y(0)}V${floor}`).attr('stroke', C.ink2).attr('stroke-width', 1.5)
  // three high openings and two low ones, as on the real tower
  deco.selectAll('.high').data([0.2, 0.5, 0.8]).join('circle').attr('cx', (t) => left + t * W).attr('cy', y(1.5)).attr('r', small ? 10 : 15).attr('fill', C.surface).attr('stroke', C.ink2).attr('stroke-width', 1.5)
  deco.selectAll('.low').data([0.25, 0.75]).join('path').attr('d', (t) => { const r = small ? 11 : 16; return `M${left + t * W - r},${floor}v${-row}a${r},${r} 0 0 1 ${2 * r},0v${row}z` }).attr('fill', C.surface).attr('stroke', C.ink2).attr('stroke-width', 1.5)

  const tx = left + W + (small ? 26 : 34), name = { 'High goals': 'from high goals', 'Low goals': 'from low goals', 'Still standing': 'hits short of the target' }
  const label = f.g.append('g').selectAll('g').data(parts.filter((d) => d.value > 0.6)).join('g').attr('transform', (d) => `translate(${tx},${(y(d.from) + y(d.to)) / 2})`)
  label.append('path').attr('d', (d) => { const h = (y(d.to) - y(d.from)) / 2 - 3; return `M-18,${-h}h7v${2 * h}h-7M-11,0h5` }).attr('fill', 'none').attr('stroke', C.axis).attr('stroke-width', 1.5)
  label.append('text').attr('class', 'strong').attr('y', 5).style('font-size', small ? '20px' : '26px').text((d) => fmt.one(d.value))
  label.append('text').attr('x', small ? 0 : 46).attr('y', small ? 21 : 0).style('font-size', '12px').text((d) => name[d.part])
  label.append('text').attr('class', 'soft').attr('x', small ? 0 : 46).attr('y', small ? 36 : 16).text((d) => (d.missed === null ? '' : `and ${fmt.one(d.missed)} shots missed`))

  // three robots whose coloured part adds up to the average
  const ground = floor + 74, size = small ? 60 : 92, gap = 12, bx = left + (small ? 0 : W / 2 - (3 * size + 2 * gap) / 2)
  f.g.append('path').attr('d', `M${left},${floor}h${W}l${small ? 20 : 50},22h${-W - (small ? 34 : 100)}z`).attr('fill', C.muted)
  let done = 0
  const pieces = robots.flatMap((d) => {
    const out = []
    for (let from = done, to = done + d.value; from < to - 1e-9;) { const i = Math.floor(from + 1e-9), end = Math.min(to, i + 1); out.push({ ...d, i, x: bx + i * (size + gap) + (from - i) * size, w: (end - from) * size }); from = end }
    done += d.value
    return out
  })
  const cells = f.g.append('g').selectAll('rect').data(pieces).join('rect').attr('x', (d) => d.x).attr('y', ground - 36).attr('width', (d) => d.w).attr('height', 24).attr('fill', (d) => color[d.part])
  f.g.append('g').style('pointer-events', 'none').selectAll('g').data(d3.range(ROBOTS)).join('g').attr('transform', (i) => `translate(${bx + i * (size + gap)},${ground})`).call((g) => {
    g.append('rect').attr('y', -36).attr('width', size).attr('height', 24).attr('rx', 3).attr('fill', 'none').attr('stroke', C.ink2).attr('stroke-width', 1.5)
    g.selectAll('circle').data([0.2, 0.5, 0.8]).join('circle').attr('cx', (t) => t * size).attr('cy', -8).attr('r', 6).attr('fill', C.surface).attr('stroke', C.ink2).attr('stroke-width', 1.5)
  })
  const key = f.g.append('g').selectAll('g').data(robots).join('g').attr('transform', (d, i) => (small ? `translate(${bx + (i % 2) * 160},${ground + 24 + Math.floor(i / 2) * 18})` : `translate(${bx + 3 * size + 2 * gap + 28},${ground - 38 + i * 18})`))
  key.append('rect').attr('width', 11).attr('height', 11).attr('y', -1).attr('rx', 2).attr('fill', (d) => color[d.part]).attr('stroke', C.ink2).attr('stroke-width', 0.8)
  key.append('text').attr('x', 18).attr('y', 9).text((d) => `${fmt.two(d.value)} ${d.part.toLowerCase()}`)

  const about = (d) => ({ title: d.part, rows: [[d.group === 'wall' ? 'Hits per match' : 'Robots per match', fmt.two(d.value)], ...(d.missed === null ? [] : [['Shots missed', fmt.two(d.missed)]])] })
  tip(blocks, about); tip(cells, about)
}

export function takeaway(rows) {
  const v = Object.fromEntries(rows.map((d) => [d.part, d.value])), hits = v['High goals'] + v['Low goals'], robots = v['Scaled the tower'] + v['On the batter']
  const verdict = hits >= STRENGTH ? 'enough for the tower' : `${fmt.one(STRENGTH - hits)} short of the ${STRENGTH} a capture needs`
  return `An average alliance made ${fmt.one(hits)} hits, ${verdict}. High goals gave ${fmt.pct(v['High goals'] / hits)} of them. It also needs all ${ROBOTS} robots at the tower, and on average ${fmt.one(robots)} got there.`
}
