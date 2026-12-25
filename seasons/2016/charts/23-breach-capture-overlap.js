import { d3, frame, tip, legend, textWidth, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2016-23',
  title: 'Breach, capture, win: how often together?',
  question: 'How much do winning, breaching the defenses and capturing the tower overlap?',
  form: 'Venn diagram',
  family: 'relationship',
  data: 'matches.csv',
  scope: 'Hopper Division 2016, 125 qualification matches (250 alliance results)',
  shape: '[{ breach, capture, win, alliances }] one row per combination, 1 means yes',
  read: 'Each circle holds the alliances that did one thing, and its area shows how many. Where circles overlap, an alliance did both. A breach means four of five defenses damaged. A capture means the tower weakened and all three robots there at the end. Overlaps are drawn to scale as well.',
  adapt: 'Any three yes/no columns work: name them in SETS. Two circles can always be drawn exactly; with three, check that the picture still matches the counts.',
}

const EVENT = '2016hop'
const SETS = { breach: ['Breach', C.s1], win: ['Win', C.s4], capture: ['Capture', C.s3] }   // the biggest two first
const KEYS = Object.keys(SETS)
const TEXT = { '100': 'breach only', '010': 'win only', '001': 'capture only', '110': 'breach and win', '101': 'breach and capture', '011': 'win and capture', '111': 'all three' }

export function prepare({ matches }) {
  const played = matches.filter((m) => m.event === EVENT && m.level === 'qm').map((m) => ({ breach: m.rp1, capture: m.rp2, win: +(m.result === 'W') }))
  return d3.cross(d3.cross([1, 0], [1, 0]), [1, 0]).map(([[breach, win], capture]) => (
    { breach, capture, win, alliances: played.filter((m) => m.breach === breach && m.capture === capture && m.win === win).length }))
}

// area shared by two circles whose centres are d apart
function lens(a, b, d) {
  if (d >= a + b) return 0
  if (d <= Math.abs(a - b)) return Math.PI * Math.min(a, b) ** 2
  const p = Math.acos((d * d + a * a - b * b) / (2 * d * a)), q = Math.acos((d * d + b * b - a * a) / (2 * d * b))
  return a * a * (p - Math.sin(2 * p) / 2) + b * b * (q - Math.sin(2 * q) / 2)
}
// three circles with the right areas, placed so that every pair overlaps by the right amount
function circles(rows) {
  const count = (...keys) => d3.sum(rows.filter((d) => keys.every((k) => d[k])), (d) => d.alliances)
  const r = Object.fromEntries(KEYS.map((k) => [k, Math.sqrt(count(k) / Math.PI)]))
  const apart = (a, b) => {
    let near = Math.abs(r[a] - r[b]), far = r[a] + r[b]
    for (let i = 0; i < 40; i++) { const d = (near + far) / 2; if (lens(r[a], r[b], d) > count(a, b)) near = d; else far = d }
    return near
  }
  const [a, b, c] = KEYS, ab = apart(a, b), ac = apart(a, c), bc = apart(b, c), x = (ab * ab + ac * ac - bc * bc) / (2 * ab || 1)
  return [{ key: a, x: 0, y: 0 }, { key: b, x: ab, y: 0 }, { key: c, x, y: -Math.sqrt(Math.max(0, ac * ac - x * x)) }].map((q) => ({ ...q, r: r[q.key], n: count(q.key) }))
}

