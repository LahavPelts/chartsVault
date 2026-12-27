// The one import every chart uses: D3 plus the small helpers that keep 400 charts consistent.
// Nothing here knows about a season or a game, so it all carries over to next year.
import * as d3 from '../vendor/d3.js'
export { d3 }

// ───────────────────────── colour ─────────────────────────
// Names from vault.css. Bright red and bright blue are reserved for alliances.
export const C = {
  red: 'var(--red)', blue: 'var(--blue)', redSoft: 'var(--red-soft)', blueSoft: 'var(--blue-soft)',
  s1: 'var(--s1)', s2: 'var(--s2)', s3: 'var(--s3)', s4: 'var(--s4)', s5: 'var(--s5)', s6: 'var(--s6)',
  ink: 'var(--ink)', ink2: 'var(--ink-2)', grid: 'var(--grid)', axis: 'var(--axis)', muted: 'var(--muted)', faint: 'var(--faint)',
  surface: 'var(--surface)', good: 'var(--good)', warn: 'var(--warn)', bad: 'var(--bad)',
}
export const alliance = (a) => (a === 'red' ? C.red : C.blue)

/** Fixed colour per name, in the order given: cat(['Cone', 'Cube'])('Cube') */
export function cat(names) {
  const at = new Map(names.map((n, i) => [n, i]))
  return (name) => (at.has(name) && at.get(name) < 6 ? `var(--s${at.get(name) + 1})` : C.muted)
}
/** Low-to-high colour in 9 steps: const c = seq([0, 20]); c(7). ramp 'q' is navy, 'o' is pink. */
export function seq(domain, ramp = 'q') {
  return d3.scaleQuantize(domain, d3.range(1, 10).map((i) => `var(--${ramp}${i})`))
}
/** Below / at / above a midpoint: diverge([-10, 0, 10]). Pink is below, grey is the middle, navy is above. */
export function diverge([lo, mid, hi]) {
  const scale = (v) => {
    const t = v < mid ? -Math.min(1, (mid - v) / (mid - lo || 1)) : Math.min(1, (v - mid) / (hi - mid || 1))
    return `var(--d${5 + Math.sign(t) * Math.min(4, Math.round(Math.abs(t) * 4.49))})`
  }
  scale.domain = () => [lo, mid, hi]
  scale.range = () => d3.range(1, 10).map((i) => `var(--d${i})`)
  return scale
}
/** Readable text colour for a label placed on top of a filled mark. */
export function inkOn(fill) {
  const m = /--([a-z]+)(\d)?/.exec(fill)
  if (!m) return C.ink
  const [, kind, n] = m
  if (kind === 'q' || kind === 'o') return +n >= 6 ? 'var(--on-hi)' : 'var(--on-lo)'
  if (kind === 'd') return n <= 2 || n >= 8 ? 'var(--on-hi)' : 'var(--on-lo)'
  if (kind === 's') return n === '1' ? 'var(--on-hi)' : n === '3' || n === '6' ? 'var(--on-dark)' : 'var(--on-light)'
  if (kind === 'red' || kind === 'blue' || kind === 'bad') return 'var(--on-dark)'
  return C.ink
}

// ───────────────────────── numbers ─────────────────────────
export const fmt = {
  int: d3.format(',.0f'),
  one: d3.format(',.1f'),
  two: d3.format(',.2f'),
  auto: (v) => (Math.abs(v) >= 100 || Number.isInteger(v) ? d3.format(',.0f')(v) : d3.format(',.1f')(v)),
  pct: d3.format('.0%'),
  pct1: d3.format('.1%'),
  signed: (v, digits = 1) => (v > 0 ? '+' : v < 0 ? '−' : '') + d3.format(`,.${digits}f`)(Math.abs(v)),
  k: d3.format('.2~s'),
  nth: (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 >> 3) ^ 1 && n % 10] || 'th'),
}

