import { d3, frame, tip, C, inkOn, roomFor, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2017-09',
  title: 'How many alliances get each rotor turning?',
  question: 'At which rotor do most alliances get stuck?',
  form: 'Funnel chart',
  family: 'composition',
  data: 'matches.csv',
  scope: 'Los Angeles Regional 2017, 180 alliance results from 90 qualification matches',
  shape: '[{ step, count, ofAll, ofPrevious }] one row per step, widest first',
  read: 'The width of a bar is the number of alliances that got at least that far. The number between two bars is the share that made it from one to the next. The first rotor needs only 1 gear, and a reserve gear was already waiting inside the airship. The second needs 2 more, the third 4 more and the fourth 6 more. These are official results.',
  adapt: 'Any chain of steps works if nobody can skip one: found a piece, picked it up, scored it. Change EVENT and STEPS.',
}

const EVENT = '2017calb'
const STEPS = { 'All alliances': 0, '1 rotor': 1, '2 rotors': 3, '3 rotors': 7, '4 rotors': 13 }   // gears installed to get there

export function prepare({ matches }) {
  const played = matches.filter((m) => m.event === EVENT && m.level === 'qm')
  const count = Object.values(STEPS).map((gears) => played.filter((m) => m.gears >= gears).length)
  return Object.keys(STEPS).map((step, i) => ({ step, count: count[i], ofAll: count[i] / count[0], ofPrevious: i ? count[i] / count[i - 1] : 1 }))
}

export function draw(el, rows) {
  const thick = 42, gap = 40, step = thick + gap
  const f = frame(el, { height: 26 + rows.length * step - gap + 6, margin: { top: 26, left: roomFor(rows.map((d) => d.step)) + 6, right: 52, bottom: 6 } })
  const w = d3.scaleLinear([0, rows[0].count], [0, f.w]), left = (d) => (f.w - w(d.count)) / 2, right = (d) => (f.w + w(d.count)) / 2, y = (i) => i * step
  const hardest = d3.least(rows, (d) => d.ofPrevious), inside = (d) => w(d.count) > 40

  f.g.append('g').attr('fill', C.faint).selectAll('path').data(rows.slice(1)).join('path')
    .attr('d', (d, i) => `M${left(rows[i])},${y(i) + thick}H${right(rows[i])}L${right(d)},${y(i + 1)}H${left(d)}z`)
  const marks = f.g.append('g').selectAll('rect').data(rows).join('rect')
    .attr('x', left).attr('y', (d, i) => y(i)).attr('width', (d) => w(d.count)).attr('height', thick).attr('rx', 3).attr('fill', C.s1)
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(rows).join('text').attr('class', 'strong')
    .attr('x', (d) => (inside(d) ? f.w / 2 : right(d) + 8)).attr('y', (d, i) => y(i) + thick / 2 + 5).attr('text-anchor', (d) => (inside(d) ? 'middle' : 'start'))
    .style('font-size', '14px').style('fill', (d) => (inside(d) ? inkOn(C.s1) : C.ink)).text((d) => fmt.int(d.count))
  f.g.append('g').attr('text-anchor', 'middle').selectAll('text').data(rows.slice(1)).join('text').attr('class', (d) => (d === hardest ? 'strong halo' : 'halo'))
    .attr('x', f.w / 2).attr('y', (d, i) => y(i) + thick + gap / 2 + 4).text((d) => `${fmt.pct(d.ofPrevious)} go on`)

  f.g.append('g').attr('text-anchor', 'end').selectAll('text').data(rows).join('text').attr('x', -14).attr('y', (d, i) => y(i) + thick / 2 + 4).text((d) => d.step)
  f.g.append('text').attr('class', 'soft').attr('x', f.w + 50).attr('y', -11).attr('text-anchor', 'end').text('Of all')
  f.g.append('g').attr('text-anchor', 'end').selectAll('text').data(rows).join('text').attr('x', f.w + 50).attr('y', (d, i) => y(i) + thick / 2 + 4).text((d) => fmt.pct(d.ofAll))
  tip(marks, (d) => ({ title: d.step, rows: [['Alliances', d.count, C.s1], ['Of all alliances', fmt.pct(d.ofAll)], ['Of the step before', fmt.pct(d.ofPrevious)]] }))
}

export function takeaway(rows) {
  const i = d3.leastIndex(rows, (d) => d.ofPrevious), hard = rows[i], before = rows[i - 1]
  const easier = i > 1 ? ` One step earlier, ${fmt.pct(before.ofPrevious)} of the alliances with ${rows[i - 2].step} went on to ${before.step}.` : ''
  return `The wall is the step to ${hard.step}: only ${hard.count} of the ${before.count} alliances with ${before.step} got there.${easier}`
}
