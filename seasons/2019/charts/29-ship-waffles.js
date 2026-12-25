import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2019-29',
  title: 'How full does each champion get the cargo ship?',
  question: 'How many of the 8 hatches and 8 cargo bays on the ship score for each division champion?',
  form: 'Small-multiple waffles',
  family: 'composition',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Einstein fields 2019, Houston and Detroit, the 12 division champions in 36 playoff matches',
  shape: '[{ alliance, city, teams, matches, panels, cargo, points }] one row per alliance, most ship points first',
  read: 'Each small picture is one alliance’s cargo ship in an average playoff match (5 to 8 matches each). One square is one of the 8 places. The top row is hatch panels, the bottom row is cargo, and a part-filled square is a part of the average. Panels look low for a reason: before the match a team may close side bays with null panels, which hold cargo but score nothing. Official counts.',
  adapt: 'Works for any target with a fixed number of places. Set PLACES and the points in PIECES.',
}

const EVENTS = { '2019cmptx': 'Houston', '2019cmpmi': 'Detroit' }
const PLACES = 8
const PIECES = [{ key: 'panels', label: 'Hatch panels', points: 2, color: C.s1 }, { key: 'cargo', label: 'Cargo', points: 3, color: C.s2 }]

export function prepare({ matches, teams }) {
  const rows = [...groupBy(teams.filter((t) => EVENTS[t.event]), (t) => t.event + t.alliance).values()].map((g) => {
    const members = g.map((t) => t.team)
    const played = matches.filter((m) => m.event === g[0].event && [m.team1, m.team2, m.team3].filter((t) => members.includes(t)).length > 1)
    const row = { alliance: g[0].alliance, city: EVENTS[g[0].event], teams: members.join(', '), matches: played.length, panels: mean(played.map((m) => m.ship_hatch)),
      cargo: mean(played.map((m) => m.ship_cargo)) }
    return { ...row, points: d3.sum(PIECES, (p) => p.points * row[p.key]) }
  })
  return sortBy(rows, 'points', 'desc')
}

export function draw(el, rows) {
  const wide = el.clientWidth >= 560, columns = wide ? 3 : 2, gap = wide ? 30 : 18, head = 40, foot = 26
  const cell = Math.min(24, Math.floor(((el.clientWidth - 4 - gap * (columns - 1)) / columns - 26) / PLACES))
  const high = head + 2 * cell + foot, lines = Math.ceil(rows.length / columns)
  const f = frame(el, { height: lines * high - foot + 8, margin: { top: 4, left: 2, right: 2, bottom: 0 } })
  const step = (f.w + gap) / columns, most = PLACES * d3.sum(PIECES, (p) => p.points)
  legend(f, [...PIECES.map((p) => ({ label: `${p.label}, ${p.points} points each`, color: p.color })), { label: 'Scores nothing', color: C.faint }])

  const ships = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(${(i % columns) * step},${Math.floor(i / columns) * high})`)
  ships.append('text').attr('class', 'strong').attr('y', 13).style('font-size', '13px').text((d) => d.alliance)
  ships.append('text').attr('class', 'soft').attr('y', 29).text((d) => `${d.city}, ${fmt.one(d.points)} of ${most} points`)
  const lanes = ships.selectAll('g').data((d) => PIECES.map((p, i) => ({ ...p, d, value: d[p.key], y: head + i * cell }))).join('g')
    .attr('transform', (p) => `translate(0,${p.y})`)
  const squares = lanes.selectAll('g').data((p) => d3.range(PLACES).map((i) => ({ i, color: p.color, part: Math.max(0, Math.min(1, p.value - i)) }))).join('g')
    .attr('transform', (s) => `translate(${s.i * cell},0)`)
  squares.append('rect').attr('width', cell - 2).attr('height', cell - 2).attr('rx', 2).attr('fill', C.faint)
  squares.filter((s) => s.part > 0).append('rect').attr('width', (s) => s.part * (cell - 2)).attr('height', cell - 2).attr('rx', 2).attr('fill', (s) => s.color)
  lanes.append('text').attr('class', 'strong').attr('x', PLACES * cell + 4).attr('y', cell / 2 + 3).text((p) => fmt.one(p.value))

  const cover = ships.append('rect').attr('width', step - gap).attr('height', high - foot).attr('fill', 'transparent')
  tip(cover, (d) => ({ title: `${d.alliance}, ${d.city}`, rows: [['Teams', d.teams], ...PIECES.map((p) => [`${p.label} per match`, fmt.one(d[p.key]), p.color]),
      ['Points from the ship', fmt.one(d.points)], ['Matches', d.matches]] }))
}

export function takeaway(rows) {
  const first = rows[0], range = (key) => d3.extent(rows, (d) => d[key]).map(fmt.one).join(' to ')
  return `The cargo rows are mostly full: ${range('cargo')} of ${PLACES}. Panels make the bigger difference: ${range('panels')}. ${first.alliance} scores ${fmt.one(first.panels)} of them, which helps it earn ${fmt.one(first.points)} of the ship’s ${PLACES * d3.sum(PIECES, (p) => p.points)} points, the most of all ${rows.length}.`
}