export function draw(el, rows) {
  const total = d3.sum(rows, (d) => d.alliances), at = circles(rows), color = (k) => SETS[k][1]
  const [x0, x1, y0, y1] = [d3.min(at, (c) => c.x - c.r), d3.max(at, (c) => c.x + c.r), d3.min(at, (c) => c.y - c.r), d3.max(at, (c) => c.y + c.r)]
  const W = el.clientWidth || 720, side = 72, wide = Math.min(W - side - 8, 460), k = wide / (x1 - x0), left = Math.min((W - wide) / 2, W - side - wide)   // room on the right for a tiny region
  const f = frame(el, { height: Math.round(k * (y1 - y0) + 34), margin: { top: 6, bottom: 28, left, right: 0 } })
  const X = (v) => (v - x0) * k, Y = (v) => (v - y0) * k

  legend(f, at.map((c) => ({ label: `${SETS[c.key][0]} (${c.n})`, color: color(c.key), shape: 'dot' })))
  const shapes = f.g.append('g').selectAll('circle').data(at).join('circle').attr('cx', (c) => X(c.x)).attr('cy', (c) => Y(c.y)).attr('r', (c) => c.r * k)
    .attr('fill', (c) => color(c.key)).attr('fill-opacity', 0.22).attr('stroke', (c) => color(c.key)).attr('stroke-width', 2.5)
  tip(shapes, (c) => ({ title: SETS[c.key][0], rows: [['Alliances', `${c.n} of ${total}`, color(c.key)], ['Share', fmt.pct(c.n / total)]] }))

  // each count goes to the roomiest spot of its region, first of all to a spot where its words fit as well
  const region = (px, py) => at.map((c) => +(Math.hypot(px - X(c.x), py - Y(c.y)) < c.r * k)).join('')
  const fits = (id, px, py) => [-1, 1].every((side) => [-12, 18].every((dy) => region(px + side * (textWidth(TEXT[id]) / 2 + 4), py + dy) === id))
  const spots = new Map()
  for (const x of d3.range(0, wide, 4)) for (const y of d3.range(0, f.h, 4)) {
    const id = region(x, y), free = d3.min(at, (c) => Math.abs(c.r * k - Math.hypot(x - X(c.x), y - Y(c.y)))), named = id in TEXT && fits(id, x, y), old = spots.get(id)
    if (!old || named > old.named || (named === old.named && free > old.free)) spots.set(id, { x, y, free, named })
  }
  const labels = rows.map((d) => ({ ...d, id: KEYS.map((q) => d[q]).join('') })).filter((d) => d.alliances && d.id in TEXT && spots.has(d.id)).map((d) => ({ ...d, ...spots.get(d.id) }))
  const g = f.g.append('g').style('pointer-events', 'none').attr('text-anchor', 'middle').selectAll('g').data(labels.filter((d) => d.free > 9)).join('g').attr('transform', (d) => `translate(${d.x},${d.y})`)
  g.append('text').attr('class', 'strong').attr('y', (d) => (d.named ? 0 : 5)).style('font-size', (d) => (d.free > 26 ? '22px' : '14px')).text((d) => d.alliances)
  g.filter((d) => d.named).append('text').attr('y', 16).text((d) => TEXT[d.id])
  const tiny = f.g.append('g').style('pointer-events', 'none').selectAll('g').data(labels.filter((d) => d.free <= 9)).join('g').attr('transform', (d) => `translate(${d.x},${d.y})`)
  tiny.append('path').attr('d', (d) => `M0,0H${wide + 6 - d.x}`).attr('stroke', C.ink2)
  tiny.append('text').attr('class', 'strong').attr('x', (d) => wide + 10 - d.x).attr('y', 5).style('font-size', '13px').text((d) => d.alliances)
  tiny.append('text').attr('x', (d) => wide + 10 - d.x).attr('y', 19).text((d) => TEXT[d.id])
  f.g.append('text').attr('class', 'soft').attr('x', wide / 2).attr('y', f.h + 20).attr('text-anchor', 'middle')
    .text(`Outside the circles: ${rows.find((d) => !d.breach && !d.capture && !d.win).alliances} alliances did none of the three`)
}

export function takeaway(rows) {
  const n = (test) => d3.sum(rows.filter(test), (d) => d.alliances)
  const breach = n((d) => d.breach), capture = n((d) => d.capture), both = n((d) => d.capture && d.win), plain = n((d) => d.breach && !d.capture), plainWon = n((d) => d.breach && !d.capture && d.win)
  return `${breach} of ${n(() => true)} alliances breached, so a breach alone was not special: only ${plainWon} of ${plain} won (${fmt.pct(plainWon / plain)}). With a capture it was ${both} of ${capture} (${fmt.pct(both / capture)}).`
}
