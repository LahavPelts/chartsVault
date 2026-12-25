// Draws a season's field from the shapes in season.json, ready for dots, zones and arrows on top.
// Coordinates are metres, WPILib style: x runs from the blue wall to the red wall, y from the blue driver's right to left.
import { d3, frame, C } from './vault.js'

const middle = (e) => (e.shape === 'polygon' ? { x: d3.mean(e.points, (p) => p[0]), y: d3.mean(e.points, (p) => p[1]) } : e.shape === 'circle' ? { x: e.x, y: e.y } : { x: e.x + e.w / 2, y: e.y + e.h / 2 })

/**
 * const f = field(el, season)                                       the whole field
 * const f = field(el, season, { half: 'blue' })                     one half, drawn twice as big
 * const f = field(el, season, { labels: { blue_switch: 'Switch' } }) with short names on some elements
 *
 * f.X(metres), f.Y(metres)  place things       f.k       pixels per metre
 * f.at('blue_switch')       middle of an element in metres, { x, y }
 * f.g                       where you draw     f.base    the field drawing underneath
 */
export function field(el, season, { half, maxHeight = 460, margin, labels = {}, width } = {}) {
  const { lengthM, widthM, elements = [] } = season.field
  const x0 = half === 'red' ? lengthM / 2 : 0, x1 = half === 'blue' ? lengthM / 2 : lengthM
  const m = { top: 8, right: 8, bottom: 8, left: 8, ...margin }
  const W = Math.round(width ?? (el.clientWidth || 720))
  const k = Math.min((W - m.left - m.right) / (x1 - x0), (maxHeight - m.top - m.bottom) / widthM)
  const pad = Math.max(0, (W - m.left - m.right - k * (x1 - x0)) / 2)
  const f = frame(el, { width: W, height: Math.round(k * widthM + m.top + m.bottom), margin: { ...m, left: m.left + pad, right: m.right + pad } })
  const X = d3.scaleLinear([x0, x1], [0, f.w]), Y = d3.scaleLinear([0, widthM], [f.h, 0])
  const tint = { red: [C.redSoft, C.red], blue: [C.blueSoft, C.blue], neutral: [C.surface, C.axis] }

  const base = f.g.append('g').attr('class', 'field').style('pointer-events', 'none')
  base.append('rect').attr('width', f.w).attr('height', f.h).attr('rx', 3).attr('fill', C.faint).attr('stroke', C.axis)
  if (!half) base.append('line').attr('x1', X(lengthM / 2)).attr('x2', X(lengthM / 2)).attr('y2', f.h).attr('stroke', C.axis)
  const shown = elements.filter((e) => middle(e).x >= x0 - 0.01 && middle(e).x <= x1 + 0.01)
  base.append('g').selectAll('path').data(shown).join('path')
    .attr('d', (e) => {
      if (e.shape === 'polygon') return `M${e.points.map((p) => [X(p[0]), Y(p[1])]).join('L')}Z`
      if (e.shape === 'circle') { const r = Math.max(1, e.r * k); return `M${X(e.x) - r},${Y(e.y)}a${r},${r} 0 1 0 ${2 * r},0a${r},${r} 0 1 0 ${-2 * r},0` }
      return `M${X(e.x)},${Y(e.y + e.h)}h${Math.max(1, e.w * k)}v${Math.max(1, e.h * k)}h${-Math.max(1, e.w * k)}z`
    })
    .attr('fill', (e) => (tint[e.alliance] ?? tint.neutral)[0]).attr('stroke', (e) => (tint[e.alliance] ?? tint.neutral)[1]).attr('stroke-opacity', (e) => (tint[e.alliance] && e.alliance !== 'neutral' ? 0.55 : 1))

  const at = (key) => { const e = elements.find((q) => q.key === key); if (!e) throw new Error(`season.json has no field element called ${key}`); return middle(e) }
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(Object.entries(labels)).join('text').attr('class', 'soft halo').attr('text-anchor', 'middle')
    .attr('x', ([key]) => X(at(key).x)).attr('y', ([key]) => Y(at(key).y) + 4).text(([, text]) => text)
  return Object.assign(f, { X, Y, k, base, at, elements: shown })
}
/** Mirrors a position to the blue side so red and blue robots can share one map. `turn` = rotated field instead of a mirrored one (see the note in season.json). */
export const toBlue = (season, { x, y, alliance }, { turn = false } = {}) => (alliance === 'red' ? { x: season.field.lengthM - x, y: turn ? season.field.widthM - y : y } : { x, y })
