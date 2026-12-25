import { d3, frame, xAxis, crosshair, C, fmt } from '../../../lib/vault.js'
import { kde } from '../../../lib/stats.js'

export const meta = {
  id: '2018-21',
  title: 'What does a typical score look like?',
  question: 'Which scores are common, which are rare, and how wide is the normal range?',
  form: 'Density curve',
  family: 'distribution',
  data: 'season_matches.csv',
  scope: 'All of 2018, every match in the world, 33,860 alliance scores',
  shape: '[{ score, density, below }] density = share of scores within one point, below = share of scores up to here',
  read: 'The curve is high where scores are common and low where they are rare. The dark part holds the middle half of all scores: a quarter of them are lower and a quarter are higher. Official final scores, with penalty points included.',
  adapt: 'Works for any long list of numbers: scores, cycle times, ratings. Change values in prepare(); END cuts off a few freak results.',
}

const END = 600, HIGH = 400   // the curve stops at END; HIGH is the score the takeaway counts from

export function prepare({ season_matches }) {
  const values = d3.sort(season_matches.flatMap((m) => [m.red, m.blue])), smooth = kde(values)
  const knots = d3.range(0, END + 1, 5), curve = d3.scaleLinear(knots, knots.map(smooth))   // every 5 points is enough, and fast
  return d3.range(END + 1).map((score) => ({ score, density: curve(score), below: d3.bisectRight(values, score) / values.length }))
}

/** The lowest score that at least the given share of all alliances did not beat. */
const scoreAt = (rows, share) => rows.find((d) => d.below >= share).score
const peakOf = (rows) => d3.greatest(rows, (d) => d.density)

export function draw(el, rows) {
  const f = frame(el, { height: 380, margin: { top: 40, left: 16, right: 16 } })
  const peak = peakOf(rows), low = scoreAt(rows, 0.25), high = scoreAt(rows, 0.75)
  const x = d3.scaleLinear(d3.extent(rows, (d) => d.score), [0, f.w]), y = d3.scaleLinear([0, peak.density], [f.h, 0])
  const area = d3.area((d) => x(d.score), f.h, (d) => y(d.density)), height = d3.scaleLinear(rows.map((d) => d.score), rows.map((d) => y(d.density)))
  const inside = [{ score: low }, ...rows.filter((d) => d.score > low && d.score < high), { score: high }]

  f.g.append('text').attr('class', 'soft').attr('y', 14).text('Higher = more common')
  xAxis(f, x, { label: 'Points scored by one alliance in one match' })
  f.g.append('path').attr('d', area(rows)).attr('fill', C.muted).attr('opacity', 0.45)
  f.g.append('path').attr('d', d3.area((d) => x(d.score), f.h, (d) => height(d.score))(inside)).attr('fill', C.s1).attr('opacity', 0.8)
  f.g.append('path').attr('d', area.lineY1()(rows)).attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 2)

  f.g.append('g').selectAll('line').data([low, high]).join('line').attr('x1', x).attr('x2', x).attr('y1', height).attr('y2', f.h).attr('stroke', C.surface).attr('stroke-width', 1.5)
  f.g.append('g').selectAll('text').data([low, high]).join('text').attr('class', 'strong').attr('x', (v, i) => x(v) + (i ? 10 : -10)).attr('y', (v) => height(v) - 2).attr('text-anchor', (v, i) => (i ? 'start' : 'end')).text(fmt.int)
  f.g.append('text').attr('x', x((low + high) / 2)).attr('y', f.h * 0.72).attr('text-anchor', 'middle').style('font-weight', 650).style('font-size', '13px').style('fill', 'var(--on-light)').text('middle half')
  f.g.append('circle').attr('cx', x(peak.score)).attr('cy', y(peak.density)).attr('r', 4.5).attr('fill', C.ink).attr('stroke', C.surface).attr('stroke-width', 2)
  f.g.append('text').attr('class', 'strong').attr('x', x(peak.score)).attr('y', -12).attr('text-anchor', 'middle').text(`Most common: about ${fmt.int(peak.score)}`)
  crosshair(f, { xs: rows.map((d) => d.score), x, dots: (v, i) => [{ y: y(rows[i].density), color: C.s1 }] },
    (v, i) => ({ title: `${v} points`, rows: [['Scored this or less', fmt.pct(rows[i].below)], ['Scored more', fmt.pct(1 - rows[i].below)]] }))
}

export function takeaway(rows) {
  const [low, mid, high] = [0.25, 0.5, 0.75].map((p) => scoreAt(rows, p)), rare = 1 - rows.find((d) => d.score >= HIGH).below
  return `Half of all scores fall between ${fmt.int(low)} and ${fmt.int(high)}, and the middle score is ${fmt.int(mid)}. Only ${fmt.pct(rare)} of alliance scores passed ${HIGH}.`
}
