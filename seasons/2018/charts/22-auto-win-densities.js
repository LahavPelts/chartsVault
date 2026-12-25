import { d3, frame, xAxis, legend, crosshair, C, fmt } from '../../../lib/vault.js'
import { dropMissing } from '../../../lib/data.js'
import { kde } from '../../../lib/stats.js'

export const meta = {
  id: '2018-22',
  title: 'How much more do auto winners score?',
  question: 'How different are final scores after winning and after losing autonomous?',
  form: 'Overlaid density curves',
  family: 'distribution',
  data: 'season_matches.csv',
  scope: 'All of 2018, 15,480 matches where one alliance won autonomous',
  shape: '[{ group, score, density, below }] two groups on the same score steps',
  read: 'Each hill shows how often a final score happened; both hills have the same total area. Where the colours overlap, both groups reached the same scores. The dashed lines are the medians: half of the group scored more, half less. Matches with equal auto points are left out.',
  adapt: 'Change GROUPS to compare any two kinds of alliances, such as with and without a climb. Two or three groups stay readable, not more.',
}

const END = 600
// each group picks one score from a match, seen from the alliance that won or lost autonomous
const GROUPS = {
  'Won autonomous': (m) => (m.red_auto > m.blue_auto ? m.red : m.blue),
  'Lost autonomous': (m) => (m.red_auto > m.blue_auto ? m.blue : m.red),
}

export function prepare({ season_matches }) {
  const decided = dropMissing(season_matches, ['red_auto', 'blue_auto']).filter((m) => m.red_auto !== m.blue_auto)
  return Object.entries(GROUPS).flatMap(([group, score]) => {
    const values = d3.sort(decided, score).map(score), smooth = kde(values)
    const knots = d3.range(0, END + 1, 5), curve = d3.scaleLinear(knots, knots.map(smooth))   // every 5 points is enough, and fast
    return d3.range(END + 1).map((s) => ({ group, score: s, density: curve(s), below: d3.bisectRight(values, s) / values.length }))
  })
}

const scoreAt = (points, share) => points.find((d) => d.below >= share).score
const COLORS = [C.s1, C.s2]

export function draw(el, rows) {
  const f = frame(el, { height: 400, margin: { top: 36, left: 16, right: 16 } })
  const groups = d3.groups(rows, (d) => d.group).map(([name, points], i) => ({ name, points, color: COLORS[i], median: scoreAt(points, 0.5) }))
  const x = d3.scaleLinear(d3.extent(rows, (d) => d.score), [0, f.w]), y = d3.scaleLinear([0, d3.max(rows, (d) => d.density)], [f.h, 0])
  const area = d3.area((d) => x(d.score), f.h, (d) => y(d.density)), inOrder = d3.sort(groups, (g) => g.median)

  legend(f, groups.map((g) => ({ label: g.name, color: g.color })))
  f.g.append('text').attr('class', 'soft').attr('y', 14).text('Higher = more common')
  xAxis(f, x, { label: 'Final score of the alliance' })
  const hill = f.g.append('g').selectAll('g').data(groups).join('g')
  hill.append('path').attr('d', (g) => area(g.points)).attr('fill', (g) => g.color).attr('opacity', 0.35)
  hill.append('path').attr('d', (g) => area.lineY1()(g.points)).attr('fill', 'none').attr('stroke', (g) => g.color).attr('stroke-width', 2)
  hill.append('line').attr('class', 'ref').attr('x1', (g) => x(g.median)).attr('x2', (g) => x(g.median)).attr('y1', -8).attr('y2', f.h)

  // the two labels lean away from each other and the gap is written between the lines
  f.g.append('g').selectAll('text').data(inOrder).join('text').attr('class', 'strong').attr('y', -14)
    .attr('x', (g, i) => x(g.median) + (i ? -4 : 4)).attr('text-anchor', (g, i) => (i ? 'start' : 'end')).text((g) => `median ${fmt.int(g.median)}`)
  crosshair(f, { xs: groups[0].points.map((d) => d.score), x, dots: (v, i) => groups.map((g) => ({ y: y(g.points[i].density), color: g.color })) },
    (v, i) => ({ title: `More than ${v} points`, rows: groups.map((g) => [g.name, fmt.pct(1 - g.points[i].below), g.color]) }))
}

export function takeaway(rows) {
  const [won, lost] = d3.groups(rows, (d) => d.group).map(([, p]) => p), a = scoreAt(won, 0.5), b = scoreAt(lost, 0.5)
  const better = 1 - d3.least(lost, (d) => Math.abs(d.score - a)).below
  return `Alliances that won autonomous scored ${fmt.int(a)} in the middle match, those that lost it ${fmt.int(b)}: ${fmt.int(a - b)} points apart. Still, ${fmt.pct(better)} of the auto losers scored more than the typical auto winner.`
}
