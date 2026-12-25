import { d3, frame, xAxis, yAxis, refLine, legend, choose, memory, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy, top } from '../../../lib/data.js'
import { mean, weightedMean } from '../../../lib/stats.js'

export const meta = {
  id: '2024-21',
  title: 'What is this robot worth right now?',
  question: 'Does the plain average hide that a robot is playing better, or worse, than it did at the start?',
  form: 'Recency-weighted average',
  family: 'time',
  data: 'scouting_wildstang.csv',
  scope: 'Newton Division 2024, the 12 best teleop scorers, 10 qualification matches each',
  shape: '[{ team, plain, now, matches: [{ match, notes, weight, soFar }] }] one row per robot, highest plain average first',
  read: 'Dots are the teleop notes of one match, speaker plus amp, counted by scouts. The dashed line is the plain average, where every match counts the same. The strong line is the recency-weighted average: a match loses half its weight every two matches. The bars below show how much each match counts in the last point of that line. Recent form can also be luck: at this event it guessed the next match no better than the plain average, so use a big gap as a reason to watch the robot again.',
  adapt: 'Change HALF_LIFE: a small number follows form quickly, a big one is calmer. Works for any number per match.',
}

const EVENT = '2024new', ROBOTS = 12, START = 1323
const HALF_LIFE = 2   // after this many matches a result counts half as much

const recent = (values) => weightedMean(values, values.map((_, i) => 0.5 ** ((values.length - 1 - i) / HALF_LIFE)))

export function prepare({ scouting_wildstang }) {
  const seen = scouting_wildstang.filter((r) => r.event === EVENT && !r.set_aside_by_team)
  const rows = [...groupBy(sortBy(seen, 'match_number'), 'team')].map(([team, g]) => {
    const notes = g.map((r) => r.tele_speaker_made + r.tele_amp_made), raw = notes.map((_, i) => 0.5 ** ((notes.length - 1 - i) / HALF_LIFE))
    const matches = g.map((r, i) => ({ match: r.match, notes: notes[i], weight: raw[i] / d3.sum(raw), soFar: recent(notes.slice(0, i + 1)) }))
    return { team, plain: mean(notes), now: recent(notes), matches }
  })
  return top(rows, ROBOTS, 'plain')
}

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 26, right: (el.clientWidth || 720) < 500 ? 16 : 96 } }), phone = f.w < 500
  const state = memory(el, { team: rows.some((d) => d.team === START) ? START : rows[0].team }), d = rows.find((r) => r.team === state.team)
  const plotH = f.h - 84, plot = { ...f, h: plotH }, x = d3.scalePoint(d.matches.map((m) => m.match), [0, f.w]).padding(0.4)
  const y = d3.scaleLinear([0, d3.max(rows, (r) => d3.max(r.matches, (m) => m.notes))], [plotH, 0]).nice()
  const weight = d3.scaleLinear([0, d3.max(d.matches, (m) => m.weight)], [0, 40])

  choose(f, { label: 'Robot', options: d3.sort(rows, (r) => r.team).map((r) => r.team), value: d.team }, (team) => { state.team = team; draw(el, rows) })
  legend(f, [
    { label: 'One match', color: C.muted, shape: 'dot' },
    { label: 'Recent matches count more', color: C.s1, shape: 'line' },
    { label: 'Plain average', color: C.ink2, shape: 'dash' },
  ])
  yAxis(plot, y, { label: 'Teleop notes' })
  refLine(plot, { y: d.plain, scale: y })
  const step = f.w / d.matches.length, half = Math.min(12, step * 0.3)
  f.g.append('g').selectAll('rect').data(d.matches).join('rect').attr('x', (m) => x(m.match) - half).attr('width', half * 2).attr('rx', 2)
    .attr('y', (m) => f.h - weight(m.weight)).attr('height', (m) => weight(m.weight)).attr('fill', C.s1).attr('fill-opacity', 0.45)
  f.g.append('text').attr('class', 'soft').attr('x', 0).attr('y', plotH + 26).text('How much each match counts')
  f.g.append('g').selectAll('text').data(d.matches.filter((m, i) => !phone || i >= d.matches.length - 3)).join('text').attr('x', (m) => x(m.match))
    .attr('y', (m) => f.h - weight(m.weight) - 4).attr('text-anchor', 'middle').text((m) => fmt.pct(m.weight))
  xAxis(f, x, { label: 'Matches in the order played', format: (m) => (phone ? m.replace('qm', '') : m) })

  f.g.append('path').attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 3).attr('stroke-linejoin', 'round')
    .attr('d', d3.line((m) => x(m.match), (m) => y(m.soFar))(d.matches))
  const dots = f.g.append('g').selectAll('circle').data(d.matches).join('circle').attr('cx', (m) => x(m.match)).attr('cy', (m) => y(m.notes)).attr('r', 5)
    .attr('fill', C.muted).attr('stroke', C.surface).attr('stroke-width', 1.5)
  if (!phone) {
    const near = Math.abs(y(d.now) - y(d.plain)) < 16, side = d.now >= d.plain ? -1 : 1
    f.g.append('text').attr('class', 'strong').attr('x', f.w + 4).attr('y', y(d.now) + 4 + (near ? side * 8 : 0)).text(`${fmt.one(d.now)} right now`)
    f.g.append('text').attr('x', f.w + 4).attr('y', y(d.plain) + 4 - (near ? side * 8 : 0)).text(`${fmt.one(d.plain)} plain`)
  }
  tip(dots, (m) => ({
    title: `${d.team} in ${m.match}`,
    rows: [['Notes', m.notes], ['Average so far, recent first', fmt.one(m.soFar), C.s1], ['Weight today', fmt.pct(m.weight)]],
  }))
}

export function takeaway(rows) {
  const gap = (d) => d.now - d.plain, most = d3.greatest(rows, gap), last3 = d3.sum(most.matches.slice(-3), (m) => m.weight)
  return `${most.team} has a plain average of ${fmt.one(most.plain)} notes, but its recent form says ${fmt.one(most.now)}, the biggest rise of these ${rows.length} robots. The last three matches make up ${fmt.pct(last3)} of that second number.`
}
