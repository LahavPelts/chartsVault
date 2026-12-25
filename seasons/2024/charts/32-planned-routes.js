import { d3, legend, tip, C } from '../../../lib/vault.js'
import { field } from '../../../lib/field.js'

export const meta = {
  id: '2024-32',
  title: 'Which way do autos plan to drive?',
  question: 'From which starting spot to which notes, and in which order, do teams plan their autos?',
  form: 'Route network on the field',
  family: 'field',
  data: 'pit_wildstang.csv',
  scope: 'Two Illinois regionals and the Newton division 2024, autos listed by teams in pit interviews',
  shape: '[{ from, to, plans, total }] one row per step from a start or a note to the next note, most planned first',
  read: 'Squares are starting spots, circles are notes on the floor. An arrow joins one note to the next one in the plan; a wider arrow means more autos use that step. These are plans told to scouts, not tracked driving: most robots go back to the speaker to shoot between two notes. The ramp is the subwoofer, the step in front of the speaker. Starting spots are drawn at about the right place, and steps in fewer than 9 autos are left out.',
  adapt: 'Any list of plans written as “start: step > step” works. Put your starting spots in STARTS and your pieces in NOTES. LEAST hides rare steps.',
}

const LEAST = 9, LIST = 7
const STARTS = { amp_side: ['Amp side', 1.45, 7.3], subwoofer_amp_side: ['Ramp, amp side', 0.62, 6.72], subwoofer_center: ['Ramp, centre', 1.28, 5.55], subwoofer_source_side: ['Ramp, source side', 0.62, 4.38], source_side: ['Source side', 1.45, 2.6] }
const NOTES = { wa: ['Near note 1', 'blue_note_amp_side'], wb: ['Near note 2', 'blue_note_middle'], wc: ['Near note 3', 'blue_note_podium'], ca: ['Centre note 1', 'center_note_1'], cb: ['Centre note 2', 'center_note_2'], cc: ['Centre note 3', 'center_note_3'], cd: ['Centre note 4', 'center_note_4'], ce: ['Centre note 5', 'center_note_5'] }

export function prepare({ pit_wildstang }) {
  const plans = pit_wildstang.filter((r) => r.auto_plans && !r.form_untouched).flatMap((r) => r.auto_plans.split(' | ')).map((p) => { const [start, steps] = p.split(': '); return [start, ...steps.split(' > ').filter((s) => NOTES[s])] })
    .filter(([start, note]) => STARTS[start] && note)
  const steps = plans.flatMap((stops) => [...new Set(d3.pairs(stops).filter(([a, b]) => a !== b).map((s) => s.join('>')))])
  return d3.rollups(steps, (g) => g.length, (s) => s).map(([step, n]) => { const [from, to] = step.split('>'); return { from, to, plans: n, total: plans.length } }).sort((a, b) => b.plans - a.plans)
}

const nameOf = (key) => (STARTS[key] ?? NOTES[key])[0]

