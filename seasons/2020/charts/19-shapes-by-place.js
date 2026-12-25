import { d3, frame, xAxis, yAxis, labelPoints, tip, cat, C, fmt } from '../../../lib/vault.js'
import { summarise, sortBy } from '../../../lib/data.js'
import { median } from '../../../lib/stats.js'

export const meta = {
  id: '2020-19',
  title: 'Do robots miss more from far away?',
  question: 'Is a robot that shoots from the far side of the field less accurate than one at the wall?',
  form: 'Scatter with shapes',
  family: 'relationship',
  data: 'scouting_6328_chezy2021.csv',
  scope: 'Chezy Champs, off-season event in October 2021, matches in which a robot shot from one place only',
  shape: '[{ team, place, matches, total, scored, shots, accuracy, near }] one row per robot and shooting place',
  read: 'Each mark is one robot at one shooting place, so a robot that moved between matches can appear twice. The shape and the colour both show the place: against the wall under the port, the near half of the field, or the far half. A thin line joins the far mark of a robot to its own near mark: if it goes up towards the triangle, that robot did better from far away. Only teleop shots count, and only marks with 10 shots or more; far marks come from 1 to 5 matches each. Low marks are not named. Counted by scouts.',
  adapt: 'Use any yes/no columns that put a robot into two or three groups. Change PLACES.',
}

const PLACES = { shot_from_wall: 'At the wall', shot_from_near_side: 'Near half', shot_from_far_side: 'Far half' }
const NAMES = Object.values(PLACES)
const SHAPES = d3.scaleOrdinal(NAMES, [d3.symbolSquare, d3.symbolCircle, d3.symbolTriangle])
const MIN_SHOTS = 10

export function prepare({ scouting_6328_chezy2021 }) {
  const single = scouting_6328_chezy2021.flatMap((r) => {
    const places = Object.keys(PLACES).filter((p) => r[p])
    return places.length === 1 ? [{ ...r, place: PLACES[places[0]], tries: r.tele_cells + r.tele_missed_bottom + r.tele_missed_high }] : []
  })
  const rows = summarise(single, ['team', 'place'], {
    matches: (g) => g.length, total: (g) => d3.sum(g, (r) => r.tries), scored: (g) => d3.sum(g, (r) => r.tele_cells),
  }).filter((d) => d.total >= MIN_SHOTS).map((d) => ({ ...d, shots: d.total / d.matches, accuracy: d.scored / d.total }))
  const middle = median(rows.map((d) => d.accuracy))
  // near: how the same robot did from the near half, to compare it with itself
  const near = new Map(rows.filter((d) => d.place === 'Near half').map((d) => [d.team, { shots: d.shots, accuracy: d.accuracy }]))
  return sortBy(rows, 'accuracy', 'desc').map((d) => ({ ...d, near: d.place === 'Far half' ? near.get(d.team) : undefined,
    team: d.accuracy >= middle ? d.team : 'Another robot' }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 430, margin: { top: 28, right: 24 } }), color = cat(NAMES), small = f.w < 500
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.shots)], [0, f.w]).nice(), y = d3.scaleLinear([0, 1.05], [f.h, 0])
  const symbol = (place, size) => d3.symbol(SHAPES(place), size)()

  const key = f.head.append('div').attr('class', 'vc-legend').selectAll('span').data(NAMES).join('span')
  key.append('svg').attr('width', 14).attr('height', 14).append('path').attr('transform', 'translate(7,8)').attr('d', (p) => symbol(p, 80)).attr('fill', color)
  key.append('em').style('font-style', 'normal').text((p) => p)
  const same = f.head.select('.vc-legend').append('span')
  same.append('i').attr('class', 'line').style('--k', C.ink2)
  same.append('em').style('font-style', 'normal').text('same robot')
  xAxis(f, x, { label: 'Teleop shots per match' })
  yAxis(f, y, { label: 'Share of shots scored', format: fmt.pct, ticks: 5 })

  const px = (d) => x(d.shots), py = (d) => y(d.accuracy)
  f.g.append('g').selectAll('line').data(rows.filter((d) => d.near)).join('line').attr('x1', px).attr('y1', py).attr('x2', (d) => px(d.near)).attr('y2', (d) => py(d.near))
    .attr('stroke', C.ink2).attr('stroke-width', 1.2)
  const order = d3.sort(rows, (d) => -rows.filter((q) => q.place === d.place).length)   // small groups last, so they stay visible on top
  const marks = f.g.append('g').selectAll('path').data(order).join('path').attr('transform', (d) => `translate(${px(d)},${py(d)})`)
    .attr('d', (d) => symbol(d.place, small ? 70 : 110)).attr('fill', (d) => color(d.place)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  const best = d3.sort(rows.filter((d) => d.team > 0), (d) => d.place !== 'Far half', (d) => -d.shots)
  const named = [...d3.group(best, (d) => d.team).values()].map(([first]) => first)   // each robot is named once
  labelPoints(f, named, { x: px, y: py, r: 7, text: (d) => d.team, max: small ? 6 : 8, avoid: rows })
  tip(marks, (d) => ({
    title: d.team > 0 ? `Team ${d.team}` : d.team,
    rows: [['Place', d.place, color(d.place)], ['Accuracy', fmt.pct(d.accuracy)], ['Shots per match', fmt.one(d.shots)], ['Matches', d.matches]],
  }))
}

export function takeaway(rows) {
  const rate = (place) => { const g = rows.filter((d) => d.place === place); return d3.sum(g, (d) => d.scored) / d3.sum(g, (d) => d.total) }
  const near = rate('Near half'), far = rate('Far half')
  const both = rows.filter((d) => d.near), better = both.filter((d) => d.accuracy > d.near.accuracy).length
  return `${far > near ? 'No' : 'Yes'}: ${fmt.pct(far)} of the shots from the far half went in, against ${fmt.pct(near)} from the near half. ` +
    `Good robots may choose the far shot, so compare each robot with itself: ${better} of the ${both.length} that used both halves scored a larger share from far away.`
}
