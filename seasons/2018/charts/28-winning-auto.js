import { d3, frame, xAxis, yAxis, legend, refLine, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, dropMissing } from '../../../lib/data.js'
import { logisticFit, rateInterval } from '../../../lib/stats.js'

export const meta = {
  id: '2018-28',
  title: 'How much does winning autonomous help?',
  question: 'How does the chance of winning the match grow with the lead after autonomous?',
  form: 'Logistic curve',
  family: 'relationship',
  data: 'season_matches.csv',
  scope: 'All of 2018, 14,138 qualification matches',
  shape: '[{ lead, matches, share, low, high, curve }] one row per 5-point step of the red lead',
  read: 'Each dot is a group of matches with nearly the same lead after autonomous; a larger dot means more matches, and the thin line is its 95% range. The S-shaped curve is a logistic fit: a smooth estimate of the winning chance that always stays between 0 and 100%. Strong alliances are also better later, so the lead is not the only reason they win.',
  adapt: 'Works for any yes or no result and one number: climbed or not, won or not. Change the lead and the result in prepare().',
}

const STEP = 5, MIN_MATCHES = 25

export function prepare({ season_matches }) {
  // playoffs are left out: there red is always the better seed, which would bend the curve
  const played = dropMissing(season_matches, ['red_auto', 'blue_auto']).filter((m) => m.level === 'qm')
    .map((m) => ({ lead: m.red_auto - m.blue_auto, won: m.red > m.blue ? 1 : m.red < m.blue ? 0 : 0.5 }))   // a tie counts as half a win
  const model = logisticFit(played.map((m) => [m.lead]), played.map((m) => m.won))
  return [...groupBy(played, (m) => Math.round(m.lead / STEP) * STEP)].filter(([, g]) => g.length >= MIN_MATCHES).map(([lead, g]) => {
    const { rate, low, high } = rateInterval(d3.sum(g, (m) => m.won), g.length)
    return { lead, matches: g.length, share: rate, low, high, curve: model.predict([lead]) }
  }).sort((a, b) => a.lead - b.lead)
}

export function draw(el, rows) {
  const f = frame(el, { height: 430, margin: { top: 28, left: 46, right: 24 } })
  const x = d3.scaleLinear(d3.extent(rows, (d) => d.lead), [10, f.w - 10]), y = d3.scaleLinear([0, 1], [f.h - 8, 8])
  const size = d3.scaleSqrt([0, d3.max(rows, (d) => d.matches)], [0, f.w < 420 ? 9 : 14])
  const curve = d3.line((d) => x(d.lead), (d) => y(d.curve)).curve(d3.curveMonotoneX)

  legend(f, [{ label: 'Matches with this lead', color: C.s1, shape: 'dot' }, { label: '95% range', color: C.s1, shape: 'line' }, { label: 'Logistic curve', color: C.ink, shape: 'line' }])
  xAxis(f, x, { label: 'Lead of the red alliance after autonomous (points)', format: (v) => fmt.signed(v, 0) })
  yAxis(f, y, { label: 'Matches won by red', values: [0, 0.25, 0.5, 0.75, 1], format: fmt.pct })
  refLine(f, { y: 0.5, scale: y, label: 'even chance', anchor: 'start' })
  f.g.append('g').attr('stroke', C.s1).attr('stroke-width', 1.5).selectAll('line').data(rows).join('line')
    .attr('x1', (d) => x(d.lead)).attr('x2', (d) => x(d.lead)).attr('y1', (d) => y(d.low)).attr('y2', (d) => y(d.high))
  const dots = f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.lead)).attr('cy', (d) => y(d.share)).attr('r', (d) => Math.max(4, size(d.matches)))
    .attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 1.5)
  f.g.append('path').attr('d', curve(rows)).attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 2.5).style('pointer-events', 'none')

  const named = rows.filter((d) => d.lead === 10 || d.lead === 20)
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(named).join('text').attr('class', 'strong halo').attr('x', (d) => x(d.lead) - 14).attr('y', (d) => y(d.curve) - 8).attr('text-anchor', 'end')
    .text((d) => `${fmt.signed(d.lead, 0)}: ${fmt.pct(d.curve)}`)
  tip(dots, (d) => ({ title: `Red leads by about ${fmt.signed(d.lead, 0)}`, rows: [['Matches', fmt.int(d.matches)], ['Won by red', fmt.pct(d.share)], ['95% range', `${fmt.pct(d.low)} to ${fmt.pct(d.high)}`], ['Curve', fmt.pct(d.curve)]] }))
}

export function takeaway(rows) {
  const at = (lead) => rows.find((d) => d.lead === lead).curve
  return `A lead of 10 points after autonomous means winning about ${fmt.pct(at(10))} of the time, a lead of 20 about ${fmt.pct(at(20))}. A 10-point lead is one more robot across the line plus a few seconds of switch.`
}
