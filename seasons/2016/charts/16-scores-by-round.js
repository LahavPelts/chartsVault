import { d3, frame, yAxis, legend, tip, C, fmt } from '../../../lib/vault.js'
import { median } from '../../../lib/stats.js'

export const meta = {
  id: '2016-16',
  title: 'Do scores climb round by round?',
  question: 'How much higher do alliances score as the playoffs go on, and how much of that is bonus points?',
  form: 'Strip plot',
  family: 'distribution',
  data: 'matches.csv',
  scope: 'Silicon Valley Regional 2016, all 100 matches',
  shape: '[{ round, score, bonus, match, alliance }] one row per alliance per match',
  read: 'Each thin line is one official alliance score. The thick line is the median: half of the scores are above it. In 2016 a breach (+20) and a capture (+25) paid points only in the playoffs, so the dashed line shows the median without them. The final has very few scores, so its median is only a rough number.',
  adapt: 'Any groups in a natural order work: rounds, weeks or days. Set EVENT, and change bonus to whatever only counts in your playoffs.',
}

const EVENT = '2016casj'
const ROUNDS = { qm: 'Qualification', qf: 'Quarterfinals', sf: 'Semifinals', f: 'Final' }
const BONUS = { breach: 20, capture: 25 }

export function prepare({ matches }) {
  return matches.filter((m) => m.event === EVENT && ROUNDS[m.level]).map((m) => ({
    round: ROUNDS[m.level], score: m.score, match: m.match, alliance: m.alliance,
    bonus: m.level === 'qm' ? 0 : BONUS.breach * m.rp1 + BONUS.capture * m.rp2,
  }))
}

const byRound = (rows) => Object.values(ROUNDS).map((round) => {
  const g = rows.filter((d) => d.round === round)
  return { round, n: g.length, middle: median(g.map((d) => d.score)), plain: median(g.map((d) => d.score - d.bonus)) }
}).filter((d) => d.n)

export function draw(el, rows) {
  const groups = byRound(rows)
  const f = frame(el, { height: 430, margin: { top: 24, right: 8, left: 40, bottom: 44 } })
  const x = d3.scaleBand(groups.map((d) => d.round), [0, f.w]), y = d3.scaleLinear([0, d3.max(rows, (d) => d.score)], [f.h, 0]).nice()
  const half = Math.min(46, x.bandwidth() * 0.23), mid = (d) => x(d.round) + x.bandwidth() / 2 - half * 0.6   // leaves room for the number

  legend(f, [{ label: 'One score', color: C.s1, shape: 'line' }, { label: 'Median', color: C.ink, shape: 'line' }, { label: 'Median without bonus points', color: C.ink2, shape: 'dash' }])
  yAxis(f, y, { label: 'Alliance score' })
  const marks = f.g.append('g').selectAll('rect').data(rows).join('rect')
    .attr('x', (d) => mid(d) - half).attr('width', 2 * half).attr('y', (d) => y(d.score) - 1).attr('height', 2).attr('fill', C.s1).attr('opacity', 0.55)
  tip(marks, (d) => ({ title: `${d.score} points`, rows: [['Match', d.match], ['Alliance', d.alliance], ['Breach and capture bonus', d.bonus]] }))

  const g = f.g.append('g').style('pointer-events', 'none').selectAll('g').data(groups).join('g')
  // the median starts a little inside the strip, so it never hides a score completely
  const level = (value, dash, width) => g.append('line').attr('x1', (d) => mid(d) - half * 0.7).attr('x2', (d) => mid(d) + half + 7)
    .attr('y1', value).attr('y2', value).attr('stroke', dash ? C.ink2 : C.ink).attr('stroke-width', width).attr('stroke-dasharray', dash)
  level((d) => y(d.plain), '5 3', 2).style('display', (d) => (d.plain === d.middle ? 'none' : null))
  level((d) => y(d.middle), null, 4)
  const word = (value, cls) => g.append('text').attr('class', `halo ${cls}`).attr('x', (d) => mid(d) + half + 11).attr('y', (d) => value(d) + 4)
  word((d) => y(d.middle), 'strong').style('font-size', '13px').text((d) => fmt.int(d.middle))
  word((d) => y(d.plain), 'soft').text((d) => (d.plain === d.middle ? '' : fmt.int(d.plain)))
  const foot = g.append('text').attr('text-anchor', 'middle').attr('x', mid).attr('y', f.h + 18)
  foot.append('tspan').attr('class', 'strong').text((d) => (f.w < 480 ? d.round.replace('Qualification', 'Quals').replace('finals', 's') : d.round))
  foot.append('tspan').attr('class', 'soft').attr('x', mid).attr('dy', 15).style('fill', C.ink2).text((d) => `${d.n} scores`)
}

export function takeaway(rows) {
  const g = byRound(rows).map((d) => ({ ...d, middle: Math.round(d.middle), plain: Math.round(d.plain) }))
  const a = g[0], z = g.at(-1), gain = z.middle - a.middle, real = z.plain - a.plain, climbs = g.every((d, i) => !i || d.middle > g[i - 1].middle)
  return `The median score goes from ${a.middle} in ${a.round.toLowerCase()} to ${z.middle} in the ${z.round.toLowerCase()}${climbs ? ', rising in every round' : ''}. About ${gain - real} of those ${gain} extra points are playoff bonuses. The other ${real} come from scoring more on the field.`
}
