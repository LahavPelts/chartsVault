import { d3, frame, xAxis, yAxis, legend, nearest, labelPoints, C, fmt } from '../../../lib/vault.js'
import { robotRows, summarise } from '../../../lib/data.js'

export const meta = {
  id: '2026-37',
  title: 'Who won more matches than expected?',
  question: 'Which records are better than the predictions, and which teams deserve a second look?',
  form: 'Expected versus actual wins',
  family: 'prediction',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Curie division 2026, all robots, qualification matches only',
  shape: '[{ team, name, matches, expected, wins, extra }] one row per robot; extra is wins minus expected wins; team and name are empty for robots far below the line',
  read: 'Before every match there is a predicted chance to win, calculated from the ratings of all six robots. Add up these chances over all matches of a robot and you get its expected wins. On the diagonal a record is exactly as predicted. Above it, a team won more: good luck, good plans, or a robot that is better than its rating. Below it, the record looks worse than the robot is, so check your scouting before you cross it off the pick list. A tie counts as half a win. Official results; the ratings come from Statbotics.',
  adapt: 'Change EVENT. It needs a win chance per match; your own prediction works as well.',
}

const EVENT = '2026cur', NAMED = 6, FAR = 1.5   // wins above or below the line that count as clearly different

export function prepare({ matches, teams }) {
  const names = new Map(teams.filter((t) => t.event === EVENT).map((t) => [t.team, t.name])), points = { W: 1, T: 0.5, L: 0 }
  const rows = summarise(robotRows(matches.filter((m) => m.event === EVENT && m.level === 'qm')), 'team', {
    matches: (g) => g.length, expected: (g) => d3.sum(g, (r) => r.win_prob), wins: (g) => d3.sum(g, (r) => points[r.result]),
  })
  return d3.sort(rows.map((d) => ({ ...d, name: names.get(d.team), extra: d.wins - d.expected })), (d) => -d.extra)
    .map((d) => (d.extra > -FAR ? d : { ...d, team: null, name: null }))   // bad luck is counted, not named
}

export function draw(el, rows) {
  const f = frame(el, { height: 470, margin: { top: 26, right: 16 } }), small = f.w < 420, r = small ? 4.5 : 6, top = d3.max(rows, (d) => Math.max(d.wins, d.expected)) + 0.5
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.expected) + 0.5], [0, f.w]), y = d3.scaleLinear([-0.4, top], [f.h, 0]), px = (d) => x(d.expected), py = (d) => y(d.wins), end = Math.min(x.domain()[1], top)
  const kind = (d) => (d.extra >= FAR ? C.s2 : d.extra <= -FAR ? C.s1 : C.muted)
  legend(f, [{ label: `${FAR} or more extra wins`, color: C.s2, shape: 'dot' }, { label: `${FAR} or more wins short`, color: C.s1, shape: 'dot' }, { label: 'about as expected', color: C.muted, shape: 'dot' }])
  xAxis(f, x, { label: 'Expected wins' })
  yAxis(f, y, { label: 'Real wins', values: d3.range(0, top, 2) })

  f.g.append('line').attr('class', 'ref').attr('x1', x(0)).attr('y1', y(0)).attr('x2', x(end)).attr('y2', y(end))
  const note = (dx, dy, anchor, text) => f.g.append('text').attr('class', 'soft halo').attr('x', dx).attr('y', dy).attr('text-anchor', anchor).style('font-size', small ? '11px' : '13px').text(text)
  note(6, 12, 'start', small ? 'Won more' : 'Won more than expected')
  note(f.w, y(0) - 4, 'end', small ? 'Better than the record' : 'Better than their record')
  const lucky = rows.slice(0, small ? 3 : NAMED)
  f.g.append('g').attr('stroke', C.s2).attr('stroke-width', 1.5).selectAll('line').data(lucky).join('line').attr('x1', px).attr('x2', px).attr('y1', py).attr('y2', (d) => y(d.expected))
  f.g.append('g').selectAll('circle').data(d3.sort(rows, (d) => Math.abs(d.extra))).join('circle').attr('cx', px).attr('cy', py).attr('r', r).attr('fill', kind).attr('stroke', C.surface).attr('stroke-width', 1.5)
  labelPoints(f, lucky, { x: px, y: py, r, size: 12, text: (d) => d.team, avoid: rows, cls: 'strong' })
  nearest(f, rows, { x: px, y: py, r }, (d) => ({ title: d.team ? `${d.team} ${d.name}` : 'Better than its record', rows: [['Real wins', fmt.auto(d.wins)], ['Expected wins', fmt.one(d.expected)], ['Difference', fmt.signed(d.extra)], ['Matches', d.matches]] }))
}

export function takeaway(rows) {
  const lead = rows[0], near = rows.filter((d) => Math.abs(d.extra) < 1).length, short = rows.filter((d) => d.extra <= -FAR).length
  return `${lead.team} won ${fmt.auto(lead.wins)} matches with ${fmt.one(lead.expected)} expected, the biggest surprise of the event. ${near} of ${rows.length} robots finished within one win of the prediction, and ${short} won at least ${FAR} fewer than expected, so they may be better than their record.`
}