// ───────────────────────── the drawing area ─────────────────────────
/** Clears `el` and returns { svg, g, w, h, ... }. Draw inside `g`, where (0,0) is the plot's top left. */
export function frame(el, { height = 400, width, margin } = {}) {
  const m = { top: 14, right: 18, bottom: 42, left: 50, ...margin }
  const W = Math.round(width ?? (el.clientWidth || 720))
  const root = d3.select(el).classed('vc', true)
  root.selectAll('*').remove()
  const head = root.append('div').attr('class', 'vc-head')
  const svg = root.append('svg').attr('width', W).attr('height', height).attr('viewBox', `0 0 ${W} ${height}`)
  const defs = svg.append('defs')
  const g = svg.append('g').attr('transform', `translate(${m.left},${m.top})`)
  return { el, root, head, svg, defs, g, margin: m, width: W, height, w: Math.max(10, W - m.left - m.right), h: Math.max(10, height - m.top - m.bottom) }
}
/** For charts made of HTML (tables, tiles) instead of SVG: clears `el` and returns a d3 selection. */
export function panel(el) {
  const root = d3.select(el).classed('vc', true)
  root.selectAll('*').remove()
  return root
}

let ruler
/** Width of a piece of text in pixels, before drawing it. */
export function textWidth(text, size = 11, weight = 400) {
  ruler ??= document.createElement('canvas').getContext('2d')
  ruler.font = `${weight} ${size}px system-ui, -apple-system, 'Segoe UI', sans-serif`
  return ruler.measureText(String(text)).width
}
/** Left margin that fits the longest label. */
export const roomFor = (labels, { size = 11, pad = 12, max = 220 } = {}) => Math.min(max, Math.ceil(d3.max(labels, (l) => textWidth(l, size)) ?? 0) + pad)

// ───────────────────────── axes ─────────────────────────
const isBand = (scale) => typeof scale.bandwidth === 'function'
export function xAxis(f, scale, { label, ticks = Math.max(3, Math.round(f.w / 90)), values, format, grid = false, at = f.h, g = f.g } = {}) {
  const axis = d3.axisBottom(scale).tickSizeOuter(0).tickSizeInner(grid ? -f.h : 0).tickPadding(8)
  if (!isBand(scale)) axis.ticks(ticks)
  if (values) axis.tickValues(values)
  if (format) axis.tickFormat(format)
  const a = g.append('g').attr('class', 'axis').classed('names', isBand(scale)).attr('transform', `translate(0,${at})`).call(axis)
  if (label) a.append('text').attr('class', 'axis-label').attr('x', f.w).attr('y', 34).attr('text-anchor', 'end').text(label)
  a.lower()
  return a
}
export function yAxis(f, scale, { label, ticks = Math.max(3, Math.round(f.h / 60)), values, format, grid = !isBand(scale), at = 0, g = f.g } = {}) {
  const axis = d3.axisLeft(scale).tickSizeOuter(0).tickSizeInner(grid ? -f.w : 0).tickPadding(8)
  if (!isBand(scale)) axis.ticks(ticks)
  if (values) axis.tickValues(values)
  if (format) axis.tickFormat(format)
  const a = g.append('g').attr('class', 'axis').classed('names', isBand(scale)).attr('transform', `translate(${at},0)`).call(axis)
  a.select('.domain').remove()
  if (label) a.append('text').attr('class', 'axis-label').attr('x', -f.margin.left + 2).attr('y', -Math.max(6, Math.min(13, f.margin.top - 10))).attr('text-anchor', 'start').text(label)
  a.lower()
  return a
}
/** Dashed line at a target, limit or average. Give x or y in data units plus its scale. */
export function refLine(f, { x, y, scale, label, anchor = 'end', dy = -5 }) {
  const g = f.g.append('g')
  const p = scale(x ?? y)
  if (x !== undefined) {
    g.append('line').attr('class', 'ref').attr('x1', p).attr('x2', p).attr('y1', 0).attr('y2', f.h)
    if (label) g.append('text').attr('class', 'soft halo').attr('x', p + (anchor === 'end' ? -5 : 5)).attr('y', 9).attr('text-anchor', anchor).text(label)
  } else {
    g.append('line').attr('class', 'ref').attr('x1', 0).attr('x2', f.w).attr('y1', p).attr('y2', p)
    if (label) g.append('text').attr('class', 'soft halo').attr('x', anchor === 'end' ? f.w : 2).attr('y', p + dy).attr('text-anchor', anchor).text(label)
  }
  return g
}

