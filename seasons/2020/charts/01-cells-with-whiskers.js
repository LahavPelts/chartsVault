import { d3, frame, xAxis, yAxis, legend, bar, tip, roomFor, inkOn, C, fmt } from '../../../lib/vault.js'
import { groupBy, top } from '../../../lib/data.js'
import { bootstrap, quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2020-01',
  title: 'How sure are we who shoots best?',
  question: 'Which of the top scorers are really better, and which ones could just have had a lucky day?',
  form: 'Bars with confidence whiskers',
  family: 'comparison',
  data: 'scouting_6328_chezy2021.csv',
  scope: 'Chezy Champs, an off-season event in October 2021 with the 2020 game: 65 qualification matches, the 12 robots that scored most',
  shape: '[{ team, matches, value, low, high, close }] one row per robot, best first. close = cannot be separated from the leader',
  read: 'A bar is the average number of power cells (the foam balls) a robot scored in a match, counted by scouts. The thin line is the 95% range: with so few matches, the true average is probably somewhere on that line. We find it by drawing the robot’s own matches again and again at random (a bootstrap).',
  adapt: 'Works for any count per robot and match. Change VALUE to your column. More matches make the lines shorter.',
}

const VALUE = 'cells'
const SHOW = 12

export function prepare({ scouting_6328_chezy2021: scouting }) {
  const robots = [...groupBy(scouting, 'team')].map(([team, g]) => {
    const b = bootstrap(g.map((r) => r[VALUE]), undefined, { times: 4000, seed: team })
    return { team, matches: g.length, value: b.value, low: b.low, high: b.high, samples: b.samples }
  })
  const best = top(robots, SHOW, 'value')
  // a robot is close when "the leader is better" is not true in at least 97.5% of the random draws
  return best.map(({ samples, ...d }) => ({ ...d, close: quantile(best[0].samples.map((s, i) => s - samples[i]), 0.025) <= 0 }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 26 + rows.length * 28 + 44, margin: { top: 4, left: roomFor(rows.map((d) => d.team)), right: 20 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.high)], [0, f.w]).nice()
  const y = d3.scaleBand(rows.map((d) => d.team), [0, f.h]).padding(0.34)
  const mid = (d) => y(d.team) + y.bandwidth() / 2, color = (d) => (d.close ? C.s1 : C.muted)

  legend(f, [{ label: 'Could be the best shooter', color: C.s1 }, { label: 'Clearly behind the leader', color: C.muted }, { label: '95% range', color: C.ink, shape: 'line' }])
  xAxis(f, x, { label: 'Power cells scored per match', grid: true })
  yAxis(f, y)

  const marks = f.g.append('g').selectAll('path').data(rows).join('path')
    .attr('d', (d) => bar(0, y(d.team), x(d.value), y.bandwidth())).attr('fill', color)
  f.g.append('g').attr('stroke', C.ink).attr('stroke-width', 1.5).attr('fill', 'none').style('pointer-events', 'none').selectAll('path').data(rows).join('path')
    .attr('d', (d) => `M${x(d.low)},${mid(d)}H${x(d.high)}M${x(d.low)},${mid(d) - 4}v8M${x(d.high)},${mid(d) - 4}v8`)
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(rows).join('text').attr('x', 6).attr('y', (d) => mid(d) + 4)
    .attr('class', 'strong').style('fill', (d) => inkOn(color(d))).text((d) => fmt.one(d.value))
  tip(marks, (d) => ({ title: d.team, rows: [['Average', fmt.one(d.value), color(d)], ['95% range', `${fmt.one(d.low)} to ${fmt.one(d.high)}`], ['Matches', d.matches]] }))
}

export function takeaway(rows) {
  const lead = rows[0], rivals = rows.filter((d) => d.close).length - 1
  const range = `${lead.team} has the best average, ${fmt.one(lead.value)} cells, but its true level could be anywhere from ${fmt.int(lead.low)} to ${fmt.int(lead.high)}.`
  if (!rivals) return `${range} Even so, every other robot is clearly behind.`
  return `${range} ${rivals === 1 ? 'One other robot' : `${rivals} other robots`} could be just as good: ${lead.matches} matches are not enough to separate them.`
}
