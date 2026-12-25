import { d3, frame, xAxis, yAxis, tip, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2024-36',
  title: 'How well can we call winners beforehand?',
  question: 'If a rating gives each alliance a chance to win, how often does it point at the right one?',
  form: 'ROC curve',
  family: 'prediction',
  data: 'matches.csv',
  scope: 'Israel district events 1 and 2 of 2024, 150 matches with a winner, playoffs included',
  shape: '[{ cut, hits, alarms, wins, losses, hitRate, alarmRate }] one row per possible cut-off, strictest first',
  read: 'Before every match a rating gave red a chance to win. We say “red wins” when that chance is above a cut-off. The curve tries every cut-off: up means we caught more of the matches red really won, right means we also called more matches that red lost. A perfect method goes straight to the top left corner. Pure guessing stays on the dashed line. The shaded area, called AUC, sums it up in one number: 0.5 is guessing and 1 is perfect. With only 150 matches, luck alone can move the area by about 0.07 up or down.',
  adapt: 'Works for any yes or no forecast: a climb, a ranking point, a pick. Return a chance and what really happened for each case in prepare().',
}

const EVENTS = ['2024isde1', '2024isde2'], SIDE = 'red'
const MARKS = [0.7, 0.5, 0.3]           // cut-offs explained in words

export function prepare({ matches }) {
  // one row per match: the other alliance has the same chance the other way round
  const played = matches.filter((r) => EVENTS.includes(r.event) && r.alliance === SIDE && r.win_prob !== null && r.result !== 'T')
  const wins = played.filter((r) => r.result === 'W').length, losses = played.length - wins
  const cuts = d3.sort(new Set([1, ...played.map((r) => r.win_prob), ...MARKS]), (c) => -c)
  return cuts.map((cut) => {
    const called = played.filter((r) => r.win_prob >= cut), hits = called.filter((r) => r.result === 'W').length, alarms = called.length - hits
    return { cut, hits, alarms, wins, losses, hitRate: hits / wins, alarmRate: alarms / losses }
  })
}

const area = (rows) => d3.sum(d3.pairs(rows), ([a, b]) => ((b.alarmRate - a.alarmRate) * (a.hitRate + b.hitRate)) / 2)

export function draw(el, rows) {
  const small = el.clientWidth < 600, plot = small ? Math.min(el.clientWidth - 70, 330) : 400, notes = small ? 156 : 0
  const f = frame(el, { height: plot + 72 + notes, margin: { top: 28, left: 52, right: small ? 14 : (el.clientWidth || 720) - 52 - plot, bottom: 46 + notes } })
  const x = d3.scaleLinear([0, 1], [0, f.w]), y = d3.scaleLinear([0, 1], [f.h, 0]), px = (d) => x(d.alarmRate), py = (d) => y(d.hitRate)
  yAxis(f, y, { label: 'Red wins that we called', format: fmt.pct, ticks: 5 }).select('.axis-label').attr('y', -13)
  xAxis(f, x, { label: 'Red losses we called as wins', format: fmt.pct, ticks: small ? 4 : 5 })

  f.g.append('path').attr('d', d3.area(px, f.h, py)(rows)).attr('fill', C.s1).attr('fill-opacity', 0.14)
  f.g.append('line').attr('class', 'ref').attr('x1', 0).attr('y1', f.h).attr('x2', f.w).attr('y2', 0)
  f.g.append('path').attr('d', d3.line(px, py)(rows)).attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 2.5).attr('stroke-linejoin', 'round')
  const text = (cls, at, up, label, size = 11) => f.g.append('text').attr('class', cls).attr('text-anchor', 'middle').attr('x', x(at)).attr('y', y(up)).style('font-size', size + 'px').text(label)
  text('soft', 0.72, 0.13, 'area under the curve')
  text('strong', 0.72, small ? 0.2 : 0.18, fmt.two(area(rows)), small ? 26 : 34)
  f.g.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('transform', `translate(${x(0.27) + 9},${y(0.27) + 9}) rotate(-45)`).text('guessing')

  const hot = f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', px).attr('cy', py).attr('r', 7).attr('fill', C.s1).attr('fill-opacity', 0)
  const chosen = MARKS.map((cut) => rows.find((d) => d.cut === cut))
  const marks = f.g.append('g').selectAll('circle').data(chosen).join('circle').attr('cx', px).attr('cy', py).attr('r', 6).attr('fill', C.s2).attr('stroke', C.surface).attr('stroke-width', 2)
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(chosen).join('text').attr('class', 'strong halo').attr('x', (d) => px(d) + 10).attr('y', (d) => py(d) + 15).text((d) => fmt.pct(d.cut))
  const about = (d) => ({ title: `Call a win from ${fmt.pct(d.cut)} up`, rows: [['Red wins we called', `${d.hits} of ${d.wins}`], ['Red losses called as wins', `${d.alarms} of ${d.losses}`]] })
  tip(hot, about, { focus: false })
  tip(marks, about)

  const side = f.g.append('g').attr('transform', small ? `translate(${-f.margin.left + 6},${f.h + 66})` : `translate(${f.w + 34},16)`)
  side.append('text').attr('class', 'strong').text('Three cut-offs, from strict to generous')
  const note = side.selectAll('g').data(chosen).join('g').attr('transform', (d, i) => `translate(0,${(small ? 26 : 36) + i * (small ? 42 : 66)})`)
  note.append('circle').attr('cx', 6).attr('cy', -4).attr('r', 5).attr('fill', C.s2)
  note.append('text').attr('class', 'strong').attr('x', 18).text((d) => `Call a win from ${fmt.pct(d.cut)} up`)
  note.append('text').attr('class', 'soft').attr('x', 18).attr('y', 16).text((d) => (small ? `${d.hits} of ${d.wins} wins found, ${d.alarms} of ${d.losses} losses called wrong` : `finds ${d.hits} of ${d.wins} red wins`))
  if (!small) note.append('text').attr('class', 'soft').attr('x', 18).attr('y', 32).text((d) => `but also calls ${d.alarms} of ${d.losses} losses a win`)
}

export function takeaway(rows) {
  const half = rows.find((d) => d.cut === 0.5), right = half.hits + half.losses - half.alarms, n = half.wins + half.losses
  return `The area is ${fmt.two(area(rows))}. That means: take one match red won and one it lost, and the rating gave the won one the higher chance ${fmt.pct(area(rows))} of the time. Simply calling the favourite was right in ${right} of ${n} matches, or ${fmt.pct(right / n)}.`
}
