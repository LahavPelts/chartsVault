import { d3, frame, xAxis, yAxis, refLine, legend, bar, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, top } from '../../../lib/data.js'
import { mean, quantile, random } from '../../../lib/stats.js'

export const meta = {
  id: '2020-38',
  title: 'Is the top scorer really the best?',
  question: 'If the event were played again, how often would the best scorer beat the second best?',
  form: 'Bootstrap distribution',
  family: 'prediction',
  data: 'scouting_6328_chezy2021.csv',
  scope: 'Chezy Champs, an off-season event in 2021: the two robots with the most scouted points, 10 qualification matches each, 5,000 simulated events',
  shape: '[{ from, to, share, first, second, gap, low, high }] one row per bar; first and second are teams, gap is the real difference',
  read: 'These are simulated events. For each one we drew 10 matches for each robot from its own real matches. The same match may be drawn twice and another not at all. Then we compared the two averages. This is called a bootstrap. A wide hill means that ten matches do not tell the two robots apart. Points were counted by scouts: autonomous, power cells and climb.',
  adapt: 'Set VALUE to any number per match, or put the two robots you cannot choose between in prepare().',
}

const VALUE = 'robot_points', TIMES = 5000, STEP = 4

export function prepare({ scouting_6328_chezy2021 }) {
  const robots = [...groupBy(scouting_6328_chezy2021, 'team')].map(([team, g]) => ({ team, points: g.map((r) => r[VALUE]), average: mean(g.map((r) => r[VALUE])) }))
  const [a, b] = top(robots, 2, 'average'), rng = random(2020)
  const again = (v) => d3.mean(v, () => v[Math.floor(rng() * v.length)])
  const gaps = d3.range(TIMES).map(() => again(a.points) - again(b.points)), [least, most] = d3.extent(gaps)
  const about = { first: a.team, second: b.team, gap: a.average - b.average, low: quantile(gaps, 0.025), high: quantile(gaps, 0.975) }
  return d3.range(Math.floor(least / STEP) * STEP, most, STEP)
    .map((from) => ({ from, to: from + STEP, share: gaps.filter((v) => v >= from && v < from + STEP).length / TIMES, ...about }))
}

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 500, f = frame(el, { height: 420, margin: { top: small ? 74 : 24, bottom: 94 } }), { first, second, gap, low, high } = rows[0]
  const x = d3.scaleLinear([rows[0].from, rows.at(-1).to], [0, f.w]), y = d3.scaleLinear([0, d3.max(rows, (d) => d.share)], [f.h, 0]).nice()
  legend(f, [{ label: `${first} ahead`, color: C.s1 }, { label: `${second} ahead`, color: C.s2 }])
  xAxis(f, x, { label: `Lead of ${first} in points per match`, format: (v) => fmt.signed(v, 0) })
  yAxis(f, y, { label: 'Share of simulated events', format: fmt.pct })
  const marks = f.g.append('g').selectAll('path').data(rows).join('path')
    .attr('d', (d) => bar(x(d.from) + 1, y(d.share), x(d.to) - x(d.from) - 2, f.h - y(d.share), 'up', 2)).attr('fill', (d) => (d.from >= 0 ? C.s1 : C.s2))
  tip(marks, (d) => ({ title: `${fmt.signed(d.from, 0)} to ${fmt.signed(d.to, 0)} points for ${first}`, rows: [['Simulated events', fmt.pct1(d.share)]] }))

  refLine(f, { x: 0, scale: x })
  const ahead = wins(rows)
  const say = (px, anchor, share, words) => {
    f.g.append('text').attr('class', 'strong halo').attr('x', px).attr('y', small ? -54 : 38).attr('text-anchor', anchor).style('font-size', small ? '18px' : '24px')
      .text(fmt.pct(share))
    f.g.append('text').attr('class', 'soft halo').attr('x', px).attr('y', small ? -39 : 54).attr('text-anchor', anchor).text(words)
  }
  say(f.w, 'end', ahead, `of events: ${first} ahead`)
  say(small ? 0 : 8, 'start', 1 - ahead, `of events: ${second} ahead`)

  // the range that holds 95 of 100 simulated events, with the real gap on it
  const g = f.g.append('g').attr('transform', `translate(0,${f.h + 58})`)
  g.append('path').attr('d', `M${x(low)},-5v10M${x(low)},0H${x(high)}M${x(high)},-5v10`).attr('stroke', C.ink).attr('stroke-width', 1.5).attr('fill', 'none')
  g.append('circle').attr('cx', x(gap)).attr('r', 5).attr('fill', C.ink).attr('stroke', C.surface).attr('stroke-width', 2)
  g.append('text').attr('class', 'soft').attr('x', x(gap)).attr('y', 20).attr('text-anchor', 'middle')
    .text(small ? `real gap ${fmt.signed(gap)}; line = 95 of 100 events` : `dot: real gap ${fmt.signed(gap)} points a match; line: 95 of 100 simulated events`)
}
const wins = (rows) => d3.sum(rows.filter((d) => d.from >= 0), (d) => d.share)

export function takeaway(rows) {
  const { first, second, gap, low, high } = rows[0], share = wins(rows)
  return `${first} scored ${fmt.one(gap)} points a match more than ${second}, and stays ahead in ${fmt.pct(share)} of the simulated events. ${low < 0 ? `But the gap could be anything from ${fmt.signed(low, 0)} to ${fmt.signed(high, 0)}, so ten matches cannot settle it. Look at other skills too.` : 'Even a bad draw keeps it in front, so the lead is real.'}`
}
