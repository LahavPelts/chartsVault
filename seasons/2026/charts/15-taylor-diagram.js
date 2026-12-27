import { d3, frame, labelPoints, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, summarise } from '../../../lib/data.js'
import { mean, sum, sd, correlation } from '../../../lib/stats.js'

export const meta = {
  id: '2026-15',
  title: 'Are three scouting crews better than one?',
  question: 'How close does each crew come to the official fuel count, alone and averaged with the others?',
  form: 'Taylor diagram',
  family: 'quality',
  data: ['scouting_4061.csv', 'scouting_997.csv', 'scouting_4089.csv', 'matches.csv'],
  scope: 'Pacific Northwest championship 2026, qualification alliances that all three crews scouted in full',
  shape: '[{ name, crews, correlation, spread, error, bias, alliances, officialSpread }] one row per crew or average of crews; spread 1 is the official spread',
  read: 'Three teams scouted the same event, each on its own. Read the picture in three steps. 1. Angle: the lower a dot, the better the crew agrees with the official count on which alliances did well (correlation, 1 is perfect). 2. Distance from the bottom left corner: how much the crew’s numbers vary. On the dashed curve they vary exactly as much as the official ones. 3. Distance from the official dot: the error that is left, in fuel, after a crew’s average has been set right. Closer is better. This matters because all three crews counted too low, by different amounts: a steady shortfall does not show in the picture, only in the tooltip.',
  adapt: 'List your crews in CREWS, each with a function that returns the fuel of one robot. It works for any two sources that should agree with an official number.',
}

const EVENT = '2026pncmp', FUEL = ['auto_fuel', 'transition_fuel', 'first_shift_fuel', 'second_shift_fuel', 'endgame_fuel']
const CREWS = { A: 'scouting_4061', B: 'scouting_997', C: 'scouting_4089' }
const GROUPS = ['A', 'B', 'C', 'AB', 'AC', 'BC', 'ABC'], COLORS = [C.s1, C.s3, C.s2], WORST = 0.5, REACH = 1.4   // lowest correlation and largest spread drawn

function crewTotals(sheet, official) {
  const robots = summarise(sheet.filter((r) => r.event === EVENT && r.auto_fuel !== null && r.tele_fuel !== null), ['match', 'alliance', 'team'], { fuel: (g) => mean(g.map((r) => r.auto_fuel + r.tele_fuel)) })
  return new Map([...groupBy(robots, (r) => r.match + r.alliance)].flatMap(([key, g]) => {
    const three = g.filter((r) => official.get(key)?.teams.includes(r.team))
    return three.length === 3 ? [[key, sum(three.map((r) => r.fuel))]] : []
  }))
}

