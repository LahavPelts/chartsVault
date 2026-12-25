import { d3, frame, xAxis, yAxis, rampLegend, seq, nearest, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2025-20',
  title: 'What does a normal match score look like?',
  question: 'Which pairs of losing and winning scores happen most, and how big is the gap between them?',
  form: 'Density-coloured scatter',
  family: 'relationship',
  data: 'season_matches.csv',
  scope: 'All 17,800 matches of 2025 with two scores above zero',
  shape: '[{ loser, winner, n, close, clear, near }] one row per dot, a dot covers 2 by 3 points',
  read: 'Each dot is a pair of scores that really happened: losing score to the right, winning score up. The stronger the colour, the more matches ended close to it. The lowest line is a tie; the dashed line is a win by 50 points. The ring marks the middle: half of all losing scores and half of all winning scores are lower. Official scores.',
  adapt: 'Any two numbers per match or robot work when there are thousands of dots. A bigger STEP gives fewer, larger dots.',
}

const STEP = { loser: 2, winner: 3 }   // matches closer than this share one dot
const REACH = 6                       // points around a dot that count as near
const CLOSE = 10, CLEAR = 50          // winning gaps used in the text

export function prepare({ season_matches }) {
  const games = season_matches.filter((m) => m.red > 0 && m.blue > 0).map((m) => ({ loser: Math.min(m.red, m.blue), winner: Math.max(m.red, m.blue) }))
  // count every match both ways round, otherwise dots along the tie line look rarer than they are
  const seen = new Map(), add = (a, b) => seen.set(a * 1000 + b, (seen.get(a * 1000 + b) ?? 0) + 1)
  for (const m of games) { add(m.loser, m.winner); add(m.winner, m.loser) }
  const around = d3.range(-REACH, REACH + 1), at = (v, step) => Math.round(v / step) * step
  return d3.flatRollup(games, (g) => ({
    n: g.length, close: g.filter((m) => m.winner - m.loser <= CLOSE).length, clear: g.filter((m) => m.winner - m.loser >= CLEAR).length,
  }), (m) => at(m.loser, STEP.loser), (m) => at(m.winner, STEP.winner))
    .map(([loser, winner, c]) => ({ loser, winner, ...c, near: d3.sum(around, (dx) => d3.sum(around, (dy) => seen.get((loser + dx) * 1000 + winner + dy) ?? 0)) }))
    .sort((a, b) => a.near - b.near)
}

/** The middle match: half of all matches have a lower value. */
function middle(rows, key) {
  const sorted = d3.sort(rows, (d) => d[key]), half = d3.sum(rows, (d) => d.n) / 2
  let n = 0
  return sorted.find((d) => (n += d.n) >= half)[key]
}

export function draw(el, rows) {
  const f = frame(el, { height: 500, margin: { top: 26, right: 12 } }), top = d3.max(rows, (d) => d.winner), right = d3.max(rows, (d) => d.loser)
  const x = d3.scaleLinear([0, right + 5], [0, f.w]), y = d3.scaleLinear([0, top + 5], [f.h, 0]), max = d3.max(rows, (d) => d.near)
  const color = seq([0, Math.sqrt(max)]), r = Math.max(1.3, 0.5 * STEP.winner * (y(0) - y(1)))   // square root, so that rare scores do not all look the same
  xAxis(f, x, { label: 'Losing score' })
  yAxis(f, y, { label: 'Winning score' })
  rampLegend(f, color, { label: 'This score is', format: (v) => (v ? 'common' : 'rare') })

  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.loser)).attr('cy', (d) => y(d.winner)).attr('r', r)
    .attr('fill', (d) => color(Math.sqrt(d.near)))
  const end = x.domain()[1]
  for (const [gap, name] of [[0, 'Tie'], [CLEAR, `Won by ${CLEAR} points`]]) {
    f.g.append('line').attr('x1', 0).attr('y1', y(gap)).attr('x2', x(end)).attr('y2', y(end + gap)).attr('stroke', C.ink2).attr('stroke-width', 1.5)
      .attr('class', gap ? 'ref' : null)
    f.g.append('text').attr('class', 'halo').attr('x', f.w - 2).attr('y', y(end + gap) + (gap ? -9 : 18)).attr('text-anchor', 'end').text(name)
  }
  const mid = { loser: middle(rows, 'loser'), winner: middle(rows, 'winner') }
  f.g.append('circle').attr('cx', x(mid.loser)).attr('cy', y(mid.winner)).attr('r', 8).attr('fill', 'none').attr('stroke', C.surface).attr('stroke-width', 6)
  f.g.append('circle').attr('cx', x(mid.loser)).attr('cy', y(mid.winner)).attr('r', 8).attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 2.5)
  // the corner below the tie line is always empty, so the name of the ring goes there
  const nameX = x(mid.loser + 50), nameY = y(mid.winner / 2), angle = Math.atan2(nameY - 12 - y(mid.winner), nameX - x(mid.loser))
  f.g.append('line').attr('x1', x(mid.loser) + 9 * Math.cos(angle)).attr('y1', y(mid.winner) + 9 * Math.sin(angle)).attr('x2', nameX).attr('y2', nameY - 12).attr('stroke', C.ink)
    .attr('stroke-width', 1.5)
  f.g.append('text').attr('class', 'strong').attr('x', nameX + 2).attr('y', nameY + 3).style('font-size', '13px')
    .text(`In the middle: ${mid.winner} to ${mid.loser}`)
  nearest(f, rows, { x: (d) => x(d.loser), y: (d) => y(d.winner), r }, (d) => ({
    title: `About ${d.winner} to ${d.loser}`,
    rows: [['Matches in this dot', d.n], ['Winning gap', `about ${d.winner - d.loser}`]],
  }))
}

export function takeaway(rows) {
  const all = d3.sum(rows, (d) => d.n), share = (k) => fmt.pct(d3.sum(rows, (d) => d[k]) / all)
  return `In the middle of the season’s matches the winner has about ${middle(rows, 'winner')} points and the loser about ${middle(rows, 'loser')}. Close matches are not the rule: ${share('close')} were decided by ${CLOSE} points or fewer and ${share('clear')} by ${CLEAR} or more.`
}
