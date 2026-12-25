import { d3, frame, xAxis, yAxis, tip, C, fmt } from '../../../lib/vault.js'
import { quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2019-13',
  title: 'Which championship scored higher, Houston or Detroit?',
  question: 'Was one championship stronger everywhere, or only in its best matches?',
  form: 'Two-sample Q-Q plot',
  family: 'distribution',
  data: 'season_matches.csv',
  scope: 'World championships 2019, all alliance scores in the 12 divisions, 1,358 qualification matches',
  shape: '[{ share, houston, detroit }] the score that this share of alliances stayed below, in each city',
  read: 'Both lists of scores are sorted from low to high and matched up: the lowest with the lowest, the middle with the middle, the best with the best. Each dot is one such pair, 1% apart. On the dashed line both cities would be equal. Dots above the line mean Detroit scored more at that point of the list.',
  adapt: 'Compares any two groups of any size: your scores and theirs, morning and afternoon, this year and last year.',
}

const HOUSTON = ['2019carv', '2019gal', '2019hop', '2019new', '2019roe', '2019tur']
const DETROIT = ['2019arc', '2019cars', '2019cur', '2019dal', '2019dar', '2019tes']
const NAMED = { 0.1: 'low score', 0.5: 'middle score', 0.9: 'high score' }

export function prepare({ season_matches }) {
  const scores = (events) => season_matches.filter((m) => m.level === 'qm' && events.includes(m.event)).flatMap((m) => [m.red, m.blue])
  const houston = scores(HOUSTON), detroit = scores(DETROIT)
  return d3.range(1, 100).map((p) => ({ share: p / 100, houston: quantile(houston, p / 100), detroit: quantile(detroit, p / 100) }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 480, margin: { top: 26, right: 16, left: 40 } }), narrow = f.w < 500
  const ends = [Math.floor(d3.min(rows, (d) => Math.min(d.houston, d.detroit)) / 10) * 10 - 10, Math.ceil(d3.max(rows, (d) => Math.max(d.houston, d.detroit)) / 10) * 10]
  const x = d3.scaleLinear(ends, [0, f.w]), y = d3.scaleLinear(ends, [f.h, 0]), px = (d) => x(d.houston), py = (d) => y(d.detroit)
  xAxis(f, x, { label: 'Alliance score in Houston', grid: true })
  yAxis(f, y, { label: 'Alliance score in Detroit', values: y.ticks(6).slice(0, -1) })
  f.g.append('line').attr('class', 'ref').attr('x1', 0).attr('y1', f.h).attr('x2', f.w).attr('y2', 0)
  f.g.append('text').attr('class', 'soft halo').attr('x', x(ends[0] + (ends[1] - ends[0]) * 0.8) + 12).attr('y', y(ends[0] + (ends[1] - ends[0]) * 0.8) + 16).text('same score')

  const named = rows.filter((d) => NAMED[d.share])
  f.g.append('g').selectAll('line').data(named).join('line').attr('x1', px).attr('x2', px).attr('y1', py).attr('y2', (d) => y(d.houston)).attr('stroke', C.ink2)
    .attr('stroke-width', 1.5)
  const marks = f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', px).attr('cy', py).attr('r', (d) => (NAMED[d.share] ? 7 : 4))
    .attr('fill', (d) => (NAMED[d.share] ? C.s2 : C.s1)).attr('stroke', C.surface).attr('stroke-width', 1)
  const label = f.g.append('g').selectAll('text').data(named).join('text').attr('text-anchor', 'end').attr('y', (d) => py(d) - 22)
  label.append('tspan').attr('class', 'strong').style('font-weight', 650).attr('x', (d) => px(d) - 12).text((d) => `Detroit ${fmt.signed(d.detroit - d.houston, 0)}`)
  label.append('tspan').attr('x', (d) => px(d) - 12).attr('dy', 14)
    .text((d) => (narrow ? NAMED[d.share] : `${NAMED[d.share]}, ${fmt.int(d.detroit)} against ${fmt.int(d.houston)}`))
  tip(marks, (d) => ({ title: `${fmt.pct(d.share)} of alliances scored less than`,
    rows: [['Detroit', fmt.int(d.detroit)], ['Houston', fmt.int(d.houston)], ['Difference', fmt.signed(d.detroit - d.houston, 0)]] }))
}

export function takeaway(rows) {
  const at = (p) => rows.find((d) => d.share === p), gap = (d) => d.detroit - d.houston, middle = at(0.5), ahead = rows.filter((d) => gap(d) > 0).length
  const [more, less] = gap(middle) >= 0 ? ['Detroit', 'Houston'] : ['Houston', 'Detroit'], whole = Math.max(ahead, rows.length - ahead) === rows.length
  return `${more} scored higher ${whole ? 'at every point of the list, not only in its best matches' : 'in the middle of the list'}. Its middle score was ${fmt.int(middle[more.toLowerCase()])} against ${fmt.int(middle[less.toLowerCase()])} in ${less}; at the high end the gap was ${fmt.int(Math.abs(gap(at(0.9))))}.`
}
