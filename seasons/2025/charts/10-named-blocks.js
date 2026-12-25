import { d3, frame, xAxis, legend, tip, inkOn, C, fmt } from '../../../lib/vault.js'
import { groupBy, robotRows, sortBy } from '../../../lib/data.js'
import { median } from '../../../lib/stats.js'

export const meta = {
  id: '2025-10',
  title: 'Which robots play in the same league?',
  question: 'How many robots are in each strength group, and who are they?',
  form: 'Histogram of named blocks',
  family: 'distribution',
  data: ['teams.csv', 'matches.csv'],
  scope: 'Pacific Northwest district championship 2025, all 50 robots',
  shape: '[{ team, name, value, group, playoffs }] one row per robot, best first',
  read: 'Every block is one robot, stacked over its rating. The rating is EPA, the points a robot adds in one match. A tall column means many robots are alike. Teal robots played in the playoffs, grey ones did not. Blocks have a team number only in the better half of the event, and the best robot of a column is at its top.',
  adapt: 'Works for any one number per robot. Change STEP so that the tallest column has 8 to 15 blocks.',
}

const EVENT = '2025pncmp'
const STEP = 10   // points in one column

export function prepare({ teams, matches }) {
  const playoffs = new Set(robotRows(matches.filter((m) => m.event === EVENT && m.level !== 'qm')).map((r) => r.team))
  return sortBy(teams.filter((t) => t.event === EVENT), 'epa', 'desc')
    .map((t) => ({ team: t.team, name: t.name, value: t.epa, group: Math.floor(t.epa / STEP) * STEP, playoffs: playoffs.has(t.team) }))
}

export function draw(el, rows) {
  const columns = [...groupBy(rows, 'group')], tallest = d3.max(columns, ([, g]) => g.length), high = 24
  const f = frame(el, { height: tallest * high + 74, margin: { top: 22, left: 14, right: 14 } })
  const x = d3.scaleLinear([d3.min(rows, (d) => d.group), d3.max(rows, (d) => d.group) + STEP], [0, f.w]), middle = median(rows.map((d) => d.value))
  const width = x(STEP) - x(0), fill = (d) => (d.playoffs ? C.s1 : C.muted)
  legend(f, [{ label: 'Played in the playoffs', color: C.s1 }, { label: 'Did not', color: C.muted }])
  f.head.append('div').text('No number: lower half of the event')
  xAxis(f, x, { label: 'Points added per match (EPA)', values: d3.range(x.domain()[0], x.domain()[1] + 1, STEP) })

  // the best robot of a column is at its top
  const blocks = columns.flatMap(([, g]) => g.map((d, i) => ({ ...d, level: g.length - 1 - i })))
  const top = (d) => f.h - (d.level + 1) * high
  const marks = f.g.append('g').selectAll('rect').data(blocks).join('rect').attr('x', (d) => x(d.group) + 1).attr('y', top).attr('width', width - 2)
    .attr('height', high - 2).attr('rx', 2).attr('fill', fill)
  f.g.append('g').style('pointer-events', 'none').attr('text-anchor', 'middle').selectAll('text').data(blocks.filter((d) => d.value >= middle)).join('text')
    .attr('x', (d) => x(d.group) + width / 2).attr('y', (d) => top(d) + 15).style('font-weight', 600).style('font-size', width > 40 ? '12px' : '10px')
    .style('fill', (d) => inkOn(fill(d))).text((d) => d.team)
  f.g.append('g').attr('text-anchor', 'middle').selectAll('text').data(columns).join('text').attr('class', 'soft').attr('x', ([from]) => x(from) + width / 2)
    .attr('y', ([, g]) => f.h - g.length * high - 6).text(([, g]) => g.length)
  tip(marks, (d) => ({ title: d.value >= middle ? `${d.team} ${d.name}` : 'A robot in the lower half', rows: [['Points per match', fmt.one(d.value)], ['Playoffs', d.playoffs ? 'yes' : 'no']] }))
}

export function takeaway(rows) {
  const columns = [...groupBy(rows, 'group')], [from, big] = d3.greatest(columns, ([, g]) => g.length), first = columns[0][1], last = d3.min(rows.filter((d) => d.playoffs), (d) => d.value)
  const alone = first.length === 1 ? `${first[0].team} is in a league of its own at ${fmt.one(first[0].value)} points a match` : `${first.map((d) => d.team).join(', ')} share the top group`
  return `${alone}. The biggest group is ${from} to ${from + STEP}, with ${big.length} of ${rows.length} robots. No robot under ${fmt.one(last)} points reached the playoffs.`
}
