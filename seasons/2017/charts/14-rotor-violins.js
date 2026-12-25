import { d3, frame, xAxis, yAxis, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { kde, mean, quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2017-14',
  title: 'How spread out are scores for each number of climbs?',
  question: 'If two alliances have the same number of climbs, how different can their scores still be?',
  form: 'Violin plot',
  family: 'distribution',
  data: 'matches.csv',
  scope: 'Los Angeles Regional 2017, all 214 alliance scores, playoff bonus points taken out',
  shape: '[{ climbs, alliances, q1, median, q3, curve: [{ score, density }] }] one row per number of climbs',
  read: 'A violin is wide where many scores are close together and thin where scores are rare. The dot is the middle score, and the thick line holds the middle half of the scores. All four violins have the same area, so a tall thin one means very mixed results. Scores are official; the number of alliances is written below each violin.',
  adapt: 'Group by anything with a few values: rotors, start position, driver station. With fewer than about 20 scores in a group, draw the dots instead.',
}

const EVENT = '2017calb', CLIMB = 50, POINTS = 60

export function prepare({ matches }) {
  const played = matches.filter((m) => m.event === EVENT)
  return sortBy([...groupBy(played, (m) => m.takeoff_points / CLIMB)].map(([climbs, g]) => {
    const scores = g.map((m) => m.score - m.playoff_bonus), [low, high] = d3.extent(scores), density = kde(scores)
    const at = d3.range(POINTS + 1).map((i) => low + (i / POINTS) * (high - low)), area = mean(at.map(density)) * (high - low)   // the ends are cut at the last real score
    const curve = at.map((score) => ({ score, density: density(score) / area }))
    return { climbs, alliances: g.length, low, q1: quantile(scores, 0.25), median: quantile(scores, 0.5), q3: quantile(scores, 0.75), high, curve }
  }), 'climbs')
}

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 26, left: 44, right: 10, bottom: 58 } })
  const x = d3.scaleBand(rows.map((d) => d.climbs), [0, f.w]).padding(0.1), y = d3.scaleLinear([0, 1.05 * d3.max(rows, (d) => d.high)], [f.h, 0])
  const half = d3.scaleLinear([0, d3.max(rows, (d) => d3.max(d.curve, (p) => p.density))], [0, Math.min(x.bandwidth() / 2, 78)])
  const area = d3.area().y((p) => y(p.score)).x0((p) => -half(p.density)).x1((p) => half(p.density))

  xAxis(f, x, { format: (c) => (c === 1 ? '1 climb' : `${c} climbs`) })
  yAxis(f, y, { label: 'Alliance score' })
  const v = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${x(d.climbs) + x.bandwidth() / 2},0)`)
  v.append('path').attr('d', (d) => area(d.curve)).attr('fill', C.s1).attr('fill-opacity', 0.4).attr('stroke', C.s1).attr('stroke-width', 1.5)
  v.append('line').attr('y1', (d) => y(d.q1)).attr('y2', (d) => y(d.q3)).attr('stroke', C.ink).attr('stroke-width', 5).attr('stroke-linecap', 'round')
  v.append('circle').attr('cy', (d) => y(d.median)).attr('r', 5).attr('fill', C.surface).attr('stroke', C.ink).attr('stroke-width', 2)
  v.append('text').attr('class', 'strong halo').attr('x', 11).attr('y', (d) => y(d.median) + 4).text((d) => fmt.int(d.median))
  v.append('text').attr('class', 'soft').attr('y', f.h + 36).attr('text-anchor', 'middle').text((d) => (f.w < 450 ? `n = ${d.alliances}` : `${d.alliances} alliances`))
  tip(v, (d) => ({ title: `${d.climbs} climb${d.climbs === 1 ? '' : 's'}`, rows: [['Middle score', fmt.int(d.median), C.s1], ['Middle half', `${fmt.int(d.q1)} to ${fmt.int(d.q3)}`], ['All scores', `${fmt.int(d.low)} to ${fmt.int(d.high)}`], ['Alliances', d.alliances]] }))
}

export function takeaway(rows) {
  const first = rows[0], last = rows.at(-1), step = (last.median - first.median) / (last.climbs - first.climbs), wide = d3.greatest(rows, (d) => d.high - d.low)
  return `Each extra climb goes with about ${fmt.int(step)} more points, although a climb pays ${CLIMB}. The spread stays large: with ${wide.climbs} climb${wide.climbs === 1 ? '' : 's'}, scores still run from ${fmt.int(wide.low)} to ${fmt.int(wide.high)}.`
}
