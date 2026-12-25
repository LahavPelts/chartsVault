import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2017-23',
  title: 'Do three climbs win matches?',
  question: 'How much better are the chances of an alliance when all three robots climb?',
  form: 'Fourfold plot',
  family: 'relationship',
  data: 'matches.csv',
  scope: 'Carson division 2017, qualification matches without ties, official scores',
  shape: '[{ climbed, won, alliances }] four rows, one per quarter circle',
  read: 'Each quarter circle is a group of alliances and its area is the number of alliances. Top: all three robots climbed. Bottom: fewer than three. Left: won. Right: lost. If climbing did not matter, the top and the bottom would have the same shape.',
  adapt: 'Works for any yes or no question about an alliance. Change YES to test an auto bonus or a ranking point.',
}

const EVENT = '2017cars'
const YES = (m) => m.takeoff_points === 150
const NAMES = { true: 'Three climbs', false: 'Fewer climbs' }

export function prepare({ matches }) {
  const played = matches.filter((m) => m.event === EVENT && m.level === 'qm' && m.result !== 'T')
  return d3.cross([true, false], [true, false]).map(([climbed, won]) => ({ climbed, won, alliances: played.filter((m) => YES(m) === climbed && (m.result === 'W') === won).length }))
}

const count = (rows, climbed, won) => rows.find((d) => d.climbed === climbed && d.won === won).alliances
const winRate = (rows, climbed) => count(rows, climbed, true) / (count(rows, climbed, true) + count(rows, climbed, false))

export function draw(el, rows) {
  const small = el.clientWidth < 520
  const f = frame(el, { height: small ? 290 : 420, margin: { top: 8, right: 8, bottom: 8, left: small ? 8 : 40 } }), gap = 2
  const r = d3.scaleSqrt([0, d3.max(rows, (d) => d.alliances)], [0, Math.min(f.h / 2 - 4, f.w * 0.3)]), cx = small ? f.w * 0.64 : f.w * 0.62, cy = f.h / 2
  const quarter = (d) => d3.arc()({ innerRadius: 0, outerRadius: r(d.alliances), startAngle: d.won ? (d.climbed ? -Math.PI / 2 : Math.PI) : d.climbed ? 0 : Math.PI / 2, endAngle: d.won ? (d.climbed ? 0 : 1.5 * Math.PI) : d.climbed ? Math.PI / 2 : Math.PI })
  const sx = (d) => (d.won ? -1 : 1), sy = (d) => (d.climbed ? -1 : 1)

  legend(f, [{ label: 'Won', color: C.s1 }, { label: 'Lost', color: C.muted }], { title: 'Alliances that' })
  const marks = f.g.append('g').attr('transform', `translate(${cx},${cy})`).selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${sx(d) * gap},${sy(d) * gap})`)
  const shapes = marks.append('path').attr('d', quarter).attr('fill', (d) => (d.won ? C.s1 : C.muted))
  marks.append('text').attr('class', 'strong halo').attr('x', (d) => sx(d) * r(d.alliances) * 0.4).attr('y', (d) => sy(d) * r(d.alliances) * 0.4 + 6).attr('text-anchor', 'middle').style('font-size', '18px').text((d) => d.alliances)

  const side = f.g.append('g').selectAll('g').data([true, false]).join('g').attr('transform', (d) => `translate(0,${cy + (d ? -f.h / 4 : f.h / 4)})`)
  side.append('text').attr('class', 'strong').attr('y', -32).style('font-size', small ? '12px' : '14px').text((d) => NAMES[d])
  side.append('text').attr('class', 'strong').attr('y', 9).style('font-size', small ? '28px' : '36px').text((d) => fmt.pct(winRate(rows, d)))
  side.append('text').attr('class', 'soft').attr('y', 30).text('won the match')
  tip(shapes, (d) => ({ title: `${NAMES[d.climbed]}, ${d.won ? 'won' : 'lost'}`, rows: [['Alliances', d.alliances], ['Win rate of this row', fmt.pct(winRate(rows, d.climbed))]] }))
}

export function takeaway(rows) {
  const odds = (count(rows, true, true) * count(rows, false, false)) / (count(rows, true, false) * count(rows, false, true))
  return `Alliances with three climbs won ${fmt.pct(winRate(rows, true))} of their matches, those with fewer only ${fmt.pct(winRate(rows, false))}. The odds of winning (wins per loss) are ${fmt.int(odds)} times as high. Good alliances climb and score more, so the climb is not the whole reason.`
}
