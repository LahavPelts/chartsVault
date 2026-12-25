import { d3, frame, legend, labelPoints, nearest, C, fmt } from '../../../lib/vault.js'
import { summarise } from '../../../lib/data.js'
import { correlation, linearFit, mean } from '../../../lib/stats.js'

export const meta = {
  id: '2023-17',
  title: 'Does strong auto mean strong teleop at every level?',
  question: 'Is the link between auto and teleop scoring the same at two regionals and at the Championship?',
  form: 'Small-multiple scatter',
  family: 'relationship',
  data: 'scouting_wildstang.csv',
  scope: 'Midwest Regional, Seven Rivers Regional and Archimedes division 2023, every robot',
  shape: '[{ event, team, matches, auto, teleop }] one row per robot per event, averages per match',
  read: 'Every dot is one robot at one event. All panels use the same axes, so you can compare them directly. The line shows the trend. r says how tightly the dots follow it: 0 is no pattern, 1 is a perfect line. Points are for cones and cubes, counted by scouts.',
  adapt: 'Put your events in EVENTS and the team you want to follow in FOLLOW.',
}

const EVENTS = { '2023ilch': 'Midwest, week 2', '2023wila': 'Seven Rivers, week 5', '2023arc': 'Archimedes, Championship' }
const FOLLOW = 111

export function prepare({ scouting_wildstang }) {
  return summarise(scouting_wildstang.filter((r) => EVENTS[r.event]), ['event', 'team'], {
    matches: (g) => g.length,
    auto: (g) => mean(g.map((r) => r.auto_piece_points)),
    teleop: (g) => mean(g.map((r) => r.tele_piece_points)),
  }).map((d) => ({ ...d, event: EVENTS[d.event] }))
}

export function draw(el, rows) {
  const events = [...new Set(rows.map((d) => d.event))], stacked = (el.clientWidth || 720) < 560
  const f = frame(el, { height: stacked ? events.length * 235 + 46 : 386, margin: { top: 64, left: 40, right: 12 } })
  const gap = stacked ? 66 : 22, n = events.length
  const pw = stacked ? f.w : (f.w - gap * (n - 1)) / n, ph = stacked ? (f.h - gap * (n - 1)) / n : f.h
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.auto)], [0, pw]).nice(), y = d3.scaleLinear([0, d3.max(rows, (d) => d.teleop)], [ph, 0]).nice()

  legend(f, [{ label: `Team ${FOLLOW}`, color: C.s2, shape: 'dot' }, { label: 'Other robots', color: C.s1, shape: 'dot' }, { label: 'Trend', color: C.ink2, shape: 'line' }])
  events.forEach((event, i) => {
    const list = rows.filter((d) => d.event === event), fit = linearFit(list.map((d) => d.auto), list.map((d) => d.teleop))
    const g = f.g.append('g').attr('transform', stacked ? `translate(0,${i * (ph + gap)})` : `translate(${i * (pw + gap)},0)`)
    // each panel is a small frame of its own, so the helpers work inside it
    const p = { ...f, g, w: pw, h: ph, margin: { top: 0, right: 0, bottom: 0, left: 0 } }
    const axis = (make, size, move) => g.append('g').attr('class', 'axis').attr('transform', move).call(make.tickSizeOuter(0).tickSizeInner(-size).tickPadding(7))
      .call((a) => a.select('.domain').remove())
    axis(d3.axisBottom(x).ticks(4), ph, `translate(0,${ph})`)
    axis(d3.axisLeft(y).ticks(4).tickFormat(!stacked && i ? () => '' : null), pw, 'translate(0,0)')
    g.append('text').attr('class', 'strong').attr('y', -26).text(event)
    g.append('text').attr('class', 'soft').attr('y', -10).text(`r = ${fmt.two(correlation(list.map((d) => d.auto), list.map((d) => d.teleop)))}, ${list.length} robots`)

    const ends = d3.extent(list, (d) => d.auto), px = (d) => x(d.auto), py = (d) => y(d.teleop)
    g.append('line').attr('x1', x(ends[0])).attr('x2', x(ends[1])).attr('y1', y(fit.predict(ends[0]))).attr('y2', y(fit.predict(ends[1]))).attr('stroke', C.ink2)
      .attr('stroke-width', 2)
    g.append('g').selectAll('circle').data(d3.sort(list, (d) => d.team === FOLLOW)).join('circle').attr('cx', px).attr('cy', py)
      .attr('r', (d) => (d.team === FOLLOW ? 6 : 4)).attr('fill', (d) => (d.team === FOLLOW ? C.s2 : C.s1)).attr('stroke', C.surface).attr('stroke-width', 1)
    const best = d3.greatest(list, (d) => d.auto + d.teleop)
    labelPoints(p, list.filter((d) => d.team === FOLLOW || d === best), { x: px, y: py, r: 5, text: (d) => d.team, avoid: list })
    nearest(p, list, { x: px, y: py, r: 4, reach: 24 },
      (d) => ({ title: `Team ${d.team}`, rows: [['Auto', fmt.one(d.auto)], ['Teleop', fmt.one(d.teleop)], ['Matches', d.matches]] }))
  })
  f.g.append('text').attr('class', 'soft').attr('x', f.w).attr('y', f.h + 34).attr('text-anchor', 'end').text('Auto piece points per match')
  f.g.append('text').attr('class', 'soft').attr('x', -f.margin.left + 2).attr('y', -48).text('Teleop piece points per match')
}

export function takeaway(rows) {
  const fits = [...new Set(rows.map((d) => d.event))].map((event) => {
    const list = rows.filter((d) => d.event === event), a = list.map((d) => d.auto), t = list.map((d) => d.teleop)
    return { event, r: correlation(a, t), slope: linearFit(a, t).slope }
  })
  const [low, high] = d3.extent(fits, (d) => d.r), slope = d3.mean(fits, (d) => d.slope)
  return `${low > 0.6 ? 'Yes, at every level' : 'Not equally at every level'}: r is between ${fmt.two(low)} and ${fmt.two(high)}. A robot with one more auto point usually has about ${fmt.one(slope)} more in teleop, so auto is a good first filter.`
}