export function draw(el, rows, { season }) {
  const small = el.clientWidth < 600, simple = { field: { ...season.field, elements: season.field.elements.filter((e) => !/center_note|trap|leg|podium$|starting|line/.test(e.key) && !/source_zone|amp_zone/.test(e.key)) } }
  const f = field(el, simple, { half: 'blue', maxHeight: 560, margin: { right: small ? 24 : 178, left: 2 } })
  legend(f, [{ label: 'Starting spot', color: C.ink2 }, { label: 'Note (N near, C on the centre line)', color: C.s2, shape: 'dot' }, { label: 'Planned step, wider = more autos', color: C.s1, shape: 'line' }])
  const shape = (key) => season.field.elements.find((e) => e.key === key)
  const spot = (key) => (STARTS[key] ? { x: f.X(STARTS[key][1]), y: f.Y(STARTS[key][2]) } : { x: f.X(shape(NOTES[key][1]).x), y: f.Y(shape(NOTES[key][1]).y) })
  const width = d3.scaleLinear([0, rows[0].plans], [0, small ? 7 : 13]), R = small ? 8 : 11, shown = rows.filter((d) => d.plans >= LEAST)

  // every arrow bends to its own right, so a step and the way back stay apart
  const arrow = (d) => {
    const a = spot(d.from), b = spot(d.to), L = Math.hypot(b.x - a.x, b.y - a.y), bend = Math.min(0.28 * L, 46), cx = (a.x + b.x) / 2 - ((b.y - a.y) / L) * bend, cy = (a.y + b.y) / 2 + ((b.x - a.x) / L) * bend
    const toward = (p, gap) => { const D = Math.hypot(cx - p.x, cy - p.y); return [p.x + ((cx - p.x) / D) * gap, p.y + ((cy - p.y) / D) * gap] }
    const wide = width(d.plans) / 2 + (small ? 2.5 : 4), long = wide * 1.5, end = toward(b, R + 2), neck = toward(b, R + 2 + long), nx = (end[1] - neck[1]) / long, ny = (neck[0] - end[0]) / long
    return { ...d, line: `M${toward(a, R)}Q${cx},${cy} ${toward(b, R + 1 + long)}`, head: `M${end}L${neck[0] + nx * wide},${neck[1] + ny * wide}L${neck[0] - nx * wide},${neck[1] - ny * wide}Z` }
  }
  const marks = f.g.append('g').selectAll('g').data(shown.map(arrow)).join('g')
  marks.append('path').attr('d', (d) => d.line).attr('fill', 'none').attr('stroke', C.surface).attr('stroke-width', (d) => width(d.plans) + 3)
  marks.append('path').attr('d', (d) => d.line).attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', (d) => width(d.plans))
  marks.append('path').attr('d', (d) => d.head).attr('fill', C.s1).attr('stroke', C.surface)
  tip(marks, (d) => ({ title: `${nameOf(d.from)} to ${nameOf(d.to).toLowerCase()}`, rows: [['Planned autos with this step', `${d.plans} of ${d.total}`]] }))

  const stops = [...Object.keys(STARTS), ...Object.keys(NOTES)].filter((key) => shown.some((d) => d.from === key || d.to === key)).map((key) => ({ key, ...spot(key), short: STARTS[key] ? '' : key[0] === 'w' ? `N${'abc'.indexOf(key[1]) + 1}` : `C${'abcde'.indexOf(key[1]) + 1}` }))
  const g = f.g.append('g').style('pointer-events', 'none')
  if (!small) g.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('transform', `translate(${f.X(0.23) + 4},${f.Y(5.55)}) rotate(-90)`).text('Speaker')
  g.append('text').attr('class', 'soft halo').attr('text-anchor', 'middle').attr('x', f.X(4.88)).attr('y', f.Y(4.106) + 4).text('Stage')
  g.selectAll('rect').data(stops.filter((d) => STARTS[d.key])).join('rect').attr('x', (d) => d.x - R * 0.7).attr('y', (d) => d.y - R * 0.7).attr('width', R * 1.4).attr('height', R * 1.4).attr('rx', 2).attr('fill', C.ink2).attr('stroke', C.surface).attr('stroke-width', 2)
  g.selectAll('.start').data(stops.filter((d) => STARTS[d.key])).join('text').attr('class', 'start halo').attr('x', (d) => Math.max(4, d.x - 52)).attr('y', (d) => d.y - 13).style('font-size', small ? '10px' : '11px').text((d) => nameOf(d.key))
  g.selectAll('circle').data(stops.filter((d) => NOTES[d.key])).join('circle').attr('cx', (d) => d.x).attr('cy', (d) => d.y).attr('r', R).attr('fill', C.s2).attr('stroke', C.surface).attr('stroke-width', 2)
  g.selectAll('.note').data(stops.filter((d) => NOTES[d.key])).join('text').attr('x', (d) => d.x).attr('y', (d) => d.y + 4).attr('text-anchor', 'middle').attr('class', 'note strong').style('font-size', small ? '9.5px' : '11px').style('fill', 'var(--on-light)').text((d) => d.short)
  if (small) return

  const side = f.g.append('g').attr('transform', `translate(${f.w + 30},14)`), step = (key) => stops.find((s) => s.key === key).short || nameOf(key)
  side.append('text').attr('class', 'strong').text('Most planned steps')
  const line = side.selectAll('g').data(shown.slice(0, LIST)).join('g').attr('transform', (d, i) => `translate(0,${26 + i * 30})`)
  line.append('rect').attr('y', 5).attr('width', (d) => (d.plans / rows[0].plans) * 140).attr('height', 4).attr('fill', C.s1)
  line.append('text').text((d) => `${step(d.from)} to ${step(d.to)}`)
  line.append('text').attr('class', 'strong').attr('x', 140).attr('text-anchor', 'end').text((d) => d.plans)
}

export function takeaway(rows) {
  const [first] = rows, start = rows.find((d) => STARTS[d.from]), isCentre = (d) => d.to[0] === 'c' && NOTES[d.from]?.[0].startsWith('Near'), out = d3.sum(rows.filter(isCentre), (d) => d.plans)
  return `The busiest step runs from ${nameOf(first.from).toLowerCase()} to ${nameOf(first.to).toLowerCase()}: ${first.plans} of ${first.total} planned autos. ${start.plans} begin at “${nameOf(start.from).toLowerCase()}” and take ${nameOf(start.to).toLowerCase()} first. Only ${out} steps go on from a near note to the centre line.`
}