// ───────────────────────── legends ─────────────────────────
/** legend(f, [{ label: 'Auto', color: C.s1 }]) shape: rect (default), dot, ring, line, dash */
export function legend(f, items, { title } = {}) {
  const box = f.head.append('div').attr('class', 'vc-legend')
  if (title) box.append('b').text(title)
  const s = box.selectAll('span').data(items).join('span')
  s.append('i').attr('class', (d) => d.shape ?? 'rect').style('--k', (d) => d.color)
  s.append('em').style('font-style', 'normal').text((d) => d.label)
  return box
}
/** Colour ramp legend for seq() and diverge() scales. */
export function rampLegend(f, scale, { label, format = fmt.auto } = {}) {
  const d = scale.domain()
  const box = f.head.append('div').attr('class', 'vc-legend vc-ramp')
  if (label) box.append('b').text(label)
  box.append('em').style('font-style', 'normal').text(format(d[0]))
  box.append('div').selectAll('i').data(scale.range()).join('i').style('--k', (c) => c)
  box.append('em').style('font-style', 'normal').text(format(d[d.length - 1]))
  return box
}

// ───────────────────────── controls ─────────────────────────
// For the few charts you can play with. Redrawing clears the chart, so keep what the reader picked in memory():
//   const state = memory(el, { team: 254 })
//   choose(f, { label: 'Team', options: teams, value: state.team }, (v) => { state.team = v; draw(el, rows, ctx) })
export const memory = (el, start) => (el.vaultMemory ??= { ...start })
const control = (f, label) => { const box = f.head.append('label').attr('class', 'vc-control'); if (label) box.append('span').text(label); return box }
/** Drop-down list. options: ['A', 'B'] or [{ value, label }] */
export function choose(f, { label, options, value }, onChange) {
  const items = options.map((o) => (typeof o === 'object' ? o : { value: o, label: String(o) }))
  const s = control(f, label).append('select').on('change', function () { onChange(items[this.selectedIndex].value) })
  s.selectAll('option').data(items).join('option').attr('value', (d) => d.value).property('selected', (d) => d.value === value).text((d) => d.label)
  return s
}
/** Slider with its value written beside it. onInput runs while dragging, so update marks instead of redrawing everything. */
export function slider(f, { label, min = 0, max = 1, step = 0.01, value, format = fmt.auto }, onInput) {
  const box = control(f, label)
  const s = box.append('input').attr('type', 'range').attr('min', min).attr('max', max).attr('step', step).property('value', value)
  const out = box.append('output').text(format(value))
  return s.on('input', function () { out.text(format(+this.value)); onInput(+this.value) })
}
/** Push button, for example to play frames or draw a new sample. */
export const button = (f, label, onClick) => f.head.append('button').attr('type', 'button').attr('class', 'vc-button').text(label).on('click', onClick)

// ───────────────────────── tooltips ─────────────────────────
// content(d) returns { title, rows: [[label, value, colour?], ...] } or a plain string.
let tipBox
function showTip(content, x, y) {
  tipBox ??= d3.select(document.body).append('div').attr('class', 'vc-tip').attr('role', 'status')
  const c = typeof content === 'string' ? { title: content } : content
  tipBox.selectAll('*').remove()
  if (c.title !== undefined) tipBox.append('strong').text(c.title)
  for (const [label, value, color] of c.rows ?? []) {
    const row = tipBox.append('div'), s = row.append('span')
    if (color) s.append('i').style('--k', color)
    s.append('em').style('font-style', 'normal').text(label)
    row.append('b').text(value)
  }
  tipBox.classed('on', true)
  const { width, height } = tipBox.node().getBoundingClientRect()
  tipBox.style('left', Math.max(6, Math.min(x + 14, innerWidth - width - 6)) + 'px').style('top', (y + height + 22 > innerHeight ? Math.max(6, y - height - 12) : y + 14) + 'px')
}
const hideTip = () => tipBox?.classed('on', false)
const plain = (c) => (typeof c === 'string' ? c : [c.title, ...(c.rows ?? []).map((r) => `${r[0]} ${r[1]}`)].filter((s) => s !== undefined && s !== '').join(', '))

