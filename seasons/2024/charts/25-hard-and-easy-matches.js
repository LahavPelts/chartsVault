import { d3, frame, rampLegend, tip, diverge, inkOn, C, fmt } from '../../../lib/vault.js'
import { sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2024-25',
  title: 'When are our hardest matches?',
  question: 'Which matches of a team’s schedule look easy or hard, and how long is the rest before each one?',
  form: 'Schedule strip',
  family: 'time',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Team 5951 at Israel District Event 1 of 2024, all 12 qualification matches',
  shape: '[{ match, rest, expected, actual, result, partners, opponents }] one row per match in the order played; rest is minutes since the match before',
  read: 'Read the boxes like lines of text. The big number is the expected margin: the OPR of the team’s alliance minus the OPR of the other side. OPR (offensive power rating) is a robot’s share of its alliance scores. Blue is a match to win, pink a hard one (not the alliance colours). The minutes run from the start of one match to the start of the next. OPR here comes from the whole event, so it already knows these results; before an event use ratings from earlier ones.',
  adapt: 'Set EVENT and TEAM. Swap opr for your own rating, and hang the strip in the pit on the first morning.',
}

const EVENT = '2024isde1', TEAM = 5951
const NIGHT = 6 * 60   // a gap this long, in minutes, is not a rest but the next day

export function prepare({ matches, teams }) {
  const opr = new Map(teams.filter((t) => t.event === EVENT).map((t) => [t.team, t.opr])), strength = (list) => d3.sum(list, (t) => opr.get(t))
  const sides = matches.filter((m) => m.event === EVENT && m.level === 'qm').map((m) => ({ ...m, robots: [m.team1, m.team2, m.team3] }))
  const own = sortBy(sides.filter((m) => m.robots.includes(TEAM)), 'time')
  return own.map((m, i) => {
    const opponents = sides.find((o) => o.match === m.match && o.alliance !== m.alliance).robots
    return {
      match: m.match, rest: i ? (m.time - own[i - 1].time) / 60 : null,
      expected: strength(m.robots) - strength(opponents), actual: m.score - m.opp_score, result: m.result,
      partners: m.robots.filter((t) => t !== TEAM), opponents,
    }
  })
}

const WORDS = { W: 'Won by', L: 'Lost by', T: 'Tied' }
const outcome = (d) => (d.result === 'T' ? WORDS.T : `${WORDS[d.result]} ${Math.abs(d.actual)}`)

export function draw(el, rows) {
  const W = el.clientWidth || 720, across = W < 500 ? 3 : 6, rowH = 148
  const f = frame(el, { height: Math.ceil(rows.length / across) * rowH + 6, margin: { top: 6, left: W < 500 ? 34 : 46, right: 2, bottom: 0 } })
  const gap = W < 500 ? 34 : 46, w = (f.w - gap * (across - 1)) / across, box = 74, most = d3.max(rows, (d) => Math.abs(d.expected)), color = diverge([-most, 0, most])

  rampLegend(f, color, { label: W < 500 ? 'Expected margin' : 'Expected margin in points', format: (v) => fmt.signed(v, 0) })
  const g = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(${(i % across) * (w + gap)},${Math.floor(i / across) * rowH})`)
  g.append('text').attr('class', 'soft').attr('x', w / 2).attr('y', 12).attr('text-anchor', 'middle').text((d) => d.match)
  const marks = g.append('rect').attr('y', 20).attr('width', w).attr('height', box).attr('rx', 4).attr('fill', (d) => color(d.expected))
  g.append('text').attr('class', 'strong').attr('x', w / 2).attr('y', 20 + box / 2 + 6).attr('text-anchor', 'middle').style('font-size', '17px')
    .style('fill', (d) => inkOn(color(d.expected))).style('pointer-events', 'none').text((d) => fmt.signed(d.expected, 0))
  g.append('path').attr('d', d3.symbol(d3.symbolCircle, 50)).attr('transform', `translate(${w / 2},${box + 34})`)
    .attr('fill', (d) => ({ W: C.good, L: C.bad, T: C.warn })[d.result])
  g.append('text').attr('x', w / 2).attr('y', box + 53).attr('text-anchor', 'middle').text(outcome)

  const rests = g.filter((d) => d.rest !== null).append('g').attr('transform', `translate(${-gap / 2},${20 + box / 2})`), night = (d) => d.rest >= NIGHT
  rests.append('line').attr('x1', -gap / 2 + 3).attr('x2', gap / 2 - 3).attr('stroke', C.axis).attr('stroke-width', 2)
  rests.append('text').attr('class', 'halo').attr('text-anchor', 'middle').attr('y', -7).text((d) => (night(d) ? 'next' : fmt.int(d.rest)))
  rests.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('y', 16).text((d) => (night(d) ? 'day' : 'min'))
  tip(marks, (d) => ({
    title: `${d.match}: ${outcome(d).toLowerCase()}`,
    rows: [['Partners', d.partners.join(', ')], ['Opponents', d.opponents.join(', ')], ['Expected margin', fmt.signed(d.expected)], ['Real margin', fmt.signed(d.actual, 0)]],
  }))
}

export function takeaway(rows) {
  const hard = d3.least(rows, (d) => d.expected), right = rows.filter((d) => d.expected * d.actual > 0).length
  const rest = d3.min(rows, (d) => d.rest), tight = rows.filter((d) => d.rest === rest).map((d) => d.match)
  return `The hardest match is ${hard.match}, with ${fmt.int(-hard.expected)} points less than the other side on paper; it was ${outcome(hard).toLowerCase()}. The sign of the margin was right in ${right} of ${rows.length} matches. The shortest rest is ${fmt.int(rest)} minutes, before ${tight.join(' and ')}.`
}
