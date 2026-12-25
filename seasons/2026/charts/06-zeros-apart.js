import { d3, frame, xAxis, yAxis, legend, bar, tip, C, fmt } from '../../../lib/vault.js'
import { summarise } from '../../../lib/data.js'
import { median, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2026-06',
  title: 'How often does a robot pass no fuel?',
  question: 'When robots pass fuel to their partners, how much is it, and how many never do it in a match?',
  form: 'Histogram with separate zero bar',
  family: 'distribution',
  data: 'scouting_4089.csv',
  scope: 'Pacific Northwest championship 2026, 87 qualification matches, one value per robot and match',
  shape: '[{ label, from, to, count, typical }] the zero bar first, then bins of 10 fuel; typical is the middle value of robots that passed',
  read: 'Passing (scouts call it feeding) means shooting or pushing fuel back to your own side, so that a partner can score it. "Nothing at all" is a different kind of answer from "a little", so zero has its own bar with a gap beside it. The other bars group 10 fuel each: the first one is 1 to 10, and the last one is everything above 100. Several scouts watched each robot and did not always agree; the middle report counts.',
  adapt: 'Use it for anything many robots simply do not do: climbing time, defence, penalties. Change BIN and LAST for the bar width and the final open bar.',
}

const BIN = 10, LAST = 100   // everything above LAST goes into one open bar

export function prepare({ scouting_4089 }) {
  const fed = summarise(scouting_4089, ['match', 'team'], { fuel: (g) => median(g.map((r) => r.fuel_fed)) }).map((r) => r.fuel)
  const some = fed.filter((v) => v > 0), typical = median(some)
  const bins = d3.range(0, LAST, BIN).map((from) => ({ label: `${from + 1} to ${from + BIN}`, from, to: from + BIN }))
  return [{ label: 'zero', from: null, to: 0, count: fed.length - some.length, typical },
    ...[...bins, { label: `more than ${LAST}`, from: LAST, to: Infinity }].map((b) => ({ ...b, count: some.filter((v) => v > b.from && v <= b.to).length, typical }))]
}

export function draw(el, rows) {
  const f = frame(el, { height: 390, margin: { top: 28, left: 40, right: 12 } }), [zero, ...bins] = rows, total = sum(rows.map((d) => d.count))
  const w = f.w / (bins.length + 2.2), start = 2 * w, y = d3.scaleLinear([0, d3.max(rows, (d) => d.count) * 1.12], [f.h, 0])
  const x = d3.scaleLinear([0, LAST], [start, start + w * (bins.length - 1)])
  const left = (d) => (d === zero ? 0 : x(d.from)), wide = (d) => (d === zero ? w * 1.2 : w) - 2, middle = (d) => left(d) + wide(d) / 2

  legend(f, [{ label: 'Passed nothing', color: C.s2 }, { label: 'Passed some fuel', color: C.s1 }])
  yAxis(f, y, { label: 'Cases (one robot in one match)' })
  xAxis(f, x, { label: 'Fuel passed to partners in one match', values: d3.range(f.w < 500 ? 40 : 20, LAST, f.w < 500 ? 40 : 20), grid: false }).select('.domain').attr('d', `M${start},0H${f.w}`)
  f.g.append('line').attr('x2', wide(zero)).attr('y1', f.h).attr('y2', f.h).attr('stroke', C.axis)
  f.g.append('text').attr('class', 'strong').attr('x', middle(zero)).attr('y', f.h + 17).attr('text-anchor', 'middle').text('zero')
  f.g.append('text').attr('class', 'soft').attr('x', middle(bins.at(-1))).attr('y', f.h + 17).attr('text-anchor', 'middle').text(`${LAST}+`)

  const marks = f.g.append('g').selectAll('path').data(rows).join('path').attr('d', (d) => bar(left(d), y(d.count), wide(d), f.h - y(d.count), 'up')).attr('fill', (d) => (d === zero ? C.s2 : C.s1))
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', (d) => (d === zero ? 'strong' : 'soft')).attr('x', middle).attr('y', (d) => y(d.count) - 6).attr('text-anchor', 'middle')
    .text((d) => (d === zero ? `${d.count} (${fmt.pct(d.count / total)})` : d.count))
  tip(marks, (d) => ({ title: d === zero ? 'Passed nothing' : `${d.label} fuel passed`, rows: [['Cases', d.count], ['Share of all', fmt.pct1(d.count / total)]] }))
}

export function takeaway(rows) {
  const total = sum(rows.map((d) => d.count)), big = sum(rows.filter((d) => d.from >= 50).map((d) => d.count))
  return `In ${fmt.pct(rows[0].count / total)} of cases a robot passed nothing at all. When it did pass, the middle value was ${fmt.int(rows[0].typical)} fuel. Only ${fmt.pct(big / total)} of all cases were above 50.`
}
