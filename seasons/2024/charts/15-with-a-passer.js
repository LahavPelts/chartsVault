import { d3, frame, xAxis, yAxis, labelPoints, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, top } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2024-15',
  title: 'Do partners score more next to a passer?',
  question: 'When a robot passes a lot of notes, do its alliance partners score more than in their other matches?',
  form: 'With-and-without plot',
  family: 'relationship',
  data: 'scouting_wildstang.csv',
  scope: 'Newton Division 2024, the 12 robots that passed the most, 125 qualification matches',
  shape: '[{ team, passes, pairs, without, with, gain }] one row per passer, most passes first',
  read: 'A passer throws notes across the field for its partners to shoot. Each dot is one passer. Across: what its partners scored in the speaker in their other matches. Up: what the same partners scored next to the passer. Above the dashed line they scored more, and the stem shows how much. Counts were made by scouts. A passer is judged on about 20 partner results, so trust the pattern more than any single dot.',
  adapt: 'Works for any helper role, such as a defender or a feeder. Change HELP and GOAL to your own column names.',
}

const EVENT = '2024new', PASSERS = 12
const HELP = 'passes', GOAL = 'tele_speaker_made'

export function prepare({ scouting_wildstang }) {
  const seen = scouting_wildstang.filter((r) => r.event === EVENT && !r.set_aside_by_team)
  const byTeam = groupBy(seen, 'team'), byAlliance = groupBy(seen, (r) => r.match + r.alliance)
  const rows = [...byTeam].map(([team, own]) => {
    const together = new Set(own.map((r) => r.match + r.alliance))
    const pairs = own.flatMap((r) => byAlliance.get(r.match + r.alliance)).filter((p) => p.team !== team).map((p) => ({
      with: p[GOAL],
      without: mean(byTeam.get(p.team).filter((r) => !together.has(r.match + r.alliance)).map((r) => r[GOAL])),
    }))
    const next = mean(pairs.map((p) => p.with)), apart = mean(pairs.map((p) => p.without))
    return { team, passes: mean(own.map((r) => r[HELP])), pairs: pairs.length, without: apart, with: next, gain: next - apart }
  })
  return top(rows, PASSERS, 'passes')
}

export function draw(el, rows) {
  const f = frame(el, { height: 430, margin: { top: 26, right: 24 } }), r = f.w < 500 ? 5 : 7
  const x = d3.scaleLinear(d3.extent(rows, (d) => d.without), [0, f.w]).nice(5)
  const y = d3.scaleLinear(d3.extent(rows.flatMap((d) => [d.with, d.without])), [f.h, 10]).nice(5)
  const px = (d) => x(d.without), py = (d) => y(d.with), color = (d) => (d.gain > 0 ? C.s1 : C.muted)
  const [lo, hi] = x.domain(), from = Math.max(lo, y.domain()[0]), to = Math.min(hi, y.domain()[1]), sign = from + 0.62 * (to - from)

  legend(f, [{ label: 'Partners scored more with this passer', color: C.s1, shape: 'dot' }, { label: 'Scored less', color: C.muted, shape: 'dot' }])
  xAxis(f, x, { label: 'Speaker notes per partner in their other matches' })
  yAxis(f, y, { label: 'Speaker notes per partner next to the passer' })
  f.g.append('line').attr('class', 'ref').attr('x1', x(from)).attr('y1', y(from)).attr('x2', x(to)).attr('y2', y(to))
  f.g.append('text').attr('class', 'soft halo').attr('x', x(sign)).attr('y', y(sign) + 20).attr('text-anchor', 'middle').text('no difference')
  f.g.append('g').selectAll('line').data(rows).join('line')
    .attr('x1', px).attr('x2', px).attr('y1', (d) => y(d.without)).attr('y2', py).attr('stroke', color).attr('stroke-width', 2).attr('opacity', 0.45)
  const marks = f.g.append('g').selectAll('circle').data(rows).join('circle')
    .attr('cx', px).attr('cy', py).attr('r', r).attr('fill', color).attr('stroke', C.surface).attr('stroke-width', 2)
  const stems = rows.flatMap((d) => d3.range(Math.min(d.with, d.without), Math.max(d.with, d.without), 0.1).map((at) => ({ ...d, with: at })))   // names stay off the stems too
  labelPoints(f, rows.filter((d) => d.gain > 0), { x: px, y: py, r, text: (d) => d.team, avoid: [...rows, ...stems] })
  tip(marks, (d) => ({
    title: `Next to ${d.team}`,
    rows: [
      ['Partners scored', fmt.one(d.with)], ['In their other matches', fmt.one(d.without)], ['Difference', fmt.signed(d.gain)],
      ['Passes per match', fmt.one(d.passes)], ['Partner results', d.pairs],
    ],
  }))
}

export function takeaway(rows) {
  const up = rows.filter((d) => d.gain > 0), best = d3.greatest(rows, (d) => d.gain)
  return `Next to ${up.length} of the ${rows.length} busiest passers, partners scored more than usual: ${fmt.signed(mean(rows.map((d) => d.gain)))} speaker notes each on average. The biggest lift came with ${best.team}: ${fmt.one(best.without)} notes became ${fmt.one(best.with)}.`
}
