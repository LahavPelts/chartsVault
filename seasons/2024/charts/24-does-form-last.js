import { d3, frame, xAxis, yAxis, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { mean, quantile, random } from '../../../lib/stats.js'

export const meta = {
  id: '2024-24',
  title: 'Does a good match mean the next is good too?',
  question: 'After a robot plays above its own average, does it stay above it in the matches that follow?',
  form: 'Autocorrelation chart',
  family: 'time',
  data: 'scouting_wildstang.csv',
  scope: 'Two regionals and Newton Division 2024, robots with 8 or more scouted matches at an event',
  shape: '[{ lag, link, low, high, robots }] one row per distance in matches; low and high are the limits of pure luck',
  read: 'Each stem compares a robot’s teleop notes with its own notes 1, 2, 3 ... matches later. A link of +1 would mean good matches always follow good ones, 0 means no link, below 0 means good follows bad. Between the dashed limits is what luck alone gives: we simulated it by shuffling the order of each robot’s matches 1,000 times, and 0 is the average of those shuffles. With six stems, one just outside can still be chance.',
  adapt: 'Try climbs, auto notes or driver ratings: change notes(). You need many robots, because one robot has far too few matches.',
}

const LAGS = [1, 2, 3, 4, 5, 6], MIN_MATCHES = 8, SHUFFLES = 1000
const notes = (r) => r.tele_speaker_made + r.tele_amp_made

/** Average link between values `lag` places apart, measured around each robot's own mean. */
function link(series, lag) {
  let together = 0, spread = 0
  for (const v of series) {
    const m = d3.mean(v)
    let s = 0
    for (let i = lag; i < v.length; i++) s += (v[i] - m) * (v[i - lag] - m)
    together += s / (v.length - lag)
    spread += d3.mean(v, (x) => (x - m) ** 2)
  }
  return together / spread
}

export function prepare({ scouting_wildstang }) {
  const seen = scouting_wildstang.filter((r) => !r.set_aside_by_team)
  const series = [...groupBy(sortBy(seen, 'match_number'), (r) => `${r.event} ${r.team}`).values()].filter((g) => g.length >= MIN_MATCHES).map((g) => g.map(notes))
  const mix = d3.shuffler(random(1))
  const luck = d3.range(SHUFFLES).map(() => { const mixed = series.map((v) => mix([...v])); return LAGS.map((lag) => link(mixed, lag)) })
  // short series lean below zero even when shuffled, so everything is measured from the shuffled average
  return LAGS.map((lag, i) => {
    const sims = luck.map((l) => l[i]), zero = mean(sims)
    return { lag, link: link(series, lag) - zero, low: quantile(sims, 0.025) - zero, high: quantile(sims, 0.975) - zero, robots: series.length }
  })
}

const outside = (d) => d.link < d.low || d.link > d.high

export function draw(el, rows) {
  const f = frame(el, { height: 360, margin: { top: 26 } })
  const x = d3.scalePoint(rows.map((d) => d.lag), [0, f.w]).padding(0.5), most = Math.max(0.32, 1.3 * d3.max(rows, (d) => Math.abs(d.link)))
  const y = d3.scaleLinear([-most, most], [f.h, 0]), step = x.step() / 2
  const color = (d) => (outside(d) ? C.s2 : C.s1), edge = (key) => rows.map((d) => `M${x(d.lag) - step},${y(d[key])}h${step * 2}`).join('')

  legend(f, [
    { label: 'Inside the limits', color: C.s1, shape: 'dot' },
    { label: 'Outside', color: C.s2, shape: 'dot' },
    { label: '95% limits of luck (simulated)', color: C.ink2, shape: 'dash' },
  ])
  f.g.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.lag) - step).attr('width', step * 2).attr('y', (d) => y(d.high))
    .attr('height', (d) => y(d.low) - y(d.high)).attr('fill', C.faint)
  xAxis(f, x, { label: 'Matches later' })
  yAxis(f, y, { label: 'Link with the earlier match', format: (v) => fmt.signed(v) })
  f.g.append('path').attr('class', 'ref').attr('d', edge('low') + edge('high'))
  f.g.append('line').attr('x2', f.w).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', C.ink2)
  f.g.append('g').selectAll('line').data(rows).join('line').attr('x1', (d) => x(d.lag)).attr('x2', (d) => x(d.lag)).attr('y1', y(0)).attr('y2', (d) => y(d.link))
    .attr('stroke', color).attr('stroke-width', 3)
  const marks = f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.lag)).attr('cy', (d) => y(d.link)).attr('r', 7).attr('fill', color)
    .attr('stroke', C.surface).attr('stroke-width', 2)
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong halo').attr('text-anchor', 'middle').attr('x', (d) => x(d.lag))
    .attr('y', (d) => (d.link < 0 ? y(Math.min(d.link, d.low)) + 20 : y(Math.max(d.link, d.high)) - 10)).text((d) => fmt.signed(d.link, 2))
  tip(marks, (d) => ({
    title: d.lag === 1 ? 'The next match' : `${d.lag} matches later`,
    rows: [['Link', fmt.signed(d.link, 2)], ['Luck alone', `${fmt.signed(d.low, 2)} to ${fmt.signed(d.high, 2)}`], ['Robots, counted at each event', d.robots]],
  }))
}

export function takeaway(rows) {
  const next = rows[0], far = rows.filter(outside)
  const answer = outside(next) ? (next.link > 0 ? 'Yes, a little' : 'No, the opposite') : 'Not really'
  return `${answer}: the link with the next match is ${fmt.signed(next.link, 2)}, ${outside(next) ? 'more than' : 'no more than'} luck gives. Of ${rows.length} distances, ${far.length} ${far.length === 1 ? 'is' : 'are'} outside the limits. Trust a robot’s average more than its last match.`
}
