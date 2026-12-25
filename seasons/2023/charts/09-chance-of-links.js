import { d3, frame, xAxis, yAxis, refLine, crosshair, cat, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'

export const meta = {
  id: '2023-09',
  title: 'What is the chance of making five links?',
  question: 'How often does an alliance reach each number of links, and how hard is the ranking point?',
  form: 'Exceedance curve',
  family: 'distribution',
  data: 'matches.csv',
  scope: 'Seven events before 11 April 2023 (four in Israel, three in the USA), 498 qualification and 108 playoff matches',
  shape: '[{ level, alliances, earned, chance: [1, 0.91, ...] }] one row per level; chance[5] is the share with at least 5 links, earned the share that got the ranking point',
  read: 'Pick a number of links on the bottom axis and read up to a dot: that is the share of alliances that made at least that many. The line can only go down, because every extra link is harder. Until 11 April, 5 links gave a ranking point in qualification, or 4 links if both alliances used the co-op grid in the middle. At the Championship it took one link more. Links are official; two playoff alliances have no link count and are left out.',
  adapt: 'Works for any count with a target: climbs, coral, auto pieces. Set TARGET to the number that gives a ranking point.',
}

const BEFORE_WEEK = 8   // week 8 is the Championship, where the rule was 6 links
const TARGET = 5, EASIER = 4, MOST = 9
const LEVELS = ['Playoffs', 'Qualification']

export function prepare({ matches }) {
  const known = matches.filter((m) => m.week < BEFORE_WEEK && m.links !== null), by = groupBy(known, (m) => LEVELS[+(m.level === 'qm')])
  return LEVELS.map((level) => { const g = by.get(level); return { level, alliances: g.length, earned: level === 'Playoffs' ? null : g.filter((m) => m.rp1).length / g.length, chance: d3.range(MOST + 1).map((n) => g.filter((m) => m.links >= n).length / g.length) } })
}

export function draw(el, rows) {
  const color = cat(LEVELS.toReversed()), f = frame(el, { height: 400, margin: { top: 30, left: 46, right: 14 } })
  const x = d3.scaleLinear([0, MOST], [0, f.w]), y = d3.scaleLinear([0, 1.06], [f.h, 0])
  const step = d3.line((p, n) => x(n), (p) => y(p)).curve(d3.curveStepBefore)   // between 4 and 5, "at least" already means 5

  xAxis(f, x, { label: 'Links made, or more', format: (n) => (n ? `${n}+` : '0'), ticks: MOST })
  yAxis(f, y, { label: 'Share of alliances', format: fmt.pct, values: d3.range(0, 1.01, 0.2) })
  const goal = refLine(f, { x: TARGET, scale: x })
  const note = goal.append('text').attr('x', x(TARGET) + 9).attr('y', 6).attr('class', 'halo')
  note.append('tspan').style('font-weight', 650).style('font-size', '12px').text(`${TARGET} links = 1 ranking point`)
  note.append('tspan').attr('x', x(TARGET) + 9).attr('dy', 15).style('fill', C.ink2).text(f.w < 400 ? 'until 11 April 2023' : `until 11 April 2023 (${EASIER} links with co-op)`)

  f.g.append('g').selectAll('path').data(rows).join('path').attr('d', (d) => step(d.chance)).attr('fill', 'none').attr('stroke', (d) => color(d.level)).attr('stroke-width', 2.5).attr('stroke-linejoin', 'round')
  f.g.append('g').selectAll('circle').data(rows.flatMap((d) => d.chance.map((p, n) => ({ p, n, level: d.level })))).join('circle')
    .attr('cx', (d) => x(d.n)).attr('cy', (d) => y(d.p)).attr('r', 3.5).attr('fill', (d) => color(d.level))
  const at = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${x(TARGET)},${y(d.chance[TARGET])})`)
  at.append('circle').attr('r', 6).attr('fill', (d) => color(d.level)).attr('stroke', C.surface).attr('stroke-width', 2)
  at.append('text').attr('class', 'halo').attr('x', 11).attr('y', -7).call((t) => {
    t.append('tspan').style('font-weight', 700).style('font-size', '16px').text((d) => fmt.pct(d.chance[TARGET]))
    t.append('tspan').attr('dx', 6).text((d) => `in ${d.level === 'Playoffs' ? 'playoffs' : 'qualification'}`)
  })
  crosshair(f, { xs: d3.range(MOST + 1), x, dots: (n) => rows.map((d) => ({ y: y(d.chance[n]), color: color(d.level) })) },
    (n) => ({ title: `${n} links or more`, rows: rows.map((d) => [d.level, fmt.pct(d.chance[n]), color(d.level)]) }))
}

export function takeaway(rows) {
  const [po, qm] = rows
  return `Before the Championship, only ${fmt.pct(qm.chance[TARGET])} of qualification alliances made ${TARGET} links. With co-op ${EASIER} links were enough, so ${fmt.pct(qm.earned)} earned the ranking point. In playoffs ${fmt.pct(po.chance[TARGET])} reached ${TARGET}.`
}
