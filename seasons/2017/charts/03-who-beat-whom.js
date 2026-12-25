import { d3, frame, rampLegend, tip, C, diverge, inkOn, textWidth, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2017-03',
  title: 'Who beat whom?',
  question: 'When two of the top ten teams met on opposite sides, who won?',
  form: 'Head-to-head grid',
  family: 'comparison',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Israel district event 1, 2017, the 10 highest seeds, qualification and playoff matches',
  shape: '[{ team, name, seed, rival, rivalSeed, wins, losses, ties }] one row per ordered pair of teams',
  read: 'Read along a row: 2-1 means that team won two matches and lost one against the team in the column. Teal is a winning record, orange a losing one, pale cells never met. Seed is the place after qualification. Robots play in threes, so a win belongs to the whole alliance, and one match counts once for every opponent in it. Total adds up the row. These are official results.',
  adapt: 'Change EVENT and SEEDS. Any season works, because it needs only the teams and the result of each match.',
}

const EVENT = '2017isde1', SEEDS = 10
const robots = (m) => [m.team1, m.team2, m.team3]

export function prepare({ matches, teams }) {
  const seeds = sortBy(teams.filter((t) => t.event === EVENT), 'rank').slice(0, SEEDS)
  const sides = [...groupBy(matches.filter((m) => m.event === EVENT), 'match').values()].flatMap(([a, b]) => [[a, b], [b, a]])
  return seeds.flatMap((a) => seeds.filter((b) => b !== a).map((b) => {
    const met = sides.filter(([own, other]) => robots(own).includes(a.team) && robots(other).includes(b.team)).map(([own]) => own.result)
    const count = (result) => met.filter((r) => r === result).length
    return { team: a.team, name: a.name, seed: a.rank, rival: b.team, rivalSeed: b.rank, wins: count('W'), losses: count('L'), ties: count('T') }
  }))
}

const record = (d) => [d.wins, d.losses, ...(d.ties ? [d.ties] : [])].join('-')
const met = (d) => d.wins + d.losses + d.ties

export function draw(el, rows) {
  const teams = [...groupBy(rows, 'team').values()].map((g) => ({ team: g[0].team, name: g[0].name, seed: g[0].seed, wins: d3.sum(g, (d) => d.wins), losses: d3.sum(g, (d) => d.losses), ties: d3.sum(g, (d) => d.ties) }))
  const small = el.clientWidth < 560, label = (d) => (small ? String(d.team) : `${d.team}  ${d.name}`)
  const left = Math.ceil(d3.max(teams, (d) => textWidth(label(d), 11, 400))) + (small ? 8 : 38)
  const f = frame(el, { height: 34 + teams.length * (small ? 32 : 40) + 6, margin: { top: 34, left, right: small ? 2 : 58, bottom: 6 } })
  const ids = teams.map((d) => d.team), x = d3.scaleBand(ids, [0, f.w]).padding(0.05), y = d3.scaleBand(ids, [0, f.h]).padding(0.05)
  const most = d3.max(rows, (d) => Math.abs(d.wins - d.losses)), color = diverge([-most, 0, most])
  const middle = (team) => y(team) + y.bandwidth() / 2 + 4

  rampLegend(f, color, { label: small ? 'Wins minus losses' : 'Wins minus losses of the team in the row', format: (v) => fmt.signed(v, 0) })
  f.g.append('g').selectAll('text').data(teams).join('text').attr('x', (d) => x(d.team) + x.bandwidth() / 2).attr('y', -9).attr('text-anchor', 'middle').text((d) => d.team)
  f.g.append('g').selectAll('text').data(teams).join('text').attr('x', small ? -7 : 30 - left).attr('y', (d) => middle(d.team)).attr('text-anchor', small ? 'end' : 'start').text(label)
  if (!small) {
    f.g.append('text').attr('class', 'soft').attr('x', -left).attr('y', -9).text('Seed')
    f.g.append('g').selectAll('text').data(teams).join('text').attr('class', 'soft').attr('x', 12 - left).attr('y', (d) => middle(d.team)).attr('text-anchor', 'middle').text((d) => d.seed)
    f.g.append('text').attr('class', 'soft').attr('x', f.w + 54).attr('y', -9).attr('text-anchor', 'end').text('Total')
    f.g.append('g').selectAll('text').data(teams).join('text').attr('class', 'strong').attr('x', f.w + 54).attr('y', (d) => middle(d.team)).attr('text-anchor', 'end').text(record)
  }

  const cell = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${x(d.rival)},${y(d.team)})`)
  cell.append('rect').attr('width', x.bandwidth()).attr('height', y.bandwidth()).attr('rx', 2).attr('fill', (d) => (met(d) ? color(d.wins - d.losses) : C.faint)).attr('opacity', (d) => (met(d) ? 1 : 0.6))
  cell.filter(met).append('text').attr('x', x.bandwidth() / 2).attr('y', y.bandwidth() / 2 + 4).attr('text-anchor', 'middle').style('fill', (d) => inkOn(color(d.wins - d.losses))).text(record)
  tip(cell, (d) => ({ title: `${d.team} against ${d.rival}`, rows: met(d) ? [['Wins', d.wins], ['Losses', d.losses], ...(d.ties ? [['Ties', d.ties]] : [])] : [['Never met', '']] }))
}

export function takeaway(rows) {
  const pairs = rows.filter((d) => d.seed < d.rivalSeed && met(d)), upsets = pairs.filter((d) => d.losses > d.wins).length, held = pairs.filter((d) => d.wins > d.losses).length
  const lead = rows.filter((d) => d.seed === 1), wins = d3.sum(lead, (d) => d.wins), games = d3.sum(lead, met)
  return `The better seed has the winning record in ${held} of the ${pairs.length} pairs that met, the lower seed in ${upsets}. Top seed ${lead[0].team} won ${wins} of its ${games} meetings with the other top teams.`
}
