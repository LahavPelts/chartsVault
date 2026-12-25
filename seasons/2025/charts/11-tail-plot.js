import { d3, frame, xAxis, yAxis, crosshair, legend, cat, C, fmt } from '../../../lib/vault.js'
import { groupBy, join } from '../../../lib/data.js'

export const meta = {
  id: '2025-11',
  title: 'How rare is a 200-point alliance?',
  question: 'What share of alliances reaches a high score at each kind of event?',
  form: 'Tail plot',
  family: 'distribution',
  data: ['season_matches.csv', 'events.csv'],
  scope: 'All of 2025, every alliance score except the Einstein finals',
  shape: '[{ level, score, share, count, alliances }] one row per kind of event and score',
  read: 'Pick a score at the bottom and go up to a line: that is the share of alliances with at least that many points. Every step down on the left scale is ten times rarer, so 1% means one alliance in a hundred. This makes the few very high scores easy to compare, which a normal chart would hide. Scores are official and include penalty points.',
  adapt: 'Good for any question about rare, high values. Change LEVELS to weeks or districts, and MARKS to the scores you care about.',
}

const LEVELS = { 'Regionals and district events': ['regional', 'district'], 'District championships': ['district_cmp'], 'Championship divisions': ['champs_div'] }
const MARKS = [200, 250]

export function prepare({ season_matches, events }) {
  const kinds = join(season_matches, events.map((e) => ({ event: e.event, type: e.type })), 'event')
  return Object.entries(LEVELS).flatMap(([level, types]) => {
    // a score of 0 is nearly always a disqualified alliance
    const scores = kinds.filter((m) => types.includes(m.type)).flatMap((m) => [m.red, m.blue]).filter((s) => s > 0), n = scores.length
    const ordered = d3.rollups(scores, (g) => g.length, (s) => s).sort((a, b) => b[0] - a[0])
    let count = 0
    return ordered.map(([score, times]) => { count += times; return { level, score, share: count / n, count, alliances: n } }).reverse()
  })
}

/** Share of alliances with at least this score: the next score that really happened answers. */
const shareAt = (g, score) => g[d3.bisector((d) => d.score).left(g, score)]?.share ?? 0
const short = (p) => (p >= 0.1 ? fmt.pct(p) : p >= 0.001 ? fmt.pct1(p) : d3.format('.2%')(p))

export function draw(el, rows) {
  const f = frame(el, { height: 420, margin: { top: 28, left: 56, right: 20 } }), groups = [...groupBy(rows, 'level')], color = cat(groups.map(([level]) => level))
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.score)], [0, f.w]).nice(), y = d3.scaleLog([d3.min(rows, (d) => d.share), 1], [f.h, 6]).nice()
  legend(f, groups.map(([level]) => ({ label: level, color: color(level), shape: 'line' })))
  xAxis(f, x, { label: 'Alliance score' })
  yAxis(f, y, { label: 'Alliances with at least this score', values: [1, 0.1, 0.01, 0.001, 0.0001].filter((v) => v >= y.domain()[0]), format: (v) => `${+(v * 100).toPrecision(1)}%` })
  f.g.append('g').selectAll('line').data(MARKS).join('line').attr('class', 'ref').attr('x1', x).attr('x2', x).attr('y2', f.h)

  const line = d3.line((d) => x(d.score), (d) => y(d.share)).curve(d3.curveStepBefore)
  f.g.append('g').attr('fill', 'none').selectAll('path').data(groups).join('path').attr('d', ([, g]) => line(g)).attr('stroke', ([level]) => color(level)).attr('stroke-width', 2)
  const reads = MARKS.flatMap((score) => groups.map(([level, g]) => ({ level, score, share: shareAt(g, score) }))).filter((d) => d.share > 0)
  const px = (d) => x(d.score), py = (d) => y(d.share)
  const highest = (d) => d.share === d3.max(reads.filter((q) => q.score === d.score), (q) => q.share)   // its number goes above the line, the others below
  f.g.append('g').selectAll('circle').data(reads).join('circle').attr('cx', px).attr('cy', py).attr('r', 5).attr('fill', (d) => color(d.level))
    .attr('stroke', C.surface).attr('stroke-width', 1.5)
  f.g.append('g').selectAll('text').data(reads.filter((d) => f.w > 400 || d.score === MARKS[0])).join('text').attr('class', 'strong halo').attr('text-anchor', (d) => (highest(d) ? 'start' : 'end'))
    .attr('x', (d) => px(d) + (highest(d) ? 9 : -9)).attr('y', (d) => py(d) + (highest(d) ? -6 : 13)).text((d) => short(d.share))
  crosshair(f, { xs: d3.range(0, x.domain()[1] + 1, 5), x, dots: (s) => groups.map(([level, g]) => ({ y: y(shareAt(g, s) || NaN), color: color(level) })) },
    (s) => ({ title: `At least ${s} points`, rows: groups.map(([level, g]) => [level, shareAt(g, s) ? short(shareAt(g, s)) : 'never', color(level)]) }))
}

export function takeaway(rows) {
  const groups = [...groupBy(rows, 'level')], at = MARKS[0], shares = groups.map(([, g]) => shareAt(g, at)), last = groups.at(-1)
  return `At a normal event only 1 alliance in ${fmt.int(1 / shares[0])} reaches ${at} points. At district championships it is 1 in ${fmt.one(1 / shares[1])}, and in the Championship divisions ${fmt.pct(shares[2])}. Even there, ${MARKS[1]} points happen in only ${short(shareAt(last[1], MARKS[1]))} of cases.`
}
