import { d3, frame, xAxis, yAxis, crosshair, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2016-25',
  title: 'What happened in this team’s season?',
  question: 'When did one strong team climb, and when did it stand still?',
  form: 'Annotated line',
  family: 'time',
  data: ['epa_history.csv', 'events.csv'],
  scope: 'Team 1690 in 2016: Israel Regional, Tesla division and Einstein',
  shape: '[{ n, event, match, value, note }] one row per match in the order played; note is empty for most rows',
  read: 'The line is the team’s rating after each match. The rating (EPA) says how many points the robot is expected to add to its alliance. Every shaded or white strip is one event. The written notes mark the biggest fall, the best five matches in a row and the highest point.',
  adapt: 'Set TEAM to your own number. The code finds the notes itself: it looks for the biggest fall, the best RUN matches in a row and the peak.',
}

const TEAM = 1690
const RUN = 5

export function prepare({ epa_history, events }) {
  const name = new Map(events.map((e) => [e.event, e.name.replace(/ (Division|Field)$/, '')]))
  const rows = d3.sort(epa_history.filter((r) => r.team === TEAM), (r) => r.seq).map((r) => ({ n: r.seq, event: name.get(r.event), match: r.match, value: r.epa, note: '' }))
  const v = rows.map((r) => r.value)
  let peak = 0, fall = { size: 0 }
  v.forEach((x, i) => { if (x > v[peak]) peak = i; if (v[peak] - x > fall.size) fall = { size: v[peak] - x, from: peak, to: i } })
  const end = d3.greatest(d3.range(RUN, v.length), (i) => v[i] - v[i - RUN]), top = d3.maxIndex(v)
  const say = (i, text) => { rows[i].note = rows[i].note ? `${rows[i].note}; ${text}` : text }
  if (fall.size) say(fall.to, `Biggest fall: ${fmt.one(fall.size)} points down in ${fall.to - fall.from} matches`)
  say(end, `Best run: ${fmt.one(v[end] - v[end - RUN])} points up in ${RUN} matches`)
  say(top, `Season high: ${fmt.one(v[top])}`)
  return rows
}

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 500
  const f = frame(el, { height: 420, margin: { top: 30, left: 36, right: 14 } })
  const x = d3.scaleLinear([0.5, rows.length + 0.5], [0, f.w]), [low, high] = d3.extent(rows, (d) => d.value)
  const y = d3.scaleLinear([low - (high - low) * 0.12, high + (high - low) * 0.3], [f.h, 0]).nice()
  const events = [...d3.group(rows, (d) => d.event)].map(([event, g]) => ({ event, from: x(g[0].n - 0.5), to: x(g.at(-1).n + 0.5) }))

  xAxis(f, x, { label: 'Matches played this season', format: d3.format('d') })
  yAxis(f, y, { label: 'Points added per match (EPA)' }).select('.axis-label').attr('y', -16)
  const strips = f.g.append('g')
  strips.selectAll('rect').data(events).join('rect').attr('x', (d) => d.from).attr('width', (d) => d.to - d.from).attr('height', f.h).attr('fill', (d, i) => (i % 2 ? 'none' : C.faint))
  strips.selectAll('text').data(events).join('text').attr('class', 'strong').attr('x', (d) => d.from + 8).attr('y', 18).style('font-size', small ? '11px' : '13px')
    .text((d) => (small ? d.event.replace(' Regional', '') : d.event))
  strips.lower()
  f.g.append('path').attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 2.5).attr('stroke-linejoin', 'round').attr('d', d3.line((d) => x(d.n), (d) => y(d.value))(rows))

  // a note sits above a high point and below a low one, and stays inside the plot
  const notes = rows.filter((d) => d.note).map((d) => {
    const near = rows.slice(Math.max(0, d.n - 4), d.n + 3), under = d.value <= d3.min(near, (q) => q.value), right = x(d.n) > f.w * 0.6
    const lines = d.note.split('; ').flatMap((note) => note.split(': ').flatMap((part, i) => (small ? part.replace(/ (?=down|up)/, '|') : part).split('|').map((text) => ({ text, bold: !i, x: right ? 4 : -4 }))))
    return { ...d, lines, under, right }
  })
  const g = f.g.append('g').style('pointer-events', 'none').selectAll('g').data(notes).join('g').attr('transform', (d) => `translate(${x(d.n)},${y(d.value)})`)
  g.append('line').attr('y1', (d) => (d.under ? 6 : -6)).attr('y2', (d) => (d.under ? 26 : -26)).attr('stroke', C.ink2)
  g.append('circle').attr('r', 5).attr('fill', C.s2).attr('stroke', C.surface).attr('stroke-width', 2)
  g.append('text').attr('text-anchor', (d) => (d.right ? 'end' : 'start')).attr('y', (d) => (d.under ? 40 : -32 - 15 * (d.lines.length - 1)))
    .selectAll('tspan').data((d) => d.lines).join('tspan').attr('x', (t) => t.x).attr('dy', (t, i) => (i ? 15 : 0))
    .style('font-size', '12px').style('font-weight', (t) => (t.bold ? 650 : 400)).text((t) => t.text)
  crosshair(f, { xs: rows.map((d) => d.n), x, dots: (n) => [{ y: y(rows[n - 1].value), color: C.s1 }] },
    (n) => ({ title: `Match ${n}: ${rows[n - 1].event} ${rows[n - 1].match}`, rows: [['Points per match (EPA)', fmt.one(rows[n - 1].value), C.s1], ...(rows[n - 1].note ? [['Note', rows[n - 1].note]] : [])] }))
}

export function takeaway(rows) {
  const a = rows[0], z = rows.at(-1), total = z.value - a.value
  // an event starts from the rating the team brought to it
  const steps = [...d3.group(rows, (d) => d.event)].map(([event, g]) => ({ event, gain: g.at(-1).value - (rows[g[0].n - 2] ?? a).value }))
  const best = d3.greatest(steps, (d) => d.gain)
  return `The rating went from ${fmt.one(a.value)} after the first match to ${fmt.one(z.value)} after the last (${fmt.signed(total)}). The biggest gain came at ${best.event}: ${fmt.signed(best.gain)} points.`
}
