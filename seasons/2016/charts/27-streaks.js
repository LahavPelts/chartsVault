import { d3, frame, legend, tip, C, textWidth } from '../../../lib/vault.js'
import { groupBy, robotRows, sortBy, matchOrder } from '../../../lib/data.js'

export const meta = {
  id: '2016-27',
  title: 'Who had the longest winning streak?',
  question: 'Which top teams won many matches in a row, and did it last into the playoffs?',
  form: 'Win-loss strip',
  family: 'time',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Israel Regional 2016, the 10 highest-ranked teams, all their matches',
  shape: '[{ team, name, rank, match, playoff, result, streak }] one row per team per match, in the order played',
  read: 'Each row is one team, best rank first, and time runs from left to right. A mark above the line is a win, below the line a loss, and a dot on the line a tie. The strongly coloured marks are that team’s longest run of wins. Playoff matches start after the gap.',
  adapt: 'Works for any yes/no result in order: climbed or not, breached or not. Set EVENT and SHOW.',
}

const EVENT = '2016ista'
const SHOW = 10
const LONG = 5   // a run needs this many wins to get a written label

export function prepare({ matches, teams }) {
  const played = groupBy(robotRows(sortBy(matches.filter((m) => m.event === EVENT), (m) => matchOrder(m.match))), 'team')
  return sortBy(teams.filter((t) => t.event === EVENT && t.rank <= SHOW), 'rank').flatMap((t) => {
    // the playoffs go round by round for everybody, so sort them by the clock
    const g = d3.sort(played.get(t.team), (m) => m.time)
    let run = 0, best = { size: 0, end: -1 }
    g.forEach((m, i) => { run = m.result === 'W' ? run + 1 : 0; if (run > best.size) best = { size: run, end: i } })
    return g.map((m, i) => ({ team: t.team, name: t.name, rank: t.rank, match: m.match, playoff: +(m.level !== 'qm'), result: m.result, streak: i <= best.end && i > best.end - best.size ? best.size : 0 }))
  })
}

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 520, teams = [...groupBy(rows, 'team').values()], label = (d) => (small ? String(d.team) : `${d.team} ${d.name}`)
  const step = 40, left = 42 + d3.max(rows, (d) => textWidth(label(d), 12, 600)), right = small ? 26 : 96
  const f = frame(el, { height: teams.length * step + 30, margin: { top: 24, left, right, bottom: 6 } })
  const quals = d3.max(teams, (g) => g.filter((d) => !d.playoff).length), finals = d3.max(teams, (g) => g.filter((d) => d.playoff).length), pause = finals ? 1 : 0
  const slot = f.w / (quals + finals + pause), wide = Math.min(16, slot * 0.6), tall = 14
  const marksData = teams.flatMap((g, row) => { const q = g.filter((d) => !d.playoff).length; return g.map((d, i) => ({ ...d, row, at: d.playoff ? quals + pause + i - q : i })) })
  const mid = (row) => row * step + step / 2, strong = (d) => d.streak >= 2

  legend(f, [{ label: 'Longest winning streak', color: C.s1 }, { label: 'Other win', color: 'var(--q3)' }, { label: 'Loss', color: C.muted }, { label: 'Tie', color: C.ink2, shape: 'dot' }])
  const heads = [['Qualification', 0], ['Playoffs', (quals + pause) * slot]].slice(0, 1 + pause)
  f.g.append('g').selectAll('text').data(heads).join('text').attr('class', 'soft').attr('x', (d) => d[1]).attr('y', -8).text((d) => d[0])
  f.g.append('text').attr('class', 'soft').attr('x', 4 - left).attr('y', -8).text(small ? 'Rank' : 'Rank and team')
  const line = f.g.append('g').attr('stroke', C.axis).selectAll('g').data(teams).join('g')
  line.append('line').attr('x2', quals * slot).attr('y1', (_, i) => mid(i)).attr('y2', (_, i) => mid(i))
  if (pause) line.append('line').attr('x1', (quals + pause) * slot).attr('x2', f.w).attr('y1', (_, i) => mid(i)).attr('y2', (_, i) => mid(i))

  const marks = f.g.append('g').selectAll('rect').data(marksData).join('rect')
    .attr('x', (d) => (d.at + 0.5) * slot - (d.result === 'T' ? 4 : wide / 2)).attr('width', (d) => (d.result === 'T' ? 8 : wide)).attr('rx', (d) => (d.result === 'T' ? 4 : 1.5))
    .attr('y', (d) => mid(d.row) + (d.result === 'W' ? -tall - 1 : d.result === 'L' ? 1 : -4)).attr('height', (d) => (d.result === 'T' ? 8 : tall))
    .attr('fill', (d) => (d.result === 'T' ? C.ink2 : d.result === 'L' ? C.muted : strong(d) ? C.s1 : 'var(--q3)'))
  const word = { W: 'Win', L: 'Loss', T: 'Tie' }
  tip(marks, (d) => ({ title: `Team ${d.team}, ${d.match}`, rows: [['Result', word[d.result]], ...(d.streak ? [['Part of a streak of', `${d.streak} wins`]] : [])] }))

  const names = f.g.append('g').selectAll('g').data(teams.map((g) => g[0])).join('g').attr('transform', (_, i) => `translate(0,${mid(i) + 4})`)
  names.append('text').attr('class', 'soft').attr('x', -left + 18).attr('text-anchor', 'end').text((d) => d.rank)
  names.append('text').attr('class', 'strong').attr('x', -left + 24).style('font-size', '12px').text(label)
  const size = teams.map((g) => d3.max(g, (d) => d.streak)), top = d3.max(size)
  names.append('text').attr('class', (_, i) => (size[i] === top ? 'strong' : 'soft')).attr('x', f.w + 8).style('font-size', '12px')
    .text((_, i) => (small ? size[i] : size[i] >= LONG ? `${size[i]} wins in a row` : ''))
}

export function takeaway(rows) {
  const best = d3.max(rows, (d) => d.streak), who = [...new Set(rows.filter((d) => d.streak === best).map((d) => d.team))]
  const teams = [...groupBy(rows, 'team').values()], long = teams.filter((g) => d3.max(g, (d) => d.streak) >= LONG).length
  const carried = teams.filter((g) => g.some((d) => d.streak && d.playoff) && g.some((d) => d.streak && !d.playoff)).length
  return `${who.length > 1 ? 'Teams' : 'Team'} ${who.join(' and ')} won ${best} matches in a row, the longest streak here. ${long} of these ${teams.length} teams won at least ${LONG} in a row, and ${carried} carried ${carried === 1 ? 'its' : 'their'} best streak from qualification into the playoffs.`
}
