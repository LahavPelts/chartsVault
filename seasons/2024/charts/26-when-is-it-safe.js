import { d3, frame, xAxis, yAxis, legend, crosshair, C, fmt } from '../../../lib/vault.js'
import { groupBy, robotRows, sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2024-26',
  title: 'When was a top 8 place safe?',
  question: 'After how many matches had a team enough ranking points to finish in the top 8 whatever happened next?',
  form: 'Clinch chart',
  family: 'prediction',
  data: 'matches.csv',
  scope: 'Israel District Event 1 of 2024, two teams that finished in the top 8, 12 matches each',
  shape: '[{ team, line, safeAfter, points: [{ played, earned, reachable }] }] one row per team; line is one point more than 9th place had',
  read: 'Ranking points decide who picks partners. A match gives up to 4: two for a win and two bonus points. The lower line is what the team has earned, the upper line is what it could still reach by taking all 4 points in every match left. They close like scissors on the final total. Once the lower line reaches the dashed line, the place is safe. The dashed line is one point more than place 9 finished with. It is only known after the event; during it, use the total you expect to need.',
  adapt: 'Set EVENT, TEAMS and PLACE. Change PER_MATCH and earned() when a new game gives other ranking points.',
}

const EVENT = '2024isde1', TEAMS = [1690, 5715], PLACE = 8
const PER_MATCH = 4
const earned = (r) => ({ W: 2, T: 1, L: 0 })[r.result] + r.rp1 + r.rp2

export function prepare({ matches }) {
  const played = groupBy(sortBy(robotRows(matches.filter((m) => m.event === EVENT && m.level === 'qm')), 'time'), 'team')
  const totals = [...played.values()].map((g) => d3.sum(g, earned)).sort(d3.descending), line = totals[PLACE] + 1   // one more than the first team outside
  return TEAMS.map((team) => {
    const g = played.get(team), steps = [0, ...d3.cumsum(g, earned)]
    const points = steps.map((v, i) => ({ played: i, earned: v, reachable: v + PER_MATCH * (g.length - i) }))
    return { team, line, safeAfter: points.find((p) => p.earned >= line)?.played ?? null, points }
  })
}

export function draw(el, rows) {
  const phone = (el.clientWidth || 720) < 500, gap = phone ? 62 : 44, f = frame(el, { height: phone ? 600 : 400, margin: { top: 46, left: 34, right: 12 } })
  const w = phone ? f.w : (f.w - gap) / 2, h = phone ? (f.h - gap - 20) / 2 : f.h, n = rows[0].points.length - 1
  const x = d3.scaleLinear([0, n], [0, w]), y = d3.scaleLinear([0, n * PER_MATCH], [h, 0])

  legend(f, [
    { label: 'Still possible', color: C.s3, shape: 'line' },
    { label: 'Already earned', color: C.s1, shape: 'line' },
    { label: `Enough for the top ${PLACE}`, color: C.ink2, shape: 'dash' },
  ])
  rows.forEach((d, i) => {
    const g = f.g.append('g').attr('transform', phone ? `translate(0,${i * (h + gap + 20)})` : `translate(${i * (w + gap)},0)`), box = { ...f, g, w, h }
    const line = (key) => d3.line((p) => x(p.played), (p) => y(p[key]))(d.points)
    g.append('text').attr('class', 'strong').attr('x', -f.margin.left + 2).attr('y', -28).style('font-size', '13px').text(`Team ${d.team}`)
    g.append('path').attr('fill', C.faint).attr('d', d3.area((p) => x(p.played), (p) => y(p.earned), (p) => y(p.reachable))(d.points))
    xAxis(box, x, { label: 'Matches played', values: d3.range(0, n + 1, 2) })
    yAxis(box, y, { label: 'Ranking points', values: d3.range(0, n * PER_MATCH, 8) })
    g.append('line').attr('class', 'ref').attr('x2', w).attr('y1', y(d.line)).attr('y2', y(d.line))
    g.append('text').attr('class', 'soft halo').attr('x', 4).attr('y', y(d.line) - 6).text(`${d.line} points`)
    for (const [key, color] of [['reachable', C.s3], ['earned', C.s1]]) g.append('path').attr('fill', 'none').attr('stroke', color).attr('stroke-width', 2.5)
      .attr('stroke-linejoin', 'round').attr('d', line(key))
    if (d.safeAfter !== null) {
      const p = d.points[d.safeAfter], late = x(p.played) + 120 > w
      g.append('circle').attr('cx', x(p.played)).attr('cy', y(p.earned)).attr('r', 6).attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 2)
      g.append('text').attr('class', 'strong halo').attr('x', late ? w : x(p.played) + 8).attr('y', y(p.earned) + (late ? h * 0.17 + 14 : 30))
        .attr('text-anchor', late ? 'end' : 'start').text(`safe after match ${p.played}`)
    }
    crosshair(box, { xs: d.points.map((p) => p.played), x, dots: (_, j) => [{ y: y(d.points[j].earned), color: C.s1 }, { y: y(d.points[j].reachable), color: C.s3 }] },
      (_, j) => ({
        title: `${d.team} after ${j} ${j === 1 ? 'match' : 'matches'}`,
        rows: [['Still possible', d.points[j].reachable, C.s3], ['Already earned', d.points[j].earned, C.s1], [`Enough for the top ${PLACE}`, d.line]],
      }))
  })
}

export function takeaway(rows) {
  const last = (d) => d.points.at(-1)
  const text = rows.map((d) => (d.safeAfter === null ? `${d.team} never reached that` : `${d.team} was safe after match ${d.safeAfter} of ${last(d).played}`))
  return `Here ${rows[0].line} ranking points were enough for the top ${PLACE}, about ${fmt.one(rows[0].line / last(rows[0]).played)} per match. ${text.join(', ')}. An early answer gives a team time to prepare its picks.`
}
