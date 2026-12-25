import { d3, frame, legend, tip, inkOn, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2020-25',
  title: 'What happens to 100 shots?',
  question: 'Out of 100 power cells shot, how many go into each hole and how many miss?',
  form: 'Segmented bar',
  family: 'composition',
  data: 'scouting_6328_ctnct.csv',
  scope: 'Northern Connecticut 2020 (week 1), all shots of 38 robots in 76 qualification matches',
  shape: '[{ phase, shots, parts: [{ name, count, share }] }] whole match first, then auto and teleop',
  read: 'Each bar is 100 percent of the shots. The big bar is the whole match, the thin ones are its two parts. The outer port is the hexagon high on the wall, the inner port is the small round hole behind it, and the bottom port is a low slot. Counted by scouts; inner and outer are hard to tell apart from the stands, so together they are safer than each alone. Shares are rounded to whole numbers.',
  adapt: 'Put the possible results of any action in PARTS: climb levels, pickups, cycles.',
}

const PARTS = {
  'Outer port': { columns: ['outer'], color: C.s1 },
  'Inner port': { columns: ['inner'], color: C.s2 },
  'Bottom port': { columns: ['bottom'], color: C.s4 },
  'Missed': { columns: ['missed_high', 'missed_bottom'], color: C.muted },
}
const PHASES = { 'Whole match': ['auto', 'tele'], 'Auto': ['auto'], 'Teleop': ['tele'] }

export function prepare({ scouting_6328_ctnct }) {
  return Object.entries(PHASES).map(([phase, prefixes]) => {
    const total = (columns) => d3.sum(prefixes.flatMap((p) => columns.map((c) => d3.sum(scouting_6328_ctnct, (r) => r[`${p}_${c}`]))))
    const counts = Object.entries(PARTS).map(([name, { columns }]) => ({ name, count: total(columns) }))
    const shots = d3.sum(counts, (p) => p.count)
    return { phase, shots, parts: counts.map((p) => ({ ...p, share: p.count / shots })) }
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 312, margin: { top: 28, left: 2, right: 2, bottom: 6 } })
  const x = d3.scaleLinear([0, 1], [0, f.w]), heights = [96, 34, 34], tops = [0, 146, 230]

  legend(f, rows[0].parts.map((p) => ({ label: p.name, color: PARTS[p.name].color })))
  const cells = rows.flatMap((d, i) => {
    let at = 0
    return d.parts.map((p) => { const c = { ...p, phase: d.phase, shots: d.shots, big: i === 0, top: tops[i], height: heights[i], from: at }; at += p.share; return c })
  })
  const width = (c) => Math.max(0, x(c.share) - 2), color = (c) => PARTS[c.name].color
  const bars = f.g.append('g').selectAll('text').data(rows).join('text').attr('y', (d, i) => tops[i] - 9).style('font-size', '12px')
  bars.append('tspan').style('font-weight', 650).text((d) => d.phase)
  bars.append('tspan').attr('dx', 8).attr('fill', C.ink2).text((d) => `${fmt.int(d.shots)} shots`)
  const marks = f.g.append('g').selectAll('rect').data(cells).join('rect').attr('x', (c) => x(c.from)).attr('y', (c) => c.top).attr('width', width)
    .attr('height', (c) => c.height).attr('rx', 2).attr('fill', color)

  const label = f.g.append('g').style('pointer-events', 'none').selectAll('text').data(cells.filter((c) => width(c) > 18)).join('text').attr('text-anchor', 'middle')
    .attr('x', (c) => x(c.from) + width(c) / 2).attr('y', (c) => c.top + c.height / 2 + (c.big ? 4 : 5)).style('fill', (c) => inkOn(color(c)))
  label.append('tspan').style('font-weight', 650).style('font-size', (c) => (c.big ? (width(c) > 40 ? '26px' : '17px') : '13px')).text((c) => fmt.int(c.share * 100))
  label.filter((c) => c.big && width(c) > 76).append('tspan').attr('x', (c) => x(c.from) + width(c) / 2).attr('dy', 20).style('font-size', '12px')
    .text((c) => c.name.toLowerCase())
  tip(marks, (c) => ({ title: `${c.phase}: ${c.name.toLowerCase()}`, rows: [['Share', fmt.pct1(c.share), color(c)], ['Shots', `${fmt.int(c.count)} of ${fmt.int(c.shots)}`]] }))
}

export function takeaway(rows) {
  const share = (phase, name) => rows.find((d) => d.phase === phase).parts.find((p) => p.name === name).share
  const high = (phase) => share(phase, 'Outer port') + share(phase, 'Inner port')
  return `${fmt.int(high('Whole match') * 100)} of 100 shots go into the high ports, only ${fmt.int(share('Whole match', 'Inner port') * 100)} of them into the inner one, ` +
    `and ${fmt.int(share('Whole match', 'Missed') * 100)} miss. ` +
    `In auto ${fmt.int(share('Auto', 'Missed') * 100)} of 100 miss, in teleop ${fmt.int(share('Teleop', 'Missed') * 100)}.`
}
