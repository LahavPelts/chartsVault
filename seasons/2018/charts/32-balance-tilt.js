import { d3, frame, legend, tip, C, alliance } from '../../../lib/vault.js'

export const meta = {
  id: '2018-32',
  title: 'Which way did the scale and switches tip?',
  question: 'Who controlled the three balances of this final, and how clearly?',
  form: 'Balance diagram',
  family: 'field',
  data: 'matches.csv',
  scope: 'First match of the Detroit Einstein final 2018, driver-controlled period',
  shape: '[{ name, red, blue }] one row per balance: points each alliance earned from it, null if it cannot earn there',
  read: 'Plates sink on the side that controlled the balance longer. Numbers are official ownership points: 1 for each second an alliance keeps it tipped, a little more with a Boost. A switch pays only its own alliance, so the other plate just blocks; its tilt compares the owner’s time with the rest of the 135 seconds.',
  adapt: 'Good for any tug of war between two sides. Change EVENT and MATCH, or list other pairs in BALANCES.',
}

const EVENT = '2018cmpmi', MATCH = 'f1m1', SECONDS = 135, MAX_TILT = 26
const BALANCES = [
  { name: 'Red switch', red: 'teleop_switch_secs' },
  { name: 'Scale', red: 'teleop_scale_secs', blue: 'teleop_scale_secs' },
  { name: 'Blue switch', blue: 'teleop_switch_secs' },
]

export function prepare({ matches }) {
  const [red, blue] = ['red', 'blue'].map((a) => matches.find((r) => r.event === EVENT && r.match === MATCH && r.alliance === a))
  return BALANCES.map((b) => ({ name: b.name, red: b.red ? red[b.red] : null, blue: b.blue ? blue[b.blue] : null }))
}

export function draw(el, rows) {
  const f = frame(el, { height: (el.clientWidth || 720) < 500 ? 290 : 340, margin: { top: 6, right: 6, bottom: 48, left: 6 } })
  const slot = f.w / rows.length, scaleSize = (d) => (d.red !== null && d.blue !== null ? 1 : 0.8)
  // a switch tips by the time its owner held it against the time it did not
  const tilt = (d) => { const red = d.red ?? Math.max(0, SECONDS - d.blue), blue = d.blue ?? Math.max(0, SECONDS - d.red); return Math.max(-1, Math.min(1, (blue - red) / SECONDS)) * MAX_TILT }

  legend(f, [{ label: 'red plate', color: C.red }, { label: 'blue plate', color: C.blue }, { label: 'plate that only blocks', color: C.muted }], { title: 'Points earned by the' })
  f.g.append('line').attr('x2', f.w).attr('y1', f.h).attr('y2', f.h).attr('stroke', C.axis)
  const g = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(${slot * (i + 0.5)},${f.h})`)
  const arm = (d) => slot * 0.36 * scaleSize(d), pivot = (d) => -(d.red !== null && d.blue !== null ? f.h * 0.72 : f.h * 0.42)
  g.append('path').attr('d', (d) => `M${-slot * 0.1},0L-4,${pivot(d)}H4L${slot * 0.1},0z`).attr('fill', C.faint).attr('stroke', C.axis)

  const sides = g.selectAll('g').data((d) => ['red', 'blue'].map((side) => {
    const a = (tilt(d) * Math.PI) / 180, s = side === 'red' ? -1 : 1
    return { ...d, side, value: d[side], x: s * arm(d) * Math.cos(a), y: pivot(d) + s * arm(d) * Math.sin(a) }
  })).join('g')
  g.append('path').attr('d', (d) => { const a = (tilt(d) * Math.PI) / 180, x = arm(d) * Math.cos(a), y = arm(d) * Math.sin(a); return `M${-x},${pivot(d) - y}L${x},${pivot(d) + y}` }).attr('stroke', C.ink2).attr('stroke-width', 5).attr('stroke-linecap', 'round')
  g.append('circle').attr('cy', pivot).attr('r', 6).attr('fill', C.surface).attr('stroke', C.ink2).attr('stroke-width', 2)
  const plate = slot * 0.23
  sides.append('rect').attr('x', (d) => d.x - plate / 2).attr('y', (d) => d.y - 5).attr('width', plate).attr('height', 10).attr('rx', 2)
    .attr('fill', (d) => (d.value === null ? C.muted : alliance(d.side))).attr('stroke', C.surface).attr('stroke-width', 1.5).raise()
  sides.append('text').attr('class', 'strong').attr('x', (d) => d.x).attr('y', (d) => (d.y > pivot(d) ? d.y + (f.w < 500 ? 22 : 28) : d.y - 13)).attr('text-anchor', 'middle').style('font-size', f.w < 500 ? '17px' : '24px').text((d) => d.value ?? '')
  sides.raise()
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong').attr('x', (d, i) => slot * (i + 0.5)).attr('y', f.h + 20).attr('text-anchor', 'middle').style('font-size', '13px').text((d) => d.name)
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'soft').attr('x', (d, i) => slot * (i + 0.5)).attr('y', f.h + 37).attr('text-anchor', 'middle').text((d) => (d.blue === null ? 'pays only red' : d.red === null ? 'pays only blue' : 'pays both'))
  tip(g, (d) => ({ title: d.name, rows: ['red', 'blue'].map((a) => [`${a === 'red' ? 'Red' : 'Blue'} points`, d[a] ?? 'cannot earn here', alliance(a)]) }))
}

export function takeaway(rows) {
  const [red, blue] = ['red', 'blue'].map((a) => d3.sum(rows, (d) => d[a])), lead = red >= blue ? 'red' : 'blue', scale = rows.find((d) => d.red !== null && d.blue !== null)
  const most = Math.max(scale.red, scale.blue), least = Math.min(scale.red, scale.blue)
  return `${lead === 'red' ? 'Red' : 'Blue'} earned ${Math.max(red, blue)} points from the balances and ${lead === 'red' ? 'blue' : 'red'} ${Math.min(red, blue)}. The scale itself paid ${most} against ${least}; the rest came from each alliance’s own switch.`
}
