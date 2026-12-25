import { d3, frame, rampLegend, tip, seq, C, fmt } from '../../../lib/vault.js'
import { rateInterval, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2022-31',
  title: 'Where can a defender hurt your aim?',
  question: 'From which shooting zone does accuracy fall when an opponent gets in the way, and where is a robot safe?',
  form: 'Polar shot chart',
  family: 'field',
  data: 'cycles_wildstang.csv',
  scope: 'Central Illinois, Midwest and Newton division 2022, 11,487 upper hub shots after autonomous',
  shape: '[{ zone, name, note, shots, free: { shots, rate }, defended: { shots, rate } }] one row per zone, closest to the hub first',
  read: 'The hub is in the middle and every ring is a zone, not a measured distance. A thicker ring means more shots, both halves together. The colour shows the share of shots that went in. The left half shows shots with nobody in the way, the right half shots the scout marked as defended. The fender is the wall of the hub, the tarmac the marked area around it, the launch pad a protected plate at the hangar. Few shots were defended, so those numbers are rougher. The ranges are in the tooltip.',
  adapt: 'List your own zones in ZONES. Instead of defended or not, the two halves can compare two robots or two events.',
}

const NOTE = { launch_pad: ', where touching a robot is a foul' }   // a rule that explains a zone, for the takeaway
const ZONES = [['fender', 'Fender'], ['tarmac', 'Tarmac'], ['open_field', 'Open field'], ['launch_pad', 'Launch pad']]

export function prepare({ cycles_wildstang }) {
  const teleop = cycles_wildstang.filter((r) => r.phase === 'teleop')
  const half = (g) => { const made = sum(g.map((r) => r.high_made)), shots = made + sum(g.map((r) => r.high_missed)); return { shots, ...rateInterval(made, shots) } }
  return ZONES.map(([zone, name]) => {
    const g = teleop.filter((r) => r.location === zone), free = half(g.filter((r) => r.defended === 0)), defended = half(g.filter((r) => r.defended === 1))
    return { zone, name, note: NOTE[zone] ?? '', shots: free.shots + defended.shots, free, defended }
  })
}

const SIDES = [['free', 'Nobody in the way', -1], ['defended', 'Defended', 1]]

export function draw(el, rows) {
  const width = el.clientWidth || 720, small = width < 520, R = small ? 102 : 196, hub = R * 0.15
  const f = frame(el, { height: 2 * R + 48, margin: { top: 36, bottom: 12, left: 2, right: 2 } }), cx = f.w / 2, cy = R
  const color = seq([0.5, 0.9]), thick = d3.scaleLinear([0, d3.sum(rows, (d) => d.shots)], [0, R - hub - 2 * rows.length])
  rampLegend(f, color, { label: 'Shots that went in', format: fmt.pct })

  let at = hub
  const rings = rows.map((d) => { const ring = { ...d, inner: at + 2, outer: at + 2 + thick(d.shots) }; at = ring.outer; return ring })
  const arcs = rings.flatMap((d) => SIDES.map(([key, label, side]) => ({ ...d, key, label, side, part: d[key] })))
  const arc = d3.arc().innerRadius((d) => d.inner).outerRadius((d) => d.outer).startAngle((d) => (d.side < 0 ? Math.PI : 0)).endAngle((d) => (d.side < 0 ? 2 * Math.PI : Math.PI))
  const g = f.g.append('g').attr('transform', `translate(${cx},${cy})`)
  const marks = g.append('g').selectAll('path').data(arcs).join('path').attr('transform', (d) => `translate(${1.5 * d.side},0)`).attr('d', arc).attr('fill', (d) => color(d.part.rate))
  tip(marks, (d) => ({ title: `${d.name}, ${d.label.toLowerCase()}`, rows: [['Shots', fmt.int(d.part.shots)], ['Went in', fmt.pct(d.part.rate)], ['95% range', `${fmt.pct(d.part.low)} to ${fmt.pct(d.part.high)}`]] }))
  g.append('circle').attr('r', hub - 2).attr('fill', C.faint).attr('stroke', C.ink2).attr('stroke-width', 1.5)
  g.append('text').attr('class', 'strong').attr('y', 4).attr('text-anchor', 'middle').text('Hub')

  // one line from the middle of every half ring to its number at the side
  const edge = small ? R + 10 : R + 34, gap = small ? 46 : 74, row = (i) => (i - (rows.length - 1) / 2) * gap
  arcs.forEach((d) => {
    const y = -row(rows.findIndex((r) => r.zone === d.zone)), r = (d.inner + d.outer) / 2, up = Math.max(-r * 0.9, Math.min(r * 0.9, y)), x = Math.sqrt(r * r - up * up)
    g.append('path').attr('d', `M${d.side * x},${up}L${d.side * (edge - 6)},${y}`).attr('stroke', C.ink2).attr('fill', 'none')
    g.append('circle').attr('cx', d.side * x).attr('cy', up).attr('r', 2.5).attr('fill', C.ink).attr('stroke', C.surface)
    const say = (cls, dy, size, text) => g.append('text').attr('class', cls).attr('x', d.side * edge).attr('y', y + dy).attr('text-anchor', d.side < 0 ? 'end' : 'start').style('font-size', size).text(text)
    say('strong', small ? 3 : 4, small ? '14px' : '20px', fmt.pct(d.part.rate))
    say('', small ? 16 : 20, small ? '10px' : '12px', d.name)
    if (!small) say('soft', 35, '11px', `${fmt.int(d.part.shots)} shots`)
  })
  f.g.append('g').selectAll('text').data(SIDES).join('text').attr('class', 'strong').attr('x', (s) => cx + 8 * s[2]).attr('y', -14).attr('text-anchor', (s) => (s[2] < 0 ? 'end' : 'start')).style('font-size', '13px').text((s) => s[1])
}

export function takeaway(rows) {
  const change = (d) => 100 * (d.defended.rate - d.free.rate), worst = d3.least(rows, change), safe = d3.greatest(rows, change)
  const held = change(safe) >= 0 ? 'did not fall at all' : `fell by only ${fmt.int(-change(safe))} points`
  return `A defender costs most from the ${worst.name.toLowerCase()}: ${fmt.pct(worst.free.rate)} of shots go in when nobody is in the way, but only ${fmt.pct(worst.defended.rate)} when defended. At the ${safe.name.toLowerCase()}${safe.note}, accuracy ${held}, but that is only ${safe.defended.shots} defended shots.`
}
