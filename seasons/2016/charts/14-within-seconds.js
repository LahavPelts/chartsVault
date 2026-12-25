import { d3, frame, xAxis, yAxis, bar, tip, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2016-14',
  title: 'How many crossings are done within two seconds?',
  question: 'After a robot starts to cross a defense, how soon is it on the other side?',
  form: 'Cumulative histogram',
  family: 'distribution',
  data: 'cycles_citrus1678.csv',
  scope: 'Four events in 2016, 7,307 successful crossings',
  shape: '[{ seconds, done, crossings, share }] one row per time step',
  read: 'Each column shows the share of crossings that were finished by that time, so columns can only grow. Where they grow fast, many crossings end. People timed these with two taps on a tablet: very short times are often late taps, and a few long ones are forgotten taps.',
  adapt: 'Use it when the question is "how many within X?", for example cycle times. Change ANSWER, and the title, to the time you care about.',
}

const ANSWER = 2   // seconds, the highlighted column
const STEP = 0.25
const LAST = 5     // slower crossings still count in the total

export function prepare({ cycles_citrus1678 }) {
  const seconds = cycles_citrus1678.filter((r) => r.success === 1).map((r) => r.seconds)
  return d3.range(STEP, LAST + STEP / 2, STEP).map((limit) => {
    const done = seconds.filter((s) => s <= limit).length
    return { seconds: limit, done, crossings: seconds.length, share: done / seconds.length }
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 360, margin: { top: 26, left: 44, right: 6 } })
  const x = d3.scaleBand(rows.map((d) => d.seconds), [0, f.w]).padding(0.12), y = d3.scaleLinear([0, 1.04], [f.h, 0])
  const answer = rows.find((d) => d.seconds === ANSWER)

  xAxis(f, x, { label: 'Seconds since the crossing started', values: rows.map((d) => d.seconds).filter(Number.isInteger) }).classed('names', false)
  yAxis(f, y, { label: 'Crossings finished by then', format: fmt.pct, ticks: 5 })
  const marks = f.g.append('g').selectAll('path').data(rows).join('path')
    .attr('d', (d) => bar(x(d.seconds), y(d.share), x.bandwidth(), f.h - y(d.share), 'up')).attr('fill', (d) => (d === answer ? C.s1 : C.muted))
  f.g.append('text').attr('class', 'strong').attr('text-anchor', 'middle').style('font-size', '15px')
    .attr('x', x(ANSWER) + x.bandwidth() / 2).attr('y', y(answer.share) - 8).text(fmt.pct(answer.share))
  tip(marks, (d) => ({
    title: `Within ${d.seconds} second${d.seconds === 1 ? '' : 's'}`,
    rows: [['Finished', fmt.pct1(d.share)], ['Crossings', `${fmt.int(d.done)} of ${fmt.int(d.crossings)}`]],
  }))
}

export function takeaway(rows) {
  const at = (s) => rows.find((d) => d.seconds === s), last = rows.at(-1)
  return `${fmt.pct(at(ANSWER).share)} of successful crossings are done within ${ANSWER} seconds, and ${fmt.pct(at(1).share)} within the first one. Only ${fmt.pct1(1 - last.share)} need more than ${last.seconds} seconds, often because the robot got stuck or the timer was stopped late.`
}
