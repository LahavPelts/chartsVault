import { d3, frame, xAxis, yAxis, legend, bar, tip, cat, C, inkOn, roomFor, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { sum } from '../../../lib/stats.js'

export const meta = {
  id: '2017-05',
  title: 'Teleop, auto or climbing: what carries each alliance?',
  question: 'Which playoff alliances are built on teleop, and which on the start and the end of the match?',
  form: 'Centred stacked bars',
  family: 'comparison',
  data: 'teams.csv',
  scope: 'Israel district event 1, 2017, the 8 playoff alliances of 3 robots',
  shape: '[{ alliance, robots, Auto, Teleop, Climb, total }] one row per alliance, in seed order',
  read: 'All bars are lined up where teleop starts. Auto points grow to the left of that line; teleop and then the climb grow to the right. The numbers add up the EPA of the three robots: the points each one adds to a match, estimated from official scores.',
  adapt: 'Put the part you want to compare exactly in the middle: only the parts that touch the line are easy to compare.',
}

const EVENT = '2017isde1'
const PARTS = { Auto: 'auto_epa', Teleop: 'teleop_epa', Climb: 'endgame_epa' }
const names = Object.keys(PARTS)

export function prepare({ teams }) {
  const picked = teams.filter((t) => t.event === EVENT && t.alliance !== null)
  return sortBy([...groupBy(picked, 'alliance')].map(([alliance, g]) => {
    const parts = Object.fromEntries(names.map((n) => [n, sum(g.map((t) => t[PARTS[n]]))]))
    return { alliance, robots: sortBy(g, 'pick').map((t) => t.team).join(', '), ...parts, total: sum(Object.values(parts)) }
  }), 'alliance')
}

export function draw(el, rows) {
  const label = (a) => `Alliance ${a}`, color = cat(names)
  const f = frame(el, { height: 30 + rows.length * 38 + 44, margin: { top: 28, left: roomFor(rows.map((d) => label(d.alliance))), right: 40 } })
  const x = d3.scaleLinear([-d3.max(rows, (d) => d.Auto), d3.max(rows, (d) => d.Teleop + d.Climb)], [0, f.w]).nice()
  const y = d3.scaleBand(rows.map((d) => d.alliance), [0, f.h]).padding(0.38), h = y.bandwidth()

  legend(f, names.map((n) => ({ label: n, color: color(n) })))
  xAxis(f, x, { label: 'Points per match, counted from the start of teleop', grid: true, format: (v) => fmt.int(Math.abs(v)) })
  yAxis(f, y, { format: label })

  const blocks = rows.flatMap((d) => [
    { ...d, part: 'Auto', from: -d.Auto, to: 0, end: 'left' }, { ...d, part: 'Teleop', from: 0, to: d.Teleop, end: 'right' }, { ...d, part: 'Climb', from: d.Teleop, to: d.Teleop + d.Climb, end: 'right' }])
  const marks = f.g.append('g').selectAll('path').data(blocks).join('path')
    .attr('d', (b) => bar(x(b.from) + 1, y(b.alliance), x(b.to) - x(b.from) - 2, h, b.end, b.part === 'Teleop' ? 0 : 3)).attr('fill', (b) => color(b.part))
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(blocks.filter((b) => x(b.to) - x(b.from) > 22)).join('text')
    .attr('x', (b) => x((b.from + b.to) / 2)).attr('y', (b) => y(b.alliance) + h / 2 + 4).attr('text-anchor', 'middle').style('fill', (b) => inkOn(color(b.part))).text((b) => fmt.int(b[b.part]))
  f.g.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', -8).attr('y2', f.h).attr('stroke', C.ink).attr('stroke-width', 1.5)
  f.g.append('text').attr('class', 'soft').attr('x', x(0)).attr('y', -13).attr('text-anchor', 'middle').text('Teleop starts')
  f.g.append('text').attr('class', 'soft').attr('x', f.w + 38).attr('y', -13).attr('text-anchor', 'end').text('Total')
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong').attr('x', f.w + 38).attr('y', (d) => y(d.alliance) + h / 2 + 4).attr('text-anchor', 'end').text((d) => fmt.int(d.total))
  tip(marks, (d) => ({ title: `Alliance ${d.alliance}: ${d.robots}`, rows: [...names.map((n) => [n, `${fmt.int(d[n])} (${fmt.pct(d[n] / d.total)})`, color(n)]), ['Total', fmt.int(d.total)]] }))
}

export function takeaway(rows) {
  const share = (d) => d.Teleop / d.total, most = d3.greatest(rows, share), least = d3.least(rows, share)
  const ends = 1 - share(least), lead = d3.greatest(rows, (d) => d.total)
  const strength = d3.greatest(names, (n) => lead[n] - d3.mean(rows, (d) => d[n]))
  return `Alliance ${most.alliance} gets ${fmt.pct(share(most))} of its points from teleop, while alliance ${least.alliance} gets ${fmt.pct(ends)} from auto and the climb together. The strongest, alliance ${lead.alliance}, stands out most in ${strength.toLowerCase()}: ${fmt.int(lead[strength])} points, when the average is ${fmt.int(d3.mean(rows, (d) => d[strength]))}.`
}