/** Tooltip on bars, cells and dots. Works with the mouse, touch and keyboard. */
export function tip(selection, content, { focus = selection.size() <= 120 } = {}) {
  selection.classed('hit', true)
    .on('pointerenter.tip pointermove.tip', function (e, d) { d3.select(this).classed('on', true); showTip(content(d), e.clientX, e.clientY) })
    .on('pointerleave.tip', function () { d3.select(this).classed('on', false); hideTip() })
    .attr('aria-label', (d) => plain(content(d)))
  if (focus) selection.attr('tabindex', 0).attr('role', 'img')
    .on('focus.tip', function (e, d) { const b = this.getBoundingClientRect(); showTip(content(d), b.x + b.width / 2, b.y + b.height / 2) })
    .on('blur.tip', hideTip)
  return selection
}
/** Tooltip for crowded scatter plots: the closest point answers, so nobody has to hit a tiny dot. */
export function nearest(f, points, { x, y, r = 6, reach = 40 }, content) {
  const pts = points.filter((p) => Number.isFinite(x(p)) && Number.isFinite(y(p)))
  const mesh = d3.Delaunay.from(pts, x, y)
  const ring = f.g.append('circle').attr('r', r + 3).attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 1.5).style('display', 'none').style('pointer-events', 'none')
  f.g.append('rect').attr('class', 'nearest').attr('width', f.w).attr('height', f.h).attr('fill', 'transparent')
    .on('pointermove', (e) => {
      const [mx, my] = d3.pointer(e), p = pts[mesh.find(mx, my)]
      if (!p || Math.hypot(x(p) - mx, y(p) - my) > reach) { ring.style('display', 'none'); return hideTip() }
      ring.style('display', null).attr('cx', x(p)).attr('cy', y(p)); showTip(content(p), e.clientX, e.clientY)
    })
    .on('pointerleave', () => { ring.style('display', 'none'); hideTip() })
  return ring
}
/** Vertical crosshair for line and area charts. `xs` are data x values; content(xValue, index) builds the tooltip. */
export function crosshair(f, { xs, x, dots = () => [] }, content) {
  const px = xs.map((v) => x(v) + (isBand(x) ? x.bandwidth() / 2 : 0))
  const g = f.g.append('g').style('display', 'none').style('pointer-events', 'none')
  g.append('line').attr('y2', f.h).attr('stroke', C.ink2)
  f.g.append('rect').attr('class', 'crosshair').attr('width', f.w).attr('height', f.h).attr('fill', 'transparent')
    .on('pointermove', (e) => {
      const i = d3.leastIndex(px, (p) => Math.abs(p - d3.pointer(e)[0]))
      g.style('display', null).select('line').attr('x1', px[i]).attr('x2', px[i])
      g.selectAll('circle').data(dots(xs[i], i).filter((d) => Number.isFinite(d.y))).join('circle').attr('cx', px[i]).attr('cy', (d) => d.y).attr('r', 4.5).attr('fill', (d) => d.color).attr('stroke', C.surface).attr('stroke-width', 2)
      showTip(content(xs[i], i), e.clientX, e.clientY)
    })
    .on('pointerleave', () => { g.style('display', 'none'); hideTip() })
}

// ───────────────────────── marks ─────────────────────────
/** Bar path that is rounded at the data end and square at the baseline. */
export function bar(x, y, w, h, end = 'right', r = 3) {
  r = Math.max(0, Math.min(r, w / 2, h / 2))
  const q = (dx, dy, sweep = 1) => `a${r},${r} 0 0 ${sweep} ${dx},${dy}`
  if (end === 'right') return `M${x},${y}h${w - r}${q(r, r)}v${h - 2 * r}${q(-r, r)}h${r - w}z`
  if (end === 'left') return `M${x + w},${y}h${r - w}${q(-r, r, 0)}v${h - 2 * r}${q(r, r, 0)}h${w - r}z`
  if (end === 'down') return `M${x},${y}h${w}v${h - r}${q(-r, r)}h${2 * r - w}${q(-r, -r)}z`
  return `M${x},${y + h}v${r - h}${q(r, -r)}h${w - 2 * r}${q(r, r)}v${h - r}z`
}

/** Puts an edge in the background colour under lines that cross filled marks, so they stay visible on both. */
export function cased(lines, extra = 3) {
  lines.each(function () {
    const edge = this.cloneNode(), width = parseFloat(getComputedStyle(this).strokeWidth) + extra
    edge.removeAttribute('class')
    Object.assign(edge.style, { stroke: C.surface, strokeWidth: `${width}px`, strokeDasharray: 'none', fill: 'none', pointerEvents: 'none' })
    this.before(edge)
  })
  return lines
}

