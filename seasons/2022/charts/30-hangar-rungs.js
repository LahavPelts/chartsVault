import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { countBy } from '../../../lib/data.js'

export const meta = {
  id: '2022-30',
  title: 'Which rung do robots reach?',
  question: 'Out of 100 championship robots, how many hang on each of the four rungs, and what is each rung worth?',
  form: 'Hangar rung diagram',
  family: 'field',
  data: 'scouting_wildstang.csv',
  scope: 'Newton division 2022, 762 scouted robot-matches; for comparison the Midwest Regional 2022, 471',
  shape: '[{ rung, name, points, count, share, before }] one row per rung, highest first; before is the share at the regional',
  read: 'The hangar is a steel frame in front of the wall with four rungs to climb. This is a side view with the rungs at their true heights, from 1.24 m for low to 2.31 m for traversal. The small robots hang under the rung they reached, and each one stands for 1 of 100 (2 of 100 on a phone). A robot counts once in every match it played. Grey ones stayed on the floor. Robots climb from right to left, one rung at a time. Counted by scouts. At two regionals, where the official climbs are known, they were right for more than 9 of 10 robots.',
  adapt: 'Change EVENT and BEFORE. For another climb, put the points, distances and heights in RUNGS.',
}

const EVENT = '2022new', BEFORE = '2022ilch'
const RUNGS = [   // at = cm from the wall, height = cm above the floor (game manual, section 5.4.2)
  { rung: 'traversal', name: 'Traversal', points: 15, at: 99, height: 231 },
  { rung: 'high', name: 'High', points: 10, at: 160, height: 192 },
  { rung: 'mid', name: 'Mid', points: 6, at: 221, height: 153 },
  { rung: 'low', name: 'Low', points: 4, at: 328, height: 124 },
  { rung: 'failed', name: 'Tried, failed', points: 0, at: 412, height: null },
  { rung: 'none', name: 'Did not try', points: 0, at: 488, height: null },
]

export function prepare({ scouting_wildstang }) {
  const share = (event) => { const seen = scouting_wildstang.filter((r) => r.event === event && r.climb !== null), counts = countBy(seen, 'climb'); return (rung) => ({ count: counts[rung] ?? 0, share: (counts[rung] ?? 0) / seen.length }) }
  const now = share(EVENT), then = share(BEFORE)
  return RUNGS.map(({ rung, name, points }) => ({ rung, name, points, ...now(rung), before: then(rung).share }))
}

