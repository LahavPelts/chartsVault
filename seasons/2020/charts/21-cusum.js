import { d3, frame, xAxis, yAxis, tip, C, fmt } from '../../../lib/vault.js'
import { robotRows, sortBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2020-21',
  title: 'When did this team start to beat predictions?',
  question: 'At which match did a team’s alliances begin to score more than expected?',
  form: 'CUSUM chart',
  family: 'time',
  data: 'matches.csv',
  scope: 'Team 4661, two Israeli district events 2020, 26 matches, official scores',
  shape: '[{ label, event, extra, total }] one row per match of the team, in the order played',
  read: 'CUSUM means cumulative sum. After each match we add how many points the team’s alliance scored above or below the prediction made before the match. Points from the other side’s fouls are left out. Predictions ran a little high for everybody, so the average difference of all alliances at the event is taken out first. Flat means as expected, a climbing line means better than expected. The turning point is where the line is furthest below the straight dashed line from start to end. Partners change every match, so one step says little; a long climb says a lot.',
  adapt: 'Set TEAM and EVENTS. Any number per match works in place of the score: cells, cycles, climb points.',
}

const TEAM = 4661
const EVENTS = { '2020isde1': 'Event 1', '2020isde2': 'Event 2' }

export function prepare({ matches }) {
  const extra = (m) => m.score - m.foul - m.pred_score   // points from the other side's fouls are not the team's work
  // predictions run a little high for everybody, so the event average of the same number is taken out
  const usual = Object.fromEntries(Object.keys(EVENTS).map((e) => [e, mean(matches.filter((m) => m.event === e).map(extra))]))
  let total = 0
  return sortBy(robotRows(matches).filter((m) => m.team === TEAM && m.event in EVENTS), 'time').map((m) => {
    const more = extra(m) - usual[m.event]
    return { team: m.team, event: EVENTS[m.event], label: m.match, playoff: m.level !== 'qm', extra: more, total: (total += more) }
  })
}

/** Index of the last match before the change: the point furthest below the straight line from 0 to the final total. */
const turn = (rows) => d3.minIndex(rows, (d, i) => d.total - (rows.at(-1).total * (i + 1)) / rows.length)

export function draw(el, rows) {
  const f = frame(el, { height: 420, margin: { top: 30, right: 28 } })
  const points = [{ total: 0 }, ...rows], at = turn(rows) + 1
  const x = d3.scaleLinear([0, rows.length], [0, f.w]), y = d3.scaleLinear(d3.extent(points, (d) => d.total), [f.h, 0]).nice()
  const line = d3.line((d) => x(points.indexOf(d)), (d) => y(d.total))

  const second = rows.findIndex((d) => d.event !== rows[0].event)
  f.g.append('rect').attr('x', x(second + 0.5)).attr('width', f.w - x(second + 0.5)).attr('height', f.h).attr('fill', C.faint)
  f.g.append('text').attr('class', 'soft').attr('x', x(second + 0.5) + 8).attr('y', 16).text(rows.at(-1).event)
  f.g.append('text').attr('class', 'soft').attr('x', 8).attr('y', 16).text(rows[0].event)
  xAxis(f, x, { label: 'Matches played, both events' })
  yAxis(f, y, { label: 'Points above prediction, added up', format: (v) => fmt.signed(v, 0) })

  f.g.append('line').attr('class', 'ref').attr('x1', 0).attr('y1', y(0)).attr('x2', f.w).attr('y2', y(points.at(-1).total))
  f.g.append('path').attr('d', line(points.slice(0, at + 1))).attr('fill', 'none').attr('stroke', C.muted).attr('stroke-width', 2.5)
  f.g.append('path').attr('d', line(points.slice(at))).attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 2.5)
  const marks = f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d, i) => x(i + 1)).attr('cy', (d) => y(d.total))
    .attr('r', (d, i) => (i + 1 === at ? 7 : 4.5)).attr('fill', (d, i) => (i + 1 === at ? C.s2 : i + 1 > at ? C.s1 : C.muted)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  f.g.append('text').attr('class', 'strong halo').attr('text-anchor', 'middle').attr('x', x(at)).attr('y', y(points[at].total) + 24).style('font-size', '12px')
    .text(`turning point: match ${at}`)
  if (f.w > 500) f.g.append('text').attr('class', 'soft halo').attr('text-anchor', 'end').attr('x', x(second) - 12)
    .attr('y', y((points.at(-1).total * second) / rows.length) - 6).text('the same gain in every match')
  tip(marks, (d) => ({ title: `${d.event}, ${d.label}`, rows: [['Against prediction', `${fmt.signed(d.extra, 0)} points`], ['Added up so far', fmt.signed(d.total, 0)]] }))
}

export function takeaway(rows) {
  const at = turn(rows), per = (g) => mean(g.map((d) => d.extra)), before = rows.slice(0, at + 1), after = rows.slice(at + 1)
  const near = Math.max(1, Math.ceil(Math.abs(per(before))))
  return `For ${before.length} matches the alliances of ${rows[0].team} stayed within ${near} ${near === 1 ? 'point' : 'points'} of the prediction on average. ` +
    `From ${after[0].label} of ${after[0].event.toLowerCase()} they beat it by ${fmt.int(per(after))} points per match on average over the last ${after.length} matches.`
}
