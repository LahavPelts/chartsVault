import { d3, frame, yAxis, legend, tip, cat, C, fmt, inkOn } from '../../../lib/vault.js'
import { kde, mean, median } from '../../../lib/stats.js'

export const meta = {
  id: '2023-07',
  title: 'How different are playoffs from qualification?',
  question: 'How many more points do you need in the playoffs, and does it depend on the kind of event?',
  form: 'Split violin',
  family: 'distribution',
  data: ['season_matches.csv', 'events.csv'],
  scope: 'The whole 2023 season without the Einstein finals, 183 events and more than 16,000 matches',
  shape: '[{ type, level, scores, median, curve: [{ score, density }] }] two rows per kind of event',
  read: 'Each shape shows how often every score happens: wide means many alliances, thin means few. The left half is qualification, the right half is the playoffs. All halves have the same area, so compare where they are wide, not how big they are. The line in each half is the median, the middle score. Scores are official; one match with 313 points, almost all from fouls, is left out.',
  adapt: 'A split violin compares exactly two groups: auto on or off, this year and last year. Put the two groups in LEVELS and the shapes side by side in TYPES.',
}

const TYPES = { district: 'District event', regional: 'Regional', district_cmp: 'District championship', champs_div: 'Championship' }
const LEVELS = ['Qualification', 'Playoffs']
const STEPS = 140
const ODD = ['2023isde2 qm7']   // 313 points, almost all from fouls, would squash the picture

export function prepare({ season_matches, events }) {
  const type = new Map(events.map((e) => [e.event, e.type]))
  const all = season_matches.filter((m) => !ODD.includes(`${m.event} ${m.match}`)).flatMap((m) => [m.red, m.blue].map((score) => ({ score, type: type.get(m.event), level: LEVELS[+(m.level !== 'qm')] })))
    .filter((d) => d.score > 0)   // a zero is almost always a disqualified alliance
  return Object.keys(TYPES).flatMap((t) => LEVELS.map((level) => {
    const scores = all.filter((d) => d.type === t && d.level === level).map((d) => d.score), [low, high] = d3.extent(scores), density = kde(scores)
    const at = d3.range(STEPS + 1).map((i) => low + (i / STEPS) * (high - low)), area = mean(at.map(density)) * (high - low)   // cut at the lowest and highest real score
    return { type: TYPES[t], level, scores: scores.length, low, high, median: median(scores), curve: at.map((score) => ({ score, density: density(score) / area })) }
  }))
}

export function draw(el, rows) {
  const names = [...new Set(rows.map((d) => d.type))], color = cat(LEVELS), narrow = el.clientWidth < 500
  const f = frame(el, { height: 460, margin: { top: 24, left: 40, right: 8, bottom: narrow ? 60 : 46 } })
  const x = d3.scaleBand(names, [0, f.w]).padding(0.08), y = d3.scaleLinear([0, d3.max(rows, (d) => d.high)], [f.h, 0]).nice()
  const half = d3.scaleLinear([0, d3.max(rows, (d) => d3.max(d.curve, (p) => p.density))], [0, x.bandwidth() / 2 - 2]), side = (d) => (d.level === LEVELS[0] ? -1 : 1)
  legend(f, LEVELS.map((l) => ({ label: l, color: color(l) })))
  yAxis(f, y, { label: 'Alliance score' })

  const v = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${x(d.type) + x.bandwidth() / 2 + side(d)},0)`)
  v.append('path').attr('fill', (d) => color(d.level)).attr('d', (d) => d3.area().y((p) => y(p.score)).x0(0).x1((p) => side(d) * half(p.density))(d.curve))
  const wide = (d) => half(d.curve[d3.leastIndex(d.curve, (p) => Math.abs(p.score - d.median))].density)
  v.append('line').attr('x2', (d) => side(d) * wide(d)).attr('y1', (d) => y(d.median)).attr('y2', (d) => y(d.median)).attr('stroke', (d) => inkOn(color(d.level))).attr('stroke-width', 2)
  v.append('text').attr('class', narrow ? 'halo' : null).attr('x', (d) => side(d) * (narrow ? 3 : 7)).attr('y', (d) => y(d.median) - 5).attr('text-anchor', (d) => (side(d) < 0 ? 'end' : 'start'))
    .style('font-size', narrow ? '11px' : '14px').style('font-weight', 700).style('fill', (d) => (narrow ? C.ink : inkOn(color(d.level)))).text((d) => fmt.int(d.median))
  tip(v, (d) => ({ title: `${d.type}, ${d.level.toLowerCase()}`, rows: [['Median score', fmt.int(d.median), color(d.level)], ['Highest score', fmt.int(d.high)], ['Scores counted', fmt.int(d.scores)]] }))

  const foot = f.g.append('g').selectAll('text').data(names).join('text').attr('text-anchor', 'middle').attr('transform', (n) => `translate(${x(n) + x.bandwidth() / 2},${f.h + 18})`)
  foot.each(function (n) {
    const [a, b] = rows.filter((d) => d.type === n), words = narrow ? n.split(' ') : [n]
    const lines = [...words, `${fmt.signed(b.median - a.median, 0)}${narrow ? '' : ' points in playoffs'}`]
    d3.select(this).selectAll('tspan').data(lines).join('tspan').attr('x', 0).attr('dy', (t, i) => (i ? 14 : 0))
      .style('fill', (t, i) => (i < words.length ? C.ink : C.ink2)).style('font-weight', (t, i) => (i < words.length ? 650 : 400)).text((t) => t)
  })
}

export function takeaway(rows) {
  const jumps = d3.pairs(rows).filter((p, i) => i % 2 === 0).map(([a, b]) => ({ type: a.type.toLowerCase(), from: a.median, to: b.median, by: b.median - a.median }))
  const small = d3.least(jumps, (d) => d.by), big = d3.greatest(jumps, (d) => d.by)
  return `A typical playoff score is ${fmt.int(small.by)} to ${fmt.int(big.by)} points higher than in qualification. The step is biggest at the ${big.type}, from ${fmt.int(big.from)} to ${fmt.int(big.to)}. In playoffs captains choose their partners, so strong robots play together.`
}