export function draw(el, rows) {
  const width = el.clientWidth || 720, small = width < 520, k = (width - 12) / 530, each = small ? 0.02 : 0.01
  const f = frame(el, { height: Math.round(262 * k + (small ? 96 : 84)), margin: { top: 4, bottom: small ? 68 : 80, left: 6, right: 6 } })
  const y = (cm) => f.h - cm * k, count = rows.map((d) => Math.round(d.share / each)), across = small ? 3 : 5, cell = small ? 12.5 : 16, line = small ? 17 : 23
  legend(f, [{ label: `${fmt.pct(each)} of robots`, color: C.s1 }, { label: 'stayed on the floor', color: C.muted }])
  hangar(f, k, y)

  const spots = rows.flatMap((d, r) => d3.range(count[r]).map((i) => {
    const { at, height } = RUNGS[r], row = Math.floor(i / across), n = height ? Math.min(across, count[r] - row * across) : across
    return { ...d, height, x: at * k + ((i % across) - (n - 1) / 2) * cell, y: height ? y(height) + 5 + row * line : f.h - row * (line - 4) }
  }))
  const s = cell / 16, marks = f.g.append('g').selectAll('path').data(spots).join('path').attr('transform', (d) => `translate(${d.x},${d.y})scale(${s})`)
    .attr('d', (d) => (d.height ? `M-1,-2h2v7h5v8h-12v-8h5z${wheels(13)}` : `M-6,-12h12v8h-12z${wheels(-4)}`)).attr('fill', (d) => (d.height ? C.s1 : C.muted))
  f.g.append('g').selectAll('circle').data(RUNGS.filter((r) => r.height)).join('circle').attr('cx', (r) => r.at * k).attr('cy', (r) => y(r.height)).attr('r', small ? 4 : 6).attr('fill', C.ink).attr('stroke', C.surface).attr('stroke-width', 1.5)
  if (!small) f.g.append('g').selectAll('text').data(RUNGS.filter((r) => r.height)).join('text').attr('class', 'soft halo').attr('x', (r) => r.at * k).attr('y', (r) => y(r.height) - 11).attr('text-anchor', 'middle').text((r) => `${fmt.two(r.height / 100)} m`)

  const label = f.g.append('g').attr('text-anchor', 'middle').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(${RUNGS[i].at * k},${f.h})`)
  const write = (cls, dy, size, text) => label.append('text').attr('class', cls).attr('y', dy).style('font-size', size).text(text)
  write('strong', small ? 21 : 26, small ? '14px' : '20px', (d) => fmt.pct(d.share))
  write('', small ? 37 : 44, small ? '10px' : '12px', (d) => (small ? { failed: 'Failed', none: 'No try' }[d.rung] ?? d.name : d.name))
  write('soft', small ? 51 : 59, small ? '10px' : '11px', (d) => (d.points ? `${d.points} ${small ? 'pt' : 'points'}` : ''))
  if (!small) write('soft', 74, '11px', (d) => `regional ${fmt.pct(d.before)}`)
  tip(marks, (d) => ({ title: d.name, rows: [['Robots', `${fmt.int(d.count)} of ${fmt.int(d3.sum(rows, (r) => r.count))}`], ['Share', fmt.pct1(d.share)], ['Share at the regional', fmt.pct1(d.before)], ['Points each', d.points]] }), { focus: false })
}
const wheels = (y) => [-3.5, 3.5].map((x) => `M${x - 2},${y + 1}a2,2 0 1 0 4,0a2,2 0 1 0 -4,0`).join('')
/** Side view of the frame: wall on the left, two legs and the beam that carries the upper rungs. */
function hangar(f, k, y) {
  const g = f.g.append('g').style('pointer-events', 'none').attr('fill', 'none').attr('stroke', C.axis)
  const zigzag = (x0, y0, x1, y1, n) => 'M' + d3.range(n + 1).map((i) => { const t = i / n, side = i % 2; return x1 - x0 > y1 - y0 ? `${(x0 + t * (x1 - x0)) * k},${y(side ? y0 : y1)}` : `${(side ? x0 : x1) * k},${y(y0 + t * (y1 - y0))}` }).join('L')
  g.append('rect').attr('x', 0).attr('y', y(197)).attr('width', 5).attr('height', 197 * k).attr('fill', C.muted).attr('stroke', 'none')
  for (const [x0, y0, x1, y1, n] of [[10, 0, 40, 158, 6], [287, 0, 317, 158, 6], [10, 158, 317, 188, 12]]) {
    g.append('rect').attr('x', x0 * k).attr('y', y(y1)).attr('width', (x1 - x0) * k).attr('height', (y1 - y0) * k).attr('fill', C.faint)
    g.append('path').attr('d', zigzag(x0, y0, x1, y1, n)).attr('stroke', C.muted).attr('opacity', 0.6)
  }
  g.append('path').attr('d', `M${78 * k},${y(188)}L${99 * k},${y(231)}L${120 * k},${y(188)}`).attr('fill', C.faint)
  g.append('path').attr('d', `M${317 * k},${y(124)}H${328 * k}`).attr('stroke-width', 3)
  g.append('line').attr('x2', f.w).attr('y1', f.h).attr('y2', f.h).attr('stroke-width', 1.5)
}

export function takeaway(rows) {
  const by = Object.fromEntries(rows.map((d) => [d.rung, d])), best = rows[0], hung = rows.filter((d) => d.points), tried = d3.sum(hung, (d) => d.share) + by.failed.share
  return `${Math.round(100 * best.share)} of 100 robots reached the ${best.name.toLowerCase()} rung for ${best.points} points, against ${Math.round(100 * best.before)} of 100 at the regional. Climbing is fairly safe: when a robot tried, it hung on some rung ${fmt.pct(1 - by.failed.share / tried)} of the time.`
}
