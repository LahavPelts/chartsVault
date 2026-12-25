import { d3, frame, xAxis, yAxis, refLine, legend, endLabels, crosshair, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy, matchOrder } from '../../../lib/data.js'
import { sum, sd, mean, median, iqr, quantile, tValue, meanInterval } from '../../../lib/stats.js'

export const meta = {
  id: '2019-36',
  title: 'How many matches until we really know a robot?',
  question: 'How quickly does the doubt about a robot’s average shrink when we watch more matches?',
  form: 'Interval width curve',
  family: 'prediction',
  data: 'scouting_6135_ontario.csv',
  scope: 'Ontario championship 2019, Science division, 40 robots in 80 qualification matches',
  shape: '[{ matches, steady, typical, changing, seen, robots, apart }] one row per number of matches watched',
  read: 'After a few matches we only know a range for a robot’s real average. The curve shows how wide that range is (the 95% interval, from its lowest to its highest end) for pieces placed per match. The lines are calculated from how much a robot changes from match to match; the dots are the middle result for the real robots after that many matches. The big dots mark where the range gets narrower than the dashed line. That line is the distance between a weaker and a stronger robot here (the middle half of all averages). Above it the doubt is bigger than the difference you want to see.',
  adapt: 'Any number scouted once per match works. Change value() and set LAST to the matches you can watch.',
}

const EVENT = '2019oncmp1', FIRST = 4, LAST = 20
const value = (r) => sum(Object.keys(r).filter((k) => /^(ss|tele)_/.test(k)).map((k) => r[k]))   // pieces placed in the match
const KINDS = { changing: { label: 'Changes a lot', color: C.s2 }, typical: { label: 'Typical robot', color: C.s1 }, steady: { label: 'Very steady', color: C.s3 } }

export function prepare({ scouting_6135_ontario }) {
  const robots = [...groupBy(scouting_6135_ontario.filter((r) => r.event === EVENT), 'team').values()].map((g) => sortBy(g, (r) => matchOrder(r.match)).map(value))
  const spreads = robots.map(sd), apart = iqr(robots.map(mean))
  const width = (spread, n) => (2 * tValue(n - 1) * spread) / Math.sqrt(n)
  return d3.range(FIRST, LAST + 1).map((matches) => {
    const real = robots.filter((v) => v.length >= matches).map((v) => { const i = meanInterval(v.slice(0, matches)); return i.high - i.low })
    return { matches, steady: width(quantile(spreads, 0.1), matches), typical: width(median(spreads), matches), changing: width(quantile(spreads, 0.9), matches),
      seen: real.length >= robots.length / 3 ? median(real) : null, robots: real.length, apart }
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 400, margin: { top: 26, right: 98 } })
  const x = d3.scaleLinear([FIRST, LAST], [0, f.w]), y = d3.scaleLinear([0, d3.max(rows, (d) => d.changing)], [f.h, 0]).nice()
  const last = d3.max(rows.filter((d) => d.robots), (d) => d.matches), kinds = Object.keys(KINDS)

  f.g.append('rect').attr('x', x(last)).attr('width', f.w - x(last)).attr('height', f.h).attr('fill', C.faint)
  f.g.append('text').attr('class', 'soft').attr('x', x(last) + 6).attr('y', 14).text(f.w > 400 ? 'More than one event gives you' : 'Later events')
  xAxis(f, x, { label: 'Matches watched', ticks: f.w < 400 ? 5 : 9 })
  yAxis(f, y, { label: 'Width of the range, pieces per match' })
  refLine(f, { y: rows[0].apart, scale: y })
  legend(f, [{ label: 'Range width by calculation', color: C.ink2, shape: 'line' }, { label: 'Middle of the real robots', color: C.s1, shape: 'ring' },
      { label: 'Distance between weaker and stronger robots', color: C.ink2, shape: 'dash' }])

  f.g.append('g').attr('fill', 'none').attr('stroke-width', 2).selectAll('path').data(kinds).join('path')
    .attr('d', (k) => d3.line((d) => x(d.matches), (d) => y(d[k]))(rows)).attr('stroke', (k) => KINDS[k].color)
  f.g.append('g').selectAll('circle').data(rows.filter((d) => d.seen !== null)).join('circle').attr('cx', (d) => x(d.matches)).attr('cy', (d) => y(d.seen)).attr('r', 4)
    .attr('fill', C.surface).attr('stroke', C.s1).attr('stroke-width', 2)
  // the first number of matches where the range is narrower than that distance
  const enough = kinds.map((k) => ({ k, d: rows.find((d) => d[k] <= d.apart) })).filter((e) => e.d)
  f.g.append('g').selectAll('circle').data(enough).join('circle').attr('cx', (e) => x(e.d.matches)).attr('cy', (e) => y(e.d[e.k])).attr('r', 5.5)
    .attr('fill', (e) => KINDS[e.k].color).attr('stroke', C.surface).attr('stroke-width', 2)
  f.g.append('g').selectAll('text').data(enough).join('text').attr('class', 'strong halo').attr('text-anchor', 'middle').attr('x', (e) => x(e.d.matches))
    .attr('y', (e) => y(e.d[e.k]) + ({ changing: -20, typical: -12, steady: 20 })[e.k]).text((e) => (f.w < 400 ? e.d.matches : `${e.d.matches} matches`))
  endLabels(f, kinds.map((k) => ({ ...KINDS[k], end: y(rows.at(-1)[k]) })), { y: (d) => d.end, text: (d) => d.label, color: (d) => d.color })
  crosshair(f, { xs: rows.map((d) => d.matches), x, dots: (m, i) => kinds.map((k) => ({ y: y(rows[i][k]), color: KINDS[k].color })) },
    (m, i) => ({ title: `After ${m} matches`,
    rows: [...kinds.map((k) => [KINDS[k].label, `${fmt.one(rows[i][k])} wide`, KINDS[k].color]),
      ...(rows[i].seen !== null ? [['Middle of the real robots', `${fmt.one(rows[i].seen)} wide`]] : [])] }))
}

export function takeaway(rows) {
  const first = rows[0], enough = (key) => rows.find((d) => d[key] <= d.apart)?.matches ?? `more than ${rows.at(-1).matches}`
  return `After ${first.matches} matches a typical robot’s average is only known within a range of ${fmt.one(first.typical)} pieces, while weaker and stronger robots are only ${fmt.one(first.apart)} pieces apart. A typical robot needs ${enough('typical')} matches to get below that, a very steady one only ${enough('steady')}.`
}
