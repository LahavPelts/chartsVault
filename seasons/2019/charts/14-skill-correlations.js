import { d3, frame, rampLegend, tip, diverge, inkOn, roomFor, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { correlation, mean } from '../../../lib/stats.js'

export const meta = {
  id: '2019-14',
  title: 'Which skills come in the same robot?',
  question: 'If a robot is good at one thing, what else is it usually good at?',
  form: 'Correlation heat map',
  family: 'relationship',
  data: 'scouting_4611_ohcl.csv',
  scope: 'Buckeye Regional 2019, averages of all 60 robots over 90 qualification matches',
  shape: '[{ a, b, r, robots }] one row per pair of skills',
  read: 'The number is the correlation: +1 means two skills always rise together, 0 means they have nothing to do with each other, −1 means one falls when the other rises. Green pairs live in the same robot, orange pairs in different robots. Opening points are for leaving the start platform. Pieces on the rocket or in the first 15 seconds are also counted as cargo or hatch panels, so those pairs rise together partly by definition. With 60 robots, anything between −0.25 and +0.25 can be luck.',
  adapt: 'List your own columns in SKILLS as [name, value for one match]. Eight or nine skills still fit on a phone.',
}

const CLIMB = [0, 3, 6, 12], LEAVE = 3
const placed = (r, test) => d3.sum(Object.keys(r).filter((k) => /^(ss|tele)_/.test(k) && test.test(k)), (k) => r[k])
const SKILLS = {
  'Cargo': (r) => placed(r, /cargo/),
  'Floor cargo pickup': (r) => r.ground_cargo,
  'Pieces in first 15 s': (r) => placed(r, /^ss/),
  'Middle, high rocket': (r) => placed(r, /mid|high/),
  'Hatch panels': (r) => placed(r, /hatch/),
  'Climbing': (r) => CLIMB[r.climb_level],
  'Opening points': (r) => (r.crossed_line ? LEAVE * r.start_level : 0),
  'Playing defense': (r) => r.defended,
}

export function prepare({ scouting_4611_ohcl }) {
  const robots = [...groupBy(scouting_4611_ohcl.filter((r) => r.showed_up), 'team').values()], names = Object.keys(SKILLS)
  const average = Object.fromEntries(names.map((n) => [n, robots.map((g) => mean(g.map(SKILLS[n])))]))
  return names.flatMap((b, i) => names.slice(0, i).map((a) => ({ a, b, r: correlation(average[a], average[b]), robots: robots.length })))
}

const two = (r) => fmt.signed(r, 2)

export function draw(el, rows) {
  const across = [...new Set(rows.map((d) => d.a))], down = [...new Set(rows.map((d) => d.b))], narrow = el.clientWidth < 500
  const f = frame(el, { height: narrow ? 380 : 470, margin: { top: 6, left: roomFor([...across, ...down]), right: 6, bottom: narrow ? 96 : 36 } })
  const x = d3.scaleBand(across, [0, f.w]).padding(0.03), y = d3.scaleBand(down, [0, f.h]).padding(0.04), color = diverge([-1, 0, 1])
  rampLegend(f, color, { label: 'Correlation', format: (v) => fmt.signed(v, 0) || '0' })

  const cells = f.g.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.a)).attr('y', (d) => y(d.b)).attr('width', x.bandwidth())
    .attr('height', y.bandwidth()).attr('rx', 2).attr('fill', (d) => color(d.r))
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(rows).join('text').attr('x', (d) => x(d.a) + x.bandwidth() / 2)
    .attr('y', (d) => y(d.b) + y.bandwidth() / 2 + 4)
    .attr('text-anchor', 'middle').style('fill', (d) => inkOn(color(d.r))).style('font-size', narrow ? '9.5px' : '13px')
      .style('font-weight', (d) => (Math.abs(d.r) >= 0.4 ? 650 : 400)).text((d) => two(d.r))
  f.g.append('g').selectAll('text').data(down).join('text').attr('x', -9).attr('y', (n) => y(n) + y.bandwidth() / 2 + 4).attr('text-anchor', 'end').text((n) => n)
  const foot = f.g.append('g').selectAll('text').data(across).join('text')
  if (narrow) foot.attr('text-anchor', 'end').attr('transform', (n) => `translate(${x(n) + x.bandwidth() / 2 + 3},${f.h + 10})rotate(-48)`).text((n) => n)
  else foot.attr('text-anchor', 'middle').selectAll('tspan')
    .data((n) => { const w = n.split(' '), cut = Math.ceil(w.length / 2); return [w.slice(0, cut), w.slice(cut)].map((p, i) => ({ t: p.join(' '), x: x(n) + x.bandwidth() / 2, i })) })
    .join('tspan').attr('x', (d) => d.x).attr('y', (d) => f.h + 17 + d.i * 14).text((d) => d.t)
  tip(cells, (d) => ({ title: `${d.a} and ${d.b.toLowerCase()}`, rows: [['Correlation', two(d.r), color(d.r)], ['Robots', d.robots]] }))
}

export function takeaway(rows) {
  const most = d3.greatest(rows, (d) => d.r), least = d3.least(rows, (d) => d.r), pieces = rows.find((d) => d.a === 'Cargo' && d.b === 'Hatch panels')
  const start = `${most.a} and ${most.b.toLowerCase()} go together most (${two(most.r)}); ${least.a.toLowerCase()} and ${least.b.toLowerCase()} least (${two(least.r)}).`
  return pieces ? `${start} Cargo and hatch panels ${Math.abs(pieces.r) < 0.25 ? 'are almost unrelated' : pieces.r > 0 ? 'also rise together' : 'pull apart'} (${two(pieces.r)}).` : start
}
