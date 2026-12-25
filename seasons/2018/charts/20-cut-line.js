import { d3, frame, xAxis, legend, bar, tip, C, fmt } from '../../../lib/vault.js'
import { sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2018-20',
  title: 'How close was each team to being a captain?',
  question: 'How many ranking points separated each team from the top eight?',
  form: 'Distance to the cut line',
  family: 'ranking',
  data: 'teams.csv',
  scope: 'Glacier Peak district event 2018, the first 24 of 36 teams in the final ranking',
  shape: '[{ rank, team, name, points, gap, role }] one row per team in ranking order',
  read: 'A win gives 2 ranking points and each of two bonuses gives 1. Zero is the total of the 8th team; every team played 12 matches. A bar to the right is a safety margin, a bar to the left is what was missing. Colour shows what happened next: when a captain picks another top-eight team, the next team in the ranking moves up and becomes a captain.',
  adapt: 'Change EVENT, SHOW and SEEDS. Works for any cut: finals places, district points, a waiting list.',
}

const EVENT = '2018wasno', SHOW = 24, SEEDS = 8
const ROLES = { 'Became a captain': C.s1, 'Was picked': C.s2, 'Not picked': C.muted }

export function prepare({ teams }) {
  const ranked = sortBy(teams.filter((t) => t.event === EVENT), 'rank'), cut = ranked[SEEDS - 1].rps
  return ranked.slice(0, SHOW).map((t) => ({
    rank: t.rank, team: t.team, name: t.name, points: t.rps, gap: t.rps - cut,
    role: t.captain === 1 ? 'Became a captain' : t.alliance === null ? 'Not picked' : 'Was picked',
  }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 66 + rows.length * 19, margin: { top: 24, left: 74, right: 30 } })
  const x = d3.scaleLinear([d3.min(rows, (d) => d.gap) - 1.8, d3.max(rows, (d) => d.gap) + 1], [0, f.w]), y = d3.scaleBand(rows.map((d) => d.team), [0, f.h]).padding(0.22)
  const mid = (d) => y(d.team) + y.bandwidth() / 2 + 4

  legend(f, Object.entries(ROLES).filter(([r]) => rows.some((d) => d.role === r)).map(([label, color]) => ({ label, color })))
  xAxis(f, x, { label: 'Ranking points above or below 8th place', grid: true, format: (v) => fmt.signed(v, 0) })
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'soft').attr('x', -50).attr('y', mid).attr('text-anchor', 'end').text((d) => d.rank)
  f.g.append('g').selectAll('text').data(rows).join('text').attr('x', -10).attr('y', mid).attr('text-anchor', 'end').style('font-weight', 600).text((d) => d.team)

  // a team exactly on the line still gets a thin mark, so its colour can be read
  const shape = (d) => (d.gap === 0 ? bar(x(0) - 2.5, y(d.team), 5, y.bandwidth(), 'right', 0)
    : bar(Math.min(x(0), x(d.gap)), y(d.team), Math.abs(x(d.gap) - x(0)), y.bandwidth(), d.gap > 0 ? 'right' : 'left'))
  const marks = f.g.append('g').selectAll('path').data(rows).join('path').attr('d', shape).attr('fill', (d) => ROLES[d.role])
  f.g.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', -4).attr('y2', f.h).attr('stroke', C.ink).attr('stroke-width', 1.5)
  f.g.append('text').attr('class', 'strong').attr('x', x(0)).attr('y', -10).attr('text-anchor', 'middle').text(`${rows[SEEDS - 1].points} points, 8th place`)
  f.g.append('g').selectAll('text').data(rows.filter((d) => d.gap)).join('text').attr('class', 'halo').attr('x', (d) => x(d.gap) + (d.gap > 0 ? 5 : -5)).attr('y', mid)
    .attr('text-anchor', (d) => (d.gap > 0 ? 'start' : 'end')).text((d) => fmt.signed(d.gap, 0))
  tip(marks, (d) => ({ title: `${d.team} ${d.name}`, rows: [['Rank', d.rank], ['Ranking points', d.points], ['To the cut line', fmt.signed(d.gap, 0)], ['Alliance selection', d.role]] }))
}

export function takeaway(rows) {
  const last = rows.filter((d) => d.role === 'Became a captain').at(-1), near = rows.filter((d) => d.rank > SEEDS && d.gap >= -2).length
  const luck = last.rank > SEEDS ? `${last.team} still became a captain from ${fmt.nth(last.rank)} place, ${-last.gap} points below the line, because captains above it picked other high-ranked teams.` : 'No captain came from below the line.'
  return `${near} ${near === 1 ? 'team' : 'teams'} missed the top ${SEEDS} by 2 points or less, about one win. ${luck}`
}
