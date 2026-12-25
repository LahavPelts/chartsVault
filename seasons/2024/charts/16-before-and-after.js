import { d3, frame, xAxis, yAxis, labelPoints, legend, nearest, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2024-16',
  title: 'Did robots play as their videos promised?',
  question: 'How far did each robot move between video scouting before the championship and its real matches there?',
  form: 'Arrow scatter',
  family: 'relationship',
  data: ['scouting_4099_prescout.csv', 'scouting_4099.csv'],
  scope: 'Curie Division 2024, robots with 4 or more videos and 5 or more scouted matches',
  shape: '[{ team, videos, matches, from: [speaker, amp], to: [speaker, amp], change }] one row per robot, biggest gain first',
  read: 'Each arrow is a robot. It starts at the average from videos of earlier events and ends at the average from its championship matches. Right means more speaker notes, up means more amp notes, both in teleop (the driver-controlled part). Averages of about five matches jump around by luck, so short arrows mean little. Only the big gains are named. All notes were counted by scouts.',
  adapt: 'Compare any two moments: first and second event, day one and day two. Give each robot a from and a to.',
}

const EVENT = '2024cur', MIN_VIDEOS = 4, MIN_MATCHES = 5
const BIG = 2   // notes per match, speaker and amp together

const average = (g) => [mean(g.map((r) => r.tele_speaker)), mean(g.map((r) => r.tele_amp))]

export function prepare({ scouting_4099_prescout, scouting_4099 }) {
  const videos = groupBy(scouting_4099_prescout, 'team')
  const played = groupBy(scouting_4099.filter((r) => r.event === EVENT && r.on_schedule && r.entry === 1), 'team')
  const rows = [...played].filter(([team, g]) => g.length >= MIN_MATCHES && videos.get(team)?.length >= MIN_VIDEOS).map(([team, g]) => {
    const from = average(videos.get(team)), to = average(g)
    return { team, videos: videos.get(team).length, matches: g.length, from, to, change: d3.sum(to) - d3.sum(from) }
  })
  return sortBy(rows, 'change', 'desc')
}

export function draw(el, rows) {
  const f = frame(el, { height: 460, margin: { top: 26 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => Math.max(d.from[0], d.to[0]))], [12, f.w]).nice()
  const y = d3.scaleLinear([0, d3.max(rows, (d) => Math.max(d.from[1], d.to[1]))], [f.h - 12, 10]).nice()
  const gain = (d) => d.change >= BIG, loss = (d) => d.change <= -BIG, big = (d) => gain(d) || loss(d), color = (d) => (gain(d) ? C.s1 : loss(d) ? C.s2 : C.muted)
  const arrow = (d) => {
    const [x0, y0, x1, y1] = [x(d.from[0]), y(d.from[1]), x(d.to[0]), y(d.to[1])], a = Math.atan2(y1 - y0, x1 - x0), s = big(d) ? 9 : 7
    const wing = (turn) => `${x1 - s * Math.cos(a + turn)},${y1 - s * Math.sin(a + turn)}`
    return `M${x0},${y0}L${x1},${y1}M${wing(0.5)}L${x1},${y1}L${wing(-0.5)}`
  }

  legend(f, [
    { label: `${BIG} or more notes better than on video`, color: C.s1, shape: 'line' },
    { label: `${BIG} or more notes worse`, color: C.s2, shape: 'line' },
    { label: 'Small change', color: C.muted, shape: 'line' },
    { label: 'Ring: on video, arrowhead: championship', color: C.ink2, shape: 'ring' },
  ])
  xAxis(f, x, { label: 'Speaker notes per match' })
  yAxis(f, y, { label: 'Amp notes per match' })
  const order = d3.sort(rows, (d) => gain(d) - 0.5 * !big(d))   // big gains are drawn last, on top
  f.g.append('g').selectAll('path').data(order).join('path').attr('d', arrow).attr('fill', 'none')
    .attr('stroke', color).attr('stroke-width', (d) => (gain(d) ? 3 : loss(d) ? 2 : 1.25)).attr('stroke-linecap', 'round').attr('stroke-linejoin', 'round')
  f.g.append('g').selectAll('circle').data(order).join('circle')
    .attr('cx', (d) => x(d.from[0])).attr('cy', (d) => y(d.from[1])).attr('r', (d) => (big(d) ? 4 : 2.5)).attr('fill', C.surface).attr('stroke', color)
    .attr('stroke-width', (d) => (big(d) ? 2 : 1.5))
  const tx = (d) => x(d.to[0]), ty = (d) => y(d.to[1])
  labelPoints(f, rows.filter(gain), { x: tx, y: ty, text: (d) => d.team, cls: 'strong', avoid: rows })
  nearest(f, rows, { x: tx, y: ty }, (d) => ({ title: loss(d) ? 'One robot' : `Team ${d.team}`, rows: [
    [`Speaker, ${d.videos} videos`, fmt.one(d.from[0])], [`Speaker, ${d.matches} matches`, fmt.one(d.to[0])],
    [`Amp, ${d.videos} videos`, fmt.one(d.from[1])], [`Amp, ${d.matches} matches`, fmt.one(d.to[1])]] }))
}

export function takeaway(rows) {
  const up = rows.filter((d) => d.change > 0).length, better = rows.filter((d) => d.change >= BIG).length, worse = rows.filter((d) => d.change <= -BIG).length
  const typical = mean(rows.map((d) => d.change))
  return `${up} of ${rows.length} robots scored more notes at the championship than in their videos. The average change was ${fmt.signed(typical)} notes a match: ${worse} dropped by ${BIG} or more, only ${better} gained that much. ${rows[0].team} surprised the most with ${fmt.signed(rows[0].change)}.`
}