export function prepare(files) {
  const official = new Map(files.matches.filter((m) => m.event === EVENT && m.level === 'qm').map((m) => [m.match + m.alliance, { teams: [m.team1, m.team2, m.team3], fuel: sum(FUEL.map((k) => m[k])) }]))
  const totals = Object.fromEntries(Object.entries(CREWS).map(([crew, file]) => [crew, crewTotals(files[file], official)]))
  const keys = [...official.keys()].filter((k) => Object.values(totals).every((t) => t.has(k))), truth = keys.map((k) => official.get(k).fuel)
  return GROUPS.map((group) => {
    const guess = keys.map((k) => mean([...group].map((crew) => totals[crew].get(k)))), r = correlation(guess, truth), s = sd(guess) / sd(truth)
    return {
      name: group.length === 1 ? `Crew ${group}` : group.length === 3 ? 'All three' : [...group].join(' + '), crews: group.length, correlation: r, spread: s,
      error: sd(truth) * Math.sqrt(1 + s * s - 2 * s * r), bias: mean(guess) / mean(truth), alliances: keys.length, officialSpread: sd(truth),
    }
  })
}

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 500, margin = { top: 30, right: 40, bottom: 46, left: 14 }, open = Math.acos(WORST)
  const R = Math.min((el.clientWidth || 720) - margin.left - margin.right, 600), f = frame(el, { height: R * Math.sin(open) + margin.top + margin.bottom, margin })
  const at = (angle, radius) => [(R * radius * Math.cos(angle)) / REACH, f.h - (R * radius * Math.sin(angle)) / REACH]
  const arc = (radius) => d3.line()(d3.range(0, 61).map((i) => at((open * i) / 60, radius)))
  legend(f, [{ label: 'One crew', color: COLORS[0], shape: 'dot' }, { label: 'Average of two crews', color: COLORS[1], shape: 'dot' }, { label: 'Average of three', color: COLORS[2], shape: 'dot' }, { label: 'Official count', color: C.ink, shape: 'dot' }])

  const grid = f.g.append('g').attr('fill', 'none').attr('stroke', C.grid)
  const write = (list, cls, anchor) => f.g.append('g').selectAll('text').data(list).join('text').attr('class', cls).attr('text-anchor', anchor).attr('x', (d) => d.x)
    .attr('y', (d) => d.y).text((d) => d.text)
  const angles = (wide ? [1, 0.99, 0.95, 0.9, 0.8, 0.7, 0.6, 0.5] : [1, 0.95, 0.9, 0.8, 0.7, 0.5]).map((r) => ({ r, a: Math.acos(r) }))
  grid.selectAll('line').data(angles).join('line').attr('x1', 0).attr('y1', f.h).attr('x2', (d) => at(d.a, REACH)[0]).attr('y2', (d) => at(d.a, REACH)[1])
  grid.append('path').attr('d', arc(REACH)).attr('stroke', C.axis)
  grid.append('path').attr('d', arc(0.5))
  f.g.append('path').attr('class', 'ref').attr('d', arc(1))
  write(angles.map(({ r, a }) => { const [x, y] = at(a, REACH); return { x: x + 7 * Math.cos(a), y: y + 4 - 9 * Math.sin(a), text: r } }), 'soft', 'start')
  write([{ x: at(open, REACH)[0] + 26, y: at(open, REACH)[1] - 9, text: wide ? 'Correlation with the official count' : 'Correlation' }], 'soft', 'start')
  write([0.5, 1, REACH].map((s) => ({ x: at(0, s)[0], y: f.h + 17, text: s })), 'soft', 'middle')
  write([{ x: at(0, REACH)[0], y: f.h + 35, text: 'Spread of the numbers (1 = same as official)' }], 'soft', 'end')

  write([{ x: at(open, 1)[0] - 6, y: at(open, 1)[1] - 6, text: wide ? 'varies as much as the official count' : 'same as official' }], 'soft halo', 'middle')

  // circles around the official dot show the error that is left, cut off at the edge of the diagram
  const rings = [30, 60, 90].map((error) => ({ error, r: error / rows[0].officialSpread })), inside = ([x, y]) => y >= -1e-9 && Math.hypot(x, y) <= REACH && Math.atan2(y, x) <= open
  const ring = (r) => d3.range(0, 181).map((i) => [1 + r * Math.cos((i * Math.PI) / 180), r * Math.sin((i * Math.PI) / 180)]), px = ([x, y]) => [(R * x) / REACH, f.h - (R * y) / REACH]
  f.g.append('g').attr('fill', 'none').attr('stroke', C.muted).selectAll('path').data(rings).join('path')
    .attr('d', (d) => d3.line().defined(inside).x((p) => px(p)[0]).y((p) => px(p)[1])(ring(d.r)))
  write(rings.map((d) => { const [x, y] = px(ring(d.r)[d.error === 30 ? 48 : 128]); return { x, y: y + 4, text: wide ? `${d.error} fuel of error` : d.error } }), 'soft halo', 'middle')

  const [ox, oy] = at(0, 1), dx = (d) => at(Math.acos(d.correlation), d.spread)[0], dy = (d) => at(Math.acos(d.correlation), d.spread)[1], best = d3.least(rows, (d) => d.error)
  f.g.append('line').attr('x1', ox).attr('y1', oy).attr('x2', dx(best)).attr('y2', dy(best)).attr('stroke', C.ink).attr('stroke-width', 1.5)
  f.g.append('circle').attr('cx', ox).attr('cy', oy).attr('r', 7).attr('fill', C.ink)
  const marks = f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', dx).attr('cy', dy).attr('r', wide ? 7 : 5.5).attr('fill', (d) => COLORS[d.crews - 1])
    .attr('stroke', C.surface).attr('stroke-width', 1.5)
  labelPoints(f, d3.sort(rows, (d) => (d === best ? 0 : d.crews)), { x: dx, y: dy, r: 7, text: (d) => d.name, max: wide ? 7 : 4, size: wide ? 12 : 11, cls: 'strong' })
  tip(marks, (d) => ({ title: d.name,
    rows: [['Correlation', fmt.two(d.correlation)], ['Spread, official = 1', fmt.two(d.spread)], ['Error left after correcting the average', `${fmt.int(d.error)} fuel`], ['Counted of all fuel', fmt.pct(d.bias)], ['Alliances', d.alliances]] }))
}

export function takeaway(rows) {
  const best = d3.least(rows, (d) => d.error), single = d3.least(rows.filter((d) => d.crews === 1), (d) => d.error)
  if (best === single) return `${best.name} alone comes closest, with ${fmt.int(best.error)} fuel of error left per alliance after correcting its average. Averaging it with other crews does not help.`
  return `Even when its average is set right, the best single crew misses by about ${fmt.int(single.error)} fuel per alliance. ` +
    `Averaging ${best.crews === 2 ? 'two' : 'all three'} crews brings that down to ${fmt.int(best.error)}, because their mistakes partly cancel out.`
}
