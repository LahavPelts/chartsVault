import { d3, frame, xAxis, crosshair, seq, C, fmt } from '../../../lib/vault.js'
import { kde, median, quantile, random } from '../../../lib/stats.js'

export const meta = {
  id: '2020-11',
  title: 'How long does a climb take?',
  question: 'When does a robot have to stop scoring and go to the bar?',
  form: 'Density with rug',
  family: 'distribution',
  data: 'scouting_6328_chezy2021.csv',
  scope: 'Chezy Champs, an off-season event in October 2021 with the 2020 game: every successful climb with a time',
  shape: '[{ team, match, seconds }] one row per successful climb',
  read: 'Where the hill is high, many climbs took that long. Every small line under it is one real climb, moved a little to the side so that equal times do not hide each other. The strongly coloured part holds the middle 80% of the climbs. Scouts used a stopwatch, from entering the area under the bar until the robot stopped rising, in whole seconds. Failed climbs have no time, and a few times of 1 to 3 seconds look too short to be true.',
  adapt: 'Any time or distance works: cycle times, time to first shot. Change SECONDS and the filter in prepare().',
}

const SECONDS = 'climb_seconds'
const MIDDLE = [0.1, 0.9]   // the strong part of the hill

export function prepare({ scouting_6328_chezy2021: scouting }) {
  return scouting.filter((r) => r.climbed && r[SECONDS] !== null).map((r) => ({ team: r.team, match: r.match, seconds: r[SECONDS] }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 360, margin: { top: 40, left: 12, right: 12, bottom: 74 } })
  const times = rows.map((d) => d.seconds), hill = kde(times), mid = median(times), [from, to] = MIDDLE.map((p) => quantile(times, p))
  const x = d3.scaleLinear([0, Math.ceil(d3.max(times) / 5) * 5 + 1], [0, f.w]), grid = d3.range(0, x.domain()[1] + 0.01, 0.2)
  const y = d3.scaleLinear([0, d3.max(grid, hill)], [f.h, 0]), rng = random(11)
  const area = d3.area(x, f.h, (s) => y(hill(s))), part = (a, b) => [a, ...grid.filter((s) => s > a && s < b), b]

  xAxis(f, x, { label: 'Seconds from entering the area under the bar to hanging', at: f.h + 30 })
  f.g.append('path').attr('d', area(grid)).attr('fill', seq([0, 1])(0.15))
  f.g.append('path').attr('d', area(part(from, to))).attr('fill', seq([0, 1])(0.45))
  f.g.append('path').attr('d', d3.line(x, (s) => y(hill(s)))(grid)).attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 2)
  f.g.append('line').attr('x2', f.w).attr('y1', f.h).attr('y2', f.h).attr('stroke', C.axis)
  f.g.append('g').attr('stroke', C.ink2).attr('stroke-width', 1).attr('opacity', 0.75).selectAll('line').data(times).join('line')
    .attr('y1', f.h + 6).attr('y2', f.h + 22).each(function (s) { const at = x(s + (rng() - 0.5) * 0.8); d3.select(this).attr('x1', at).attr('x2', at) })

  f.g.append('line').attr('class', 'ref').attr('x1', x(mid)).attr('x2', x(mid)).attr('y1', -14).attr('y2', f.h - 32).style('stroke', C.ink)
  f.g.append('text').attr('class', 'strong').attr('x', x(mid)).attr('y', -22).attr('text-anchor', 'middle').style('font-size', '13px').text(`Half of the climbs took ${fmt.auto(mid)} s or less`)
  f.g.append('g').selectAll('text').data([[from, 'end', -6], [to, 'start', 6]]).join('text').attr('class', 'halo')
    .attr('x', (d) => x(d[0]) + d[2]).attr('y', (d) => y(hill(d[0])) - 4).attr('text-anchor', (d) => d[1]).text((d) => `${fmt.auto(d[0])} s`)
  f.g.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('x', (x(from) + x(to)) / 2).attr('y', f.h - 12).text('Middle 80%')
  crosshair(f, { xs: d3.range(1, d3.max(times) + 1), x, dots: (s) => [{ y: y(hill(s)), color: C.s1 }] },
    (s) => ({ title: `${s} seconds`, rows: [['Climbs that took this long', times.filter((t) => t === s).length], ['Climbs done by then', fmt.pct(times.filter((t) => t <= s).length / times.length)]] }))
}

export function takeaway(rows) {
  const times = rows.map((d) => d.seconds), half = median(times), late = quantile(times, MIDDLE[1])
  return `Half of the climbs were done in ${fmt.auto(half)} seconds, but it takes ${fmt.auto(late)} seconds to cover nine out of ten. With only ${fmt.auto(half)} seconds left on the clock, ${fmt.pct(times.filter((t) => t > half).length / times.length)} of these climbs would have come too late.`
}