// ───────────────────────── label placement ─────────────────────────
/** Names dots without overlaps. Give points most-important-first; labels that cannot fit are skipped (the tooltip still has them). */
export function labelPoints(f, points, { x, y, text, r = 5, size = 11, max = 40, avoid = points, cls = '' }) {
  const boxes = [], dots = avoid.map((p) => [x(p), y(p)]), placed = []
  const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]
  for (const p of points.slice(0, max)) {
    const px = x(p), py = y(p), t = String(text(p)), tw = textWidth(t, size, 500), th = size, g = r + 3
    let best = null
    for (const [ax, ay, anchor] of [[g, th / 2 - 2, 'start'], [-g, th / 2 - 2, 'end'], [0, -g, 'middle'], [0, g + th - 2, 'middle'], [g - 2, -g + 3, 'start'], [-g + 2, -g + 3, 'end'], [g - 2, g + th - 5, 'start'], [-g + 2, g + th - 5, 'end']]) {
      const lx = px + ax, left = anchor === 'start' ? lx : anchor === 'end' ? lx - tw : lx - tw / 2, ty = py + ay
      const b = [left - 1, ty - th + 1, left + tw + 1, ty + 2]
      if (b[0] < -2 || b[2] > f.w + f.margin.right - 2 || b[1] < -f.margin.top + 2 || b[3] > f.h - 1 || boxes.some((o) => hit(b, o))) continue
      const covered = dots.reduce((n, d) => n + (d[0] > b[0] - 2 && d[0] < b[2] + 2 && d[1] > b[1] - 2 && d[1] < b[3] + 2), 0)
      if (!best || covered < best.covered) best = { lx, ty, anchor, b, covered }
      if (!covered) break
    }
    if (best && best.covered <= 2) { boxes.push(best.b); placed.push({ p, t, ...best }) }
  }
  return f.g.append('g').style('pointer-events', 'none').selectAll('text').data(placed).join('text').attr('class', `halo ${cls}`)
    .attr('x', (d) => d.lx).attr('y', (d) => d.ty).attr('text-anchor', (d) => d.anchor).style('font-size', size + 'px').style('font-weight', 500).text((d) => d.t)
}
/** Spreads labels along one axis so they keep at least `gap` pixels between them. Adds .at to each item. */
export function spread(items, { pos, gap = 13, min = -Infinity, max = Infinity }) {
  const s = items.map((d) => ({ d, at: pos(d) })).sort((a, b) => a.at - b.at)
  for (let pass = 0; pass < 60; pass++) {
    let moved = false
    for (let i = 1; i < s.length; i++) { const o = gap - (s[i].at - s[i - 1].at); if (o > 0.1) { s[i - 1].at -= o / 2; s[i].at += o / 2; moved = true } }
    if (s.length) { const lo = min - s[0].at; if (lo > 0) s.forEach((q) => { q.at += lo }); const hi = s[s.length - 1].at - max; if (hi > 0) s.forEach((q) => { q.at -= hi }) }
    if (!moved) break
  }
  return s.map(({ d, at }) => ({ ...d, at }))
}
/** Names at the right-hand end of lines, spread apart, with a short connector when a name had to move. */
export function endLabels(f, items, { y, text, color, x = f.w, gap = 13 }) {
  const s = spread(items, { pos: y, gap, min: 2, max: f.h + 4 })
  const g = f.g.append('g').style('pointer-events', 'none').selectAll('g').data(s).join('g')
  g.append('path').attr('fill', 'none').attr('stroke', color).attr('stroke-width', 1).attr('d', (d) => `M${x + 5},${y(d)}L${x + 14},${d.at}`).style('display', (d) => (Math.abs(d.at - y(d)) > 3 ? null : 'none'))
  g.append('text').attr('x', (d) => x + (Math.abs(d.at - y(d)) > 3 ? 17 : 8)).attr('y', (d) => d.at + 4).text(text)
  return g
}
/** Beeswarm layout: gives each item an .offset so equal values sit side by side instead of on top of each other. */
export function swarm(items, { pos, r = 4, pad = 1 }) {
  const D = 2 * r + pad, placed = []
  for (const d of [...items].sort((a, b) => pos(a) - pos(b))) {
    const p = pos(d), near = placed.filter((q) => p - q.p < D), tries = [0]
    for (const q of near) { const dy = Math.sqrt(D * D - (p - q.p) ** 2); tries.push(q.offset + dy, q.offset - dy) }
    const offset = tries.filter((t) => near.every((q) => (p - q.p) ** 2 + (t - q.offset) ** 2 >= D * D - 1e-6)).sort((a, b) => Math.abs(a) - Math.abs(b))[0] ?? 0
    placed.push({ d, p, offset })
  }
  return placed.map(({ d, offset }) => ({ ...d, offset }))
}
