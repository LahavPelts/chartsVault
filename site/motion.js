// The movement on the pages. Nothing here is needed to read or use a chart, and it all stays off
// for people whose computer asks for less motion.
export const calm = matchMedia('(prefers-reduced-motion: reduce)')

/** The wings lean towards the pointer and fold as the page scrolls away from them. */
export function wings(hero) {
  const emblem = hero?.querySelector('.emblem'); if (!emblem || calm.matches) return
  let next = 0, lean = 0
  const paint = () => {
    next = 0
    const gone = Math.min(1, Math.max(0, scrollY / (hero.offsetHeight * 0.9)))
    emblem.style.setProperty('--open', (1 - gone * 0.8).toFixed(3)); emblem.style.setProperty('--lean', lean.toFixed(3))
  }
  const ask = () => { next ||= requestAnimationFrame(paint) }
  hero.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { lean = (e.clientX / innerWidth - 0.5) * 2; ask() } })
  hero.addEventListener('pointerleave', () => { lean = 0; ask() })
  addEventListener('scroll', ask, { passive: true })
}

/** Cards below the screen wait, then rise when they are reached. */
export function reveal(cards) {
  if (calm.matches) return
  const seen = new IntersectionObserver((list) => {
    let c = 0
    for (const { isIntersecting, target } of list) if (isIntersecting) { seen.unobserve(target); target.style.setProperty('--c', Math.min(c++, 6)); target.classList.replace('wait', 'come') }
  })
  for (const card of cards) { card.classList.add('wait'); seen.observe(card) }
}

/** Runs a change of the page as one smooth cross-fade, or at once where that is not possible. */
let last
export function smoothly(change, { from, name } = {}) {
  if (!document.startViewTransition || calm.matches) return change()
  const root = document.documentElement
  if (from) { const b = from.getBoundingClientRect(); root.style.setProperty('--x', `${b.x + b.width / 2}px`); root.style.setProperty('--y', `${b.y + b.height / 2}px`) }
  if (name) root.classList.add(name)
  const run = last = document.startViewTransition(change)
  run.finished.finally(() => { if (name && last === run) root.classList.remove(name) })
}

/** Draws a finished chart in: bars grow from their baseline, lines are drawn, dots pop, words fade. Works on any SVG chart. */
export function drawIn(box) {
  if (calm.matches) return
  for (const a of box.getAnimations({ subtree: true })) { a.onfinish = null; a.finish() } // a second click starts again from the finished chart
  const area = box.getBoundingClientRect(), marks = [...box.querySelectorAll('svg path, svg rect, svg circle, svg ellipse, svg line, svg polygon, svg text')].filter((e) => !e.closest('defs, clipPath, mask, .axis') && !e.matches('.nearest, .crosshair'))
  if (!marks.length || marks.length > 1500) return box.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 800, easing: 'cubic-bezier(.4, 0, .2, 1)' })
  const all = marks.map((e) => { const s = getComputedStyle(e), b = e.getBoundingClientRect(); return { e, b, tag: e.tagName, hollow: s.fill === 'none', dashed: s.strokeDasharray !== 'none', turned: /./.test(e.getAttribute('transform') ?? '') } })
  // many shapes standing on one line, or starting at one line, are bars
  const solid = all.filter((m) => !m.hollow && !m.turned && (m.tag === 'rect' || m.tag === 'path') && m.b.width > 1 && m.b.height > 1)
  const common = (edge) => { const n = new Map(); for (const m of solid) { const k = Math.round(m.b[edge]); n.set(k, (n.get(k) ?? 0) + 1) } const [at, count] = [...n].sort((a, b) => b[1] - a[1])[0] ?? [0, 0]; return count >= 4 && count >= solid.length * 0.4 ? at : null }
  const floor = common('bottom'), wall = floor === null ? common('left') : null
  for (const { e, b, tag, hollow, dashed, turned } of all) {
    const along = wall === null ? (b.left - area.left) / (area.width || 1) : (b.top - area.top) / (area.height || 1), delay = Math.max(0, Math.min(1, along)) * 520
    const play = (frames, more) => e.animate(frames, { duration: 520, delay, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'backwards', ...more })
    const grow = (origin, from) => {
      Object.assign(e.style, { transformBox: 'fill-box', transformOrigin: origin })
      play([{ scale: from }, { scale: '1 1' }]).onfinish = () => Object.assign(e.style, { transformBox: '', transformOrigin: '' })
    }
    const is = (at, edge) => at !== null && Math.abs(b[edge] - at) < 1.5
    if (tag === 'text') play([{ opacity: 0 }, {}], { delay: delay + 260, duration: 380 })
    else if (hollow && !dashed && tag === 'path' && e.getTotalLength() > 40) { const n = e.getTotalLength(); play([{ strokeDasharray: `0 ${n}` }, { strokeDasharray: `${n} 0` }], { duration: 1000, delay: delay * 0.4, easing: 'ease-in-out' }) }
    else if (turned) play([{ opacity: 0 }, {}])
    else if (tag === 'circle') grow('50% 50%', '0 0')
    else if (is(floor, 'bottom')) grow('50% 100%', '1 0')
    else if (is(wall, 'left')) grow('0% 50%', '0 1')
    else play([{ opacity: 0 }, {}])
  }
}
