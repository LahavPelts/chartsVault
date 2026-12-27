import { d3, frame, xAxis, yAxis, labelPoints, legend, tip, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2026-18',
  title: 'Which robots have no close rival?',
  question: 'Who is unusual in auto and teleop, and do those robots play in the playoffs?',
  form: 'Voronoi scatter',
  family: 'relationship',
  data: 'teams.csv',
  scope: 'Archimedes division 2026, all 75 robots at the end of the event',
  shape: '[{ team, name, auto, teleop, picked, rival, gap }] one row per robot, most room first; rival is the closest robot, gap the distance to it in widths of the map',
  read: 'Right means more points in auto, up means more points in teleop. Both are EPA, a rating that says how many points a robot adds per match, calculated from official scores. Each robot owns the part of the map that is closer to it than to any other robot. A dot with much empty space around it has no close rival. In the crowd the cells are tiny, because many robots are alike and one can replace another. Cells at the edge run on to the frame, so there look at the distance to the next dot and not at the size of the cell. The line between two dots joins the robot with the most room to its closest rival. Point anywhere: the owner of that place answers.',
  adapt: 'Works for any two numbers per robot. Set EVENT; only events with pick data have colours.',
}

const EVENT = '2026arc', NAMED = 7, SIZE = [680, 420], LONERS = 10   // distances are measured on a map of this shape, so a phone gives the same order

const limits = (rows, key) => { const [a, b] = d3.extent(rows, (d) => d[key]), room = (b - a) * 0.06; return [Math.min(0, a), b + room] }
const cells = (rows, w, h) => {
  const x = d3.scaleLinear(limits(rows, 'auto'), [0, w]), y = d3.scaleLinear(limits(rows, 'teleop'), [h, 0])
  return { x, y, map: d3.Delaunay.from(rows, (d) => x(d.auto), (d) => y(d.teleop)).voronoi([0, 0, w, h]) }
}

export function prepare({ teams }) {
  const rows = teams.filter((t) => t.event === EVENT).map((t) => ({ team: t.team, name: t.name, auto: t.auto_epa, teleop: t.teleop_epa, picked: t.pick !== null }))
  const { x, y } = cells(rows, ...SIZE), far = (a, b) => Math.hypot(x(a.auto) - x(b.auto), y(a.teleop) - y(b.teleop)) / SIZE[0]
  return d3.sort(rows.map((d) => { const rival = d3.least(rows.filter((o) => o !== d), (o) => far(d, o)); return { ...d, rival: rival.team, gap: far(d, rival) } }), (d) => -d.gap)
}

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 500, f = frame(el, { height: wide ? 500 : 420, margin: { top: 26, right: 10 } }), { x, y, map } = cells(rows, f.w, f.h)
  legend(f, [{ label: 'On a playoff alliance', color: C.s1, shape: 'dot' }, { label: 'Not picked', color: C.muted, shape: 'dot' }])
  xAxis(f, x, { label: 'Points per match in auto (EPA)' })
  yAxis(f, y, { label: 'Points per match in teleop (EPA)', grid: false })

  const marks = f.g.append('g').selectAll('path').data(rows).join('path').attr('d', (d, i) => map.renderCell(i))
    .attr('fill', (d) => (d.picked ? C.s1 : C.faint)).attr('fill-opacity', (d) => (d.picked ? 0.3 : 1)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  const px = (d) => x(d.auto), py = (d) => y(d.teleop)
  f.g.append('g').style('pointer-events', 'none').selectAll('circle').data(rows).join('circle').attr('cx', px).attr('cy', py).attr('r', wide ? 4 : 3)
    .attr('fill', (d) => (d.picked ? C.s1 : C.muted)).attr('stroke', C.surface)
  const alone = rows[0], rival = rows.find((d) => d.team === alone.rival)
  f.g.append('line').attr('x1', px(alone)).attr('y1', py(alone)).attr('x2', px(rival)).attr('y2', py(rival)).attr('stroke', C.ink).attr('stroke-width', 1.5).style('pointer-events', 'none')
  const path = d3.range(0.1, 1, 0.1).map((t) => ({ auto: alone.auto + t * (rival.auto - alone.auto), teleop: alone.teleop + t * (rival.teleop - alone.teleop) }))   // keeps names off the line
  const named = new Set([alone, rival, ...rows.filter((d) => d.picked).slice(0, wide ? NAMED : 4)])
  labelPoints(f, [...named], { x: px, y: py, r: 4, text: (d) => d.team, avoid: [...rows, ...path], size: 12, cls: 'strong' })
  tip(marks, (d) => ({ title: `${d.team} ${d.name}`,
    rows: [['Auto', fmt.one(d.auto)], ['Teleop', fmt.one(d.teleop)], ['Closest robot', d.rival], ['Playoffs', d.picked ? 'on an alliance' : 'not picked']] }), { focus: false })
}

export function takeaway(rows) {
  const [a] = rows, b = rows.find((d) => d.team === a.rival), loners = rows.slice(0, LONERS)
  const apart = (key) => `${fmt.int(Math.abs(b[key] - a[key]))} points ${b[key] > a[key] ? 'more' : 'less'} in ${key}`
  return `${a.team} has the most room around it: even its closest rival, ${b.team}, scores ${apart('auto')} and ${apart('teleop')}. ` +
    `${loners.filter((d) => d.picked).length} of the ${LONERS} robots with the most room made a playoff alliance, against ${fmt.pct(rows.filter((d) => d.picked).length / rows.length)} of the whole field.`
}
