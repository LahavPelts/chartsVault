import { d3, frame, bar, tip, C, fmt } from '../../../lib/vault.js'
import { uniqueBy } from '../../../lib/data.js'
import { rateInterval } from '../../../lib/stats.js'

export const meta = {
  id: '2023-40',
  title: 'When should we go to the charge station?',
  question: 'How many seconds before the end must a robot leave to be balanced in time?',
  form: 'Big number with context strip',
  family: 'cards',
  data: 'scouting_phoenix5654.csv',
  scope: 'Four Israeli events in 2023, every scouted robot with a leaving time',
  shape: '[{ seconds, from, to, tries, balanced, rate, low, high }] one row per leaving time, earliest first',
  read: 'The large number is the latest moment to leave that still works about as well as leaving earlier. The strip runs like the match clock, from left to right, and shows how many robots that left at each time ended balanced (engaged, on a level charge station). Thin lines show how sure we are (95% range). Robots that only parked, or stood on a tilted station, count as not balanced, and scouts wrote the time to the nearest few seconds.',
  adapt: 'Works for any last action with a starting time and a yes or no result: climbs, parking, a final shot. Change success() and TIMES.',
}

const TIMES = [30, 25, 20, 15, 10, 5, 0]   // seconds left; each one also covers 2 seconds before and after
const SLACK = 0.03                          // rates this close to the best count as equally good
const success = (r) => r.endgame === 'engaged'

export function prepare({ scouting_phoenix5654 }) {
  // a few robots were scouted twice in one match; one event has no match names, so its rows all stay
  const timed = uniqueBy(scouting_phoenix5654.filter((r) => r.endgame_start_seconds_left !== null), (r) => (r.match ? `${r.event} ${r.match} ${r.team}` : r))
  return TIMES.map((seconds) => {
    const own = timed.filter((r) => Math.abs(r.endgame_start_seconds_left - seconds) <= 2), balanced = own.filter(success).length
    return { seconds, from: seconds + 2, to: Math.max(0, seconds - 2), tries: own.length, balanced, ...rateInterval(balanced, own.length) }
  })
}

const answer = (rows) => { const best = d3.max(rows, (d) => d.rate); return rows.findLast((d) => d.rate >= best - SLACK) }

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 560, pick = answer(rows), f = frame(el, { height: 385, margin: { top: 8, right: 2, bottom: 40, left: 2 } })
  const x = d3.scaleBand(rows.map((d) => d.seconds), [0, f.w]).padding(0.16), top = 218, y = d3.scaleLinear([0, 1], [f.h, top])

  f.g.append('text').attr('class', 'strong').attr('x', -2).attr('y', 122).style('font-size', '120px').style('letter-spacing', '-4px').text(pick.seconds)
  const words = f.g.append('g').attr('transform', `translate(${String(pick.seconds).length * 65 + 14},0)`)
  words.append('text').attr('class', 'strong').attr('y', 58).style('font-size', wide ? '24px' : '18px').text('seconds left')
  words.append('text').attr('y', 86).style('font-size', wide ? '15px' : '12px').text(wide ? `${fmt.pct(pick.rate)} of the robots that left then ended balanced` : `${fmt.pct(pick.rate)} ended balanced`)
  words.append('text').attr('class', 'soft').attr('y', 108).style('font-size', wide ? '13px' : '11px')
    .text(wide ? 'The latest moment that works as well as leaving earlier' : 'as good as leaving earlier')

  f.g.append('text').attr('class', 'soft').attr('y', 170).text(wide ? 'Balanced at the end, by the time the robot left' : 'Balanced, by leaving time')
    .style('font-size', '12px')
  const marks = f.g.append('g').selectAll('path').data(rows).join('path').attr('d', (d) => bar(x(d.seconds), y(d.rate), x.bandwidth(), f.h - y(d.rate), 'up'))
    .attr('fill', (d) => (d === pick ? C.s1 : C.muted))
  f.g.append('g').attr('stroke', C.ink2).selectAll('line').data(rows).join('line').attr('x1', (d) => x(d.seconds) + x.bandwidth() / 2)
    .attr('x2', (d) => x(d.seconds) + x.bandwidth() / 2).attr('y1', (d) => y(d.high)).attr('y2', (d) => y(d.low))
  const label = f.g.append('g').attr('text-anchor', 'middle').selectAll('g').data(rows).join('g')
    .attr('transform', (d) => `translate(${x(d.seconds) + x.bandwidth() / 2},0)`)
  label.append('text').attr('class', (d) => (d === pick ? 'strong' : null)).attr('y', (d) => y(d.high) - 6).style('font-size', '13px').text((d) => fmt.pct(d.rate))
  label.append('text').attr('class', (d) => (d === pick ? 'strong' : null)).attr('y', f.h + 17).style('font-size', '13px').text((d) => d.seconds)
  f.g.append('line').attr('x2', f.w).attr('y1', f.h).attr('y2', f.h).attr('stroke', C.axis)
  f.g.append('text').attr('class', 'soft').attr('y', f.h + 36).text('← earlier')
  f.g.append('text').attr('class', 'soft').attr('x', f.w).attr('y', f.h + 36).attr('text-anchor', 'end').text('seconds left, end of match →')
  tip(marks, (d) => ({
    title: `Left with ${d.from} to ${d.to} seconds to go`,
    rows: [['Robots', d.tries], ['Balanced', d.balanced], ['Success', fmt.pct(d.rate)], ['95% range', `${fmt.pct(d.low)} to ${fmt.pct(d.high)}`]],
  }))
}

export function takeaway(rows) {
  const pick = answer(rows), later = rows.slice(rows.indexOf(pick) + 1), tries = d3.sum(rows, (d) => d.tries)
  if (!later.length) return `Leaving late did not hurt in these ${tries} tries: even at ${pick.seconds} seconds, ${fmt.pct(pick.rate)} ended balanced.`
  return `Of the robots that left with ${pick.seconds} seconds to go, ${fmt.pct(pick.rate)} got balanced, as good as leaving earlier. At ${later[0].seconds} seconds it falls to ${fmt.pct(later[0].rate)}${later[1] ? ` and at ${later[1].seconds} to ${fmt.pct(later[1].rate)}` : ''} (${tries} tries).`
}
