import { d3, frame, xAxis, yAxis, crosshair, cat, C, fmt } from '../../../lib/vault.js'
import { median } from '../../../lib/stats.js'

export const meta = {
  id: '2023-10',
  title: 'How much did scores grow from March to April?',
  question: 'Is a score that was great in the first week still good at the Championship?',
  form: 'Frequency polygons',
  family: 'distribution',
  data: 'season_matches.csv',
  scope: 'All qualification matches in the world in week 1, week 4 and at the Championship, 2023',
  shape: '[{ name, scores, median, bins: [{ x0, x1, share }] }] one row per week, earliest first',
  read: 'Each line is the outline of a histogram: it is high at scores that happened often. Because the lines show shares and not counts, weeks with more matches do not look bigger. Follow the top of each line from left to right to see a normal score move. Scores are official; one match with 313 points, almost all from fouls, is left out.',
  adapt: 'Pick any two to four groups in WEEKS. With more groups the lines become a tangle, and one small panel per group works better.',
}

const WEEKS = { 1: 'Week 1', 4: 'Week 4', 8: 'Championship' }
const BIN = 10
const ODD = ['2023isde2 qm7']   // 313 points, almost all from fouls, would squash the picture

export function prepare({ season_matches }) {
  const played = season_matches.filter((m) => m.level === 'qm' && WEEKS[m.week] && !ODD.includes(`${m.event} ${m.match}`)).flatMap((m) => [m.red, m.blue].map((score) => ({ week: m.week, score })))
    .filter((d) => d.score > 0)   // a zero is almost always a disqualified alliance
  const end = (Math.floor(d3.max(played, (d) => d.score) / BIN) + 1) * BIN, cut = d3.bin().domain([0, end]).thresholds(d3.range(0, end, BIN))
  return Object.entries(WEEKS).map(([week, name]) => {
    const scores = played.filter((d) => d.week === +week).map((d) => d.score)
    return { name, scores: scores.length, median: median(scores), bins: cut(scores).map((b) => ({ x0: b.x0, x1: b.x1, share: b.length / scores.length })) }
  })
}

export function draw(el, rows) {
  const color = cat(rows.map((d) => d.name)), f = frame(el, { height: 400, margin: { top: 44, left: 42, right: 14 } })
  const bins = rows[0].bins, x = d3.scaleLinear([0, bins.at(-1).x1], [0, f.w]), y = d3.scaleLinear([0, d3.max(rows, (d) => d3.max(d.bins, (b) => b.share))], [f.h, 0]).nice()
  const middle = (b) => x((b.x0 + b.x1) / 2), line = d3.line(middle, (b) => y(b.share))

  xAxis(f, x, { label: 'Alliance score' })
  yAxis(f, y, { label: 'Share of alliances', format: fmt.pct })
  const g = f.g.append('g').selectAll('g').data(rows).join('g')
  g.append('path').attr('d', (d) => `M${x(0)},${f.h}L${line(d.bins).slice(1)}L${x(bins.at(-1).x1)},${f.h}Z`).attr('fill', (d) => color(d.name)).attr('fill-opacity', 0.08)
  g.append('path').attr('d', (d) => line(d.bins)).attr('fill', 'none').attr('stroke', (d) => color(d.name)).attr('stroke-width', 2.5).attr('stroke-linejoin', 'round')
  g.append('g').selectAll('circle').data((d) => d.bins.filter((b) => b.share > 0).map((b) => ({ ...b, name: d.name }))).join('circle')
    .attr('cx', middle).attr('cy', (b) => y(b.share)).attr('r', f.w < 400 ? 2.5 : 3.5).attr('fill', (b) => color(b.name)).attr('stroke', C.surface).attr('stroke-width', 1)

  const label = g.append('g').attr('text-anchor', (d, i) => (i ? 'start' : 'end')).attr('transform', (d) => { const top = d3.greatest(d.bins, (b) => b.share); return `translate(${middle(top)},${y(top.share)})` })
  label.append('text').attr('class', 'strong halo').attr('x', (d) => (d === rows[0] ? -8 : 8)).attr('y', -20).style('font-size', '13px').text((d) => d.name)
  label.append('text').attr('class', 'soft halo').attr('x', (d) => (d === rows[0] ? -8 : 8)).attr('y', -6).text((d) => `median ${fmt.int(d.median)}`)
  crosshair(f, { xs: bins.map((b) => (b.x0 + b.x1) / 2), x, dots: (v, i) => rows.map((d) => ({ y: y(d.bins[i].share), color: color(d.name) })) },
    (v, i) => ({ title: `${bins[i].x0} to ${bins[i].x1 - 1} points`, rows: rows.map((d) => [d.name, fmt.pct1(d.bins[i].share), color(d.name)]) }))
}

export function takeaway(rows) {
  const first = rows[0], last = rows.at(-1), from = Math.round(last.median / BIN) * BIN
  const special = d3.sum(first.bins.filter((b) => b.x0 >= from), (b) => b.share)
  return `The median score went from ${fmt.int(first.median)} in ${first.name.toLowerCase()} to ${fmt.int(last.median)} at the ${last.name}, ${fmt.one(last.median / first.median)} times as much. A normal Championship score was rare at the start: ${fmt.pct1(special)} of week 1 alliances reached ${from} points.`
}
