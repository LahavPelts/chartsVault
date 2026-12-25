import { d3, panel, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy, matchOrder } from '../../../lib/data.js'

export const meta = {
  id: '2026-40',
  title: 'What happened at this event, on one page?',
  question: 'Who won, and which matches will people still talk about?',
  form: 'Event recap poster',
  family: 'cards',
  data: ['matches.csv', 'teams.csv', 'events.csv'],
  scope: 'Milstein division 2026, all qualification and playoff matches, official scores',
  shape: '[{ key, title, big, unit, text, match, note }] the first rows are the facts; the row with key "strip" has { games: [{ match, label, high, low, playoff }], event }',
  read: 'A poster for the pit wall or a team newsletter. The big box names the alliance that won the final. Each tile is one record of the event: the closest match has the smallest gap in points, and the surprise is the win with the smallest chance before the match, according to the ratings of the robots. In the strip at the bottom every match is one thin bar, in playing order, as high as the winning score. Records are marked there.',
  adapt: 'Change EVENT and it fills itself for any event in the files. Add your own record as one more entry in facts().',
}

const EVENT = '2026mil'
const nameOf = (m) => ({ qm: `Qualification ${m.num}`, sf: `Playoff match ${m.set}`, f: `Final ${m.num}` })[m.level]
const robots = (m) => `${m.team1}, ${m.team2}, ${m.team3}`

function facts(played) {
  const wins = played.filter((m) => m.result === 'W'), high = d3.greatest(played, (m) => m.score), close = d3.least(wins, (m) => m.score - m.opp_score), upset = d3.least(wins, (m) => m.win_prob)
  const auto = d3.greatest(played, (m) => m.auto_fuel ?? 0), tower = (m) => (m.auto_tower ?? 0) + (m.endgame_tower ?? 0), climb = d3.greatest(played, tower), gap = close.score - close.opp_score
  return [
    { key: 'high', title: 'Highest score', big: high.score, unit: 'points', m: high, text: robots(high) },
    { key: 'close', title: 'Closest match', big: gap, unit: gap === 1 ? 'point' : 'points', m: close, text: `${close.score} to ${close.opp_score}` },
    { key: 'upset', title: 'Biggest surprise', big: fmt.pct(upset.win_prob), unit: 'chance to win', m: upset, text: `${robots(upset)} won anyway` },
    { key: 'auto', title: 'Best auto', big: auto.auto_fuel, unit: 'fuel in 20 seconds', m: auto, text: robots(auto) },
    { key: 'climb', title: 'Best climbing', big: tower(climb), unit: 'tower points', m: climb, text: robots(climb) },
  ].map(({ m, ...d }) => ({ ...d, match: m.match, note: nameOf(m) }))
}

export function prepare({ matches, teams, events }) {
  const played = sortBy(matches.filter((m) => m.event === EVENT && m.score >= 0), (m) => matchOrder(m.match)), event = events.find((e) => e.event === EVENT)
  const finals = played.filter((m) => m.level === 'f' && m.result === 'W'), champion = d3.mode(finals, (m) => m.alliance + m.team1), won = finals.filter((m) => m.alliance + m.team1 === champion), names = new Map(teams.filter((t) => t.event === EVENT).map((t) => [t.team, t.name]))
  const winner = { key: 'winner', title: 'Winners', members: [won[0].team1, won[0].team2, won[0].team3].map((team) => ({ team, name: names.get(team) })), text: `Final won ${won.map((m) => `${m.score} to ${m.opp_score}`).join(' and ')}` }
  const games = [...groupBy(played, 'match').values()].map(([a, b]) => ({ match: a.match, label: nameOf(a), high: Math.max(a.score, b.score), low: Math.min(a.score, b.score), playoff: a.level !== 'qm' }))
  return [winner, ...facts(played), { key: 'strip', games, event: { name: event.name, teams: names.size, start: event.start } }]
}

