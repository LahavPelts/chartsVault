import { d3, frame, xAxis, yAxis, legend, crosshair, C, fmt } from '../../../lib/vault.js'
import { kde, mean } from '../../../lib/stats.js'

export const meta = {
  id: '2026-08',
  title: 'Which scores became normal by the end?',
  question: 'Which alliance scores were more common in week 1, and which at the Championship?',
  form: 'Density difference plot',
  family: 'distribution',
  data: 'season_matches.csv',
  scope: 'All events of 2026 week 1 and the Championship (week 8), every alliance score',
  shape: '[{ score, early, late, diff, above }] one row per 10 points; early and late are the share of scores near that value',
  read: 'First each group of scores is made into a smooth curve that shows how common every score is. Then one curve is subtracted from the other. The hill above zero shows scores that week 1 had more often, the hill below zero shows scores that the Championship had more often. Where the line crosses zero, a score was equally common in both. The two coloured areas are about the same size, because both groups add up to 100%. Official scores with foul points.',
  adapt: 'Compare any two groups with it: quals and playoffs, two regions, before and after a rule change. Set EARLY and LATE.',
}

const EARLY = { week: 1, name: 'week 1' }, LATE = { week: 8, name: 'the Championship' }, STEP = 10

export function prepare({ season_matches }) {
  const scores = (week) => season_matches.filter((m) => m.week === week).flatMap((m) => [m.red, m.blue])
  const early = scores(EARLY.week), late = scores(LATE.week), earlyCurve = kde(early), lateCurve = kde(late)
  return d3.range(0, d3.max([...early, ...late]) + STEP, STEP).map((score) => {
    const a = earlyCurve(score) * STEP, b = lateCurve(score) * STEP
    return { score, early: a, late: b, diff: a - b, above: { early: mean(early.map((v) => +(v >= score))), late: mean(late.map((v) => +(v >= score))) } }
  })
}

/** The score where the late group takes over: the last change from plus to minus before the late peak. */
const crossing = (rows) => {
  const low = d3.leastIndex(rows, (d) => d.diff), i = d3.max(d3.range(1, low + 1).filter((j) => rows[j - 1].diff > 0 && rows[j].diff <= 0)), [a, b] = [rows[i - 1], rows[i]]
  return a.score + ((b.score - a.score) * a.diff) / (a.diff - b.diff)
}

export function draw(el, rows) {
  const f = frame(el, { height: 420, margin: { top: 28, left: 56 } }), cross = crossing(rows)
  const x = d3.scaleLinear([0, rows.at(-1).score], [0, f.w]), y = d3.scaleLinear(d3.extent(rows, (d) => d.diff), [f.h, 0]).nice()
  const area = d3.area((d) => x(d.score), y(0), (d) => y(d.diff)).curve(d3.curveMonotoneX), id = `cut-${meta.id}`

  legend(f, [{ label: `More common in ${EARLY.name}`, color: C.s2 }, { label: `More common at ${LATE.name}`, color: C.s1 }])
  xAxis(f, x, { label: 'Alliance score', ticks: f.w < 500 ? 5 : 9 })
  yAxis(f, y, { label: 'Difference in share of scores, per 10 points', format: (v) => fmt.signed(100 * v, 0) + '%' })
  // the same area drawn twice, cut at zero, so each side gets its own colour
  for (const [side, top, height, color] of [['up', 0, y(0), C.s2], ['down', y(0), f.h - y(0), C.s1]]) {
    f.defs.append('clipPath').attr('id', `${id}-${side}`).append('rect').attr('y', top).attr('width', f.w).attr('height', height)
    f.g.append('path').attr('d', area(rows)).attr('fill', color).attr('clip-path', `url(#${id}-${side})`)
  }
  f.g.append('line').attr('x2', f.w).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', C.ink2)
  f.g.append('circle').attr('cx', x(cross)).attr('cy', y(0)).attr('r', 5).attr('fill', C.ink).attr('stroke', C.surface).attr('stroke-width', 2)
  const note = f.g.append('text').attr('class', 'halo').attr('x', x(cross) + 12).attr('y', y(0) - 26)
  note.append('tspan').attr('class', 'strong').style('font-size', '14px').style('font-weight', 650).text(`${fmt.int(cross)} points`)
  note.append('tspan').attr('x', x(cross) + 12).attr('dy', 15).style('fill', C.ink2).text('equally common in both')
  crosshair(f, { xs: rows.map((d) => d.score), x, dots: (v, i) => [{ y: y(rows[i].diff), color: rows[i].diff > 0 ? C.s2 : C.s1 }] }, (v, i) => ({
    title: `Scores near ${v}`, rows: [[EARLY.name, fmt.pct1(rows[i].early), C.s2], [LATE.name, fmt.pct1(rows[i].late), C.s1], [`${v} or more, ${EARLY.name}`, fmt.pct(rows[i].above.early)], [`${v} or more, ${LATE.name}`, fmt.pct(rows[i].above.late)]],
  }))
}

export function takeaway(rows) {
  const cross = crossing(rows), { above, score } = d3.least(rows, (d) => Math.abs(d.score - cross))
  return `The change comes at about ${fmt.int(cross)} points. Only ${fmt.pct(above.early)} of ${EARLY.name} scores reached ${score}, but ${fmt.pct(above.late)} of the scores at ${LATE.name} did.`
}
