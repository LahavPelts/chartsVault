import { d3, frame, tip, C, fmt } from '../../../lib/vault.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2026-26',
  title: 'What does a record score have more of?',
  question: 'Which part of the match adds the most points when an alliance scores far more than usual?',
  form: 'Point-dot matrix',
  family: 'composition',
  data: 'matches.csv',
  scope: 'The 8 Championship divisions 2026: the average qualification alliance and the highest score of the division fields',
  shape: '[{ alliance, total, parts: [{ part, points, dots }] }] two rows: the average and the record',
  read: 'Every dot is 5 points. Dots fill the rows from left to right in the order of the match: auto first, the end game last. Colours show the part of the match. Shifts are the 25 second turns in the middle of the match in which only one hub counts for each alliance. Compare how many dots of a colour the two alliances have. Official scores, 1 fuel is 1 point.',
  adapt: 'List the scoring parts of your game in PARTS. Set POINTS so that a typical score has 50 to 100 dots.',
}

const POINTS = 5, ACROSS = 20, CHAMPIONSHIP = 8
const PARTS = [   // name, columns to add up, colour
  ['Auto', ['auto_fuel'], C.s1], ['Transition', ['transition_fuel'], C.s2], ['First own shift', ['first_shift_fuel'], C.s3],
  ['Second own shift', ['second_shift_fuel'], C.s4], ['End game', ['endgame_fuel'], C.s5], ['Climbs and fouls', ['auto_tower', 'endgame_tower', 'foul'], C.muted],
]

/** Whole dots that add up to the total: round down, then give the missing dots to the largest remainders. */
function toDots(points) {
  const exact = points.map((p) => p / POINTS), dots = exact.map(Math.floor), missing = Math.round(d3.sum(exact)) - d3.sum(dots)
  d3.sort(d3.range(points.length), (i) => dots[i] - exact[i]).slice(0, missing).forEach((i) => { dots[i]++ })
  return dots
}

export function prepare({ matches }) {
  const played = matches.filter((m) => m.week === CHAMPIONSHIP && m.score > 0 && m.auto_fuel !== null), quals = played.filter((m) => m.level === 'qm')
  const best = d3.greatest(played, (m) => m.score)
  const row = (alliance, note, g) => {
    const points = PARTS.map(([, columns]) => mean(g.map((m) => d3.sum(columns, (c) => m[c])))), dots = toDots(points)
    return { alliance, note, total: d3.sum(points), parts: PARTS.map(([part], i) => ({ part, points: points[i], dots: dots[i] })) }
  }
  return [row('Average alliance', `mean of ${fmt.int(quals.length)} scores`, quals), row('Highest score', [best.team1, best.team2, best.team3].join(', '), [best])]
}

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 560, gap = 44, width = wide ? ((el.clientWidth || 720) - 24 - gap) / 2 : (el.clientWidth || 720) - 24, cell = width / ACROSS
  const lines = rows.map((d) => Math.ceil(d3.sum(d.parts, (p) => p.dots) / ACROSS)), list = PARTS.length * 22 + 14, high = (i) => 52 + lines[i] * cell + list + 16
  const tall = 52 + d3.max(lines) * cell
  const f = frame(el, { height: (wide ? tall + list : high(0) + high(1)) + 8, margin: { top: 4, bottom: 4, left: 12, right: 12 } })
  const color = new Map(PARTS.map(([name, , c]) => [name, c]))
  rows.forEach((d, i) => {
    const g = f.g.append('g').attr('transform', wide ? `translate(${i * (width + gap)},0)` : `translate(0,${i * high(0)})`), foot = wide ? tall : high(i) - list - 16
    g.append('text').attr('y', 14).attr('class', 'strong').style('font-size', '14px').text(`${d.alliance}: ${fmt.int(d.total)} points`)
    g.append('text').attr('y', 31).attr('class', 'soft').text(d.note)
    const dots = d.parts.flatMap((p) => d3.range(p.dots).map(() => p))
    const marks = g.append('g').selectAll('circle').data(dots).join('circle').attr('cx', (p, k) => (k % ACROSS + 0.5) * cell)
      .attr('cy', (p, k) => 46 + (Math.floor(k / ACROSS) + 0.5) * cell).attr('r', cell * 0.4).attr('fill', (p) => color.get(p.part))
    tip(marks, (p) => ({ title: p.part, rows: [['Points', fmt.auto(p.points)], ['Share of the score', fmt.pct(p.points / d.total)]] }), { focus: false })

    const line = g.append('g').selectAll('g').data(d.parts).join('g').attr('transform', (p, k) => `translate(0,${foot + 14 + k * 22})`)
    line.append('circle').attr('cx', 6).attr('cy', -4).attr('r', 5.5).attr('fill', (p) => color.get(p.part))
    line.append('text').attr('x', 20).style('font-size', '12px').text((p) => p.part)
    line.append('text').attr('class', 'strong').attr('x', 156).attr('text-anchor', 'end').style('font-size', '12px').text((p) => fmt.int(p.points))
    if (i) line.append('text').attr('class', 'soft').attr('x', 170)
      .text((p, k) => { const usual = rows[0].parts[k].points; return p.points && usual >= POINTS * 3 ? `${fmt.one(p.points / usual)} times the average` : '' })
  })
}

export function takeaway(rows) {
  const [usual, best] = rows
  const grew = best.parts.map((p, i) => ({ ...p, times: p.points / usual.parts[i].points, extra: p.points - usual.parts[i].points })).filter((p, i) => usual.parts[i].points >= POINTS * 3)
  const most = d3.greatest(grew, (p) => p.extra), least = d3.least(grew, (p) => p.times)
  return `The record is ${fmt.one(best.total / usual.total)} times the average score${least.times > 1 ? ', and it has more fuel in every part of the match' : ''}. ` +
    `The ${most.part.toLowerCase()} adds the most, ${fmt.int(most.extra)} extra points. ${least.part} grows least: ${fmt.one(least.times)} times the average.`
}