export function draw(el, rows) {
  const width = el.clientWidth || 720, root = panel(el), small = width < 560, soft = 'var(--ink-2)', winner = rows[0], strip = rows.at(-1), tiles = rows.slice(1, -1), { event, games } = strip
  const page = root.append('div').style('border', '1px solid var(--axis)').style('border-radius', '8px').style('padding', small ? '14px' : '20px 22px 16px')
  const day = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(event.start))
  page.append('div').style('font-size', small ? '25px' : '36px').style('font-weight', 750).style('line-height', 1.1).text(event.name)
  page.append('div').style('color', soft).style('font-size', '13px').style('margin', '3px 0 14px').text(`${day} · ${event.teams} teams · ${games.length} matches`)

  const box = page.append('div').attr('class', 'mark').style('background', C.s4).style('color', 'var(--on-light)').style('border-radius', '6px').style('padding', small ? '12px 14px' : '14px 18px')
  const top = box.append('div').style('display', 'flex').style('flex-wrap', 'wrap').style('justify-content', 'space-between').style('font-size', '13px')
  top.append('strong').text('Winners')
  top.append('span').text(winner.text)
  const member = box.append('div').style('display', 'grid').style('grid-template-columns', 'repeat(3, 1fr)').style('gap', '10px').style('margin-top', '5px').selectAll('div').data(winner.members).join('div')
  member.append('div').style('font-size', small ? '24px' : '38px').style('font-weight', 750).style('line-height', 1.1).text((d) => d.team)
  member.append('div').style('font-size', small ? '11px' : '13px').text((d) => d.name)

  const grid = page.append('div').style('display', 'grid').style('grid-template-columns', small ? '1fr 1fr' : 'repeat(6, 1fr)').style('gap', '8px').style('margin-top', '8px')
  const tile = grid.selectAll('.tile').data(tiles).join('div').attr('class', 'tile').style('grid-column', (d, i) => (small ? (i === 0 ? '1 / -1' : null) : i < 3 ? 'span 2' : 'span 3')).style('background', 'var(--faint)').style('border-radius', '6px').style('padding', small ? '10px 12px' : '11px 14px 12px')
  tile.append('div').style('font-weight', 650).text((d, i) => `${i + 1}  ${d.title}`)
  const big = tile.append('div').style('display', 'flex').style('flex-wrap', 'wrap').style('align-items', 'baseline').style('column-gap', '6px')
  big.append('span').style('font-size', small ? '27px' : '33px').style('font-weight', 750).style('line-height', 1.2).text((d) => d.big)
  big.append('span').style('font-size', '13px').text((d) => d.unit)
  tile.append('div').text((d) => d.text)
  tile.append('div').style('color', soft).text((d) => d.note)

  const W = width - (small ? 30 : 46), H = 92, x = d3.scaleBand(games.map((g) => g.match), [0, W]).paddingInner(0.25), y = d3.scaleLinear([0, d3.max(games, (g) => g.high)], [H, 26]), at = new Map(games.map((g) => [g.match, g]))
  page.append('div').style('margin', '14px 0 2px').style('font-weight', 650).text('Winning score of every match')
  const svg = page.append('svg').attr('viewBox', `0 0 ${W} ${H + 20}`).style('width', '100%'), marked = new Set(tiles.map((d) => d.match)), split = x(games.find((g) => g.playoff).match)
  const bars = svg.append('g').selectAll('rect').data(games).join('rect').attr('x', (g) => x(g.match)).attr('width', x.bandwidth()).attr('y', (g) => y(g.high)).attr('height', (g) => H - y(g.high)).attr('fill', (g) => (marked.has(g.match) ? C.s1 : C.muted))
  tip(bars, (g) => ({ title: g.label, rows: [['Winning score', g.high], ['Other alliance', g.low]] }), { focus: false })
  const flags = [...groupBy(tiles.map((d, i) => ({ n: i + 1, match: d.match })), 'match')].map(([match, g]) => ({ match, text: g.map((q) => q.n).join('+') }))
  svg.append('g').attr('text-anchor', 'middle').selectAll('text').data(flags).join('text').attr('class', 'strong').attr('x', (d) => Math.min(W - 6, x(d.match) + x.bandwidth() / 2)).attr('y', (d) => y(at.get(d.match).high) - 5).text((d) => d.text)
  svg.append('line').attr('x2', W).attr('y1', H).attr('y2', H).attr('stroke', C.axis)
  svg.append('text').attr('class', 'soft').attr('y', H + 15).text('Qualification')
  svg.append('text').attr('class', 'soft').attr('x', small ? W : split).attr('text-anchor', small ? 'end' : 'start').attr('y', H + 15).text('Playoffs')
}

export function takeaway(rows) {
  const by = Object.fromEntries(rows.map((d) => [d.key, d])), names = new Intl.ListFormat('en-GB').format(by.winner.members.map((d) => String(d.team))), holds = by.high.text.split(', ').every((t) => by.winner.members.some((d) => String(d.team) === t))
  return `${names} won the ${by.strip.event.name}${holds ? ` and also set the highest score, ${by.high.big} points` : `. The highest score was ${by.high.big} points`}. The closest match was decided by ${by.close.big} ${by.close.unit}, and the biggest surprise was a win with only a ${by.upset.big} chance.`
}
