import { d3, panel, tip, alliance as paint, C, fmt } from '../../../lib/vault.js'
import { countBy, sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2017-40',
  title: 'What are we facing next match?',
  question: 'What can each of the six robots in this match do, and how many rotors will each alliance start?',
  form: 'Match preview sheet',
  family: 'cards',
  data: ['matches.csv', 'scouting_calb4201.csv'],
  scope: 'Los Angeles Regional 2017, match 57, from scouting of matches 1 to 56',
  shape: '[{ alliance, team, gears: [2, 0, 2], autoGears, climbs, start, score }] one row per robot',
  read: 'Small bars are the gears a robot delivered in each scouted match, oldest first. The chance of a third rotor tries every mix of the three robots’ past matches and counts how often they bring the 6 gears it needs. Scouted numbers from 4 or 5 matches per robot, so treat them as a hint.',
  adapt: 'Change MATCH. Next season, swap gears and climbs for your main jobs and set TARGET to the goal an alliance tries to reach.',
}

const EVENT = '2017calb', MATCH = 'qm57'
const TARGET = 6   // gears the robots must deliver for the third rotor
const STARTS = { boiler_side: 'Boiler side', center: 'Center', loading_side: 'Loading side' }

export function prepare({ matches, scouting_calb4201 }) {
  const next = matches.filter((m) => m.event === EVENT && m.match === MATCH)
  return next.flatMap((m) => [m.team1, m.team2, m.team3].map((team) => {
    const seen = sortBy(scouting_calb4201.filter((r) => r.team === team && r.match_number < m.num), 'match_number')
    const [start, times] = d3.greatest(Object.entries(countBy(seen, 'start_position')), (s) => s[1])
    return {
      alliance: m.alliance, team, gears: seen.map((r) => r.teleop_gears + r.auto_gear), autoGears: d3.sum(seen, (r) => r.auto_gear), climbs: d3.sum(seen, (r) => r.climb),
      start: times > seen.length / 2 ? STARTS[start] : 'Changes', score: m.score, chance: m.win_prob,
    }
  }))
}

function outlook(robots) {
  const totals = robots.reduce((sums, r) => sums.flatMap((s) => r.gears.map((g) => s + g)), [0])
  return { gears: d3.mean(totals), climbs: d3.sum(robots, (r) => r.climbs / r.gears.length), third: totals.filter((t) => t >= TARGET).length / totals.length }
}

export function draw(el, rows) {
  const root = panel(el), most = d3.max(rows, (d) => d3.max(d.gears))
  root.append('div').style('font-size', '15px').style('font-weight', 650).style('margin-bottom', '10px').text(`Qualification match ${MATCH.slice(2)}`)
  const side = root.append('div').style('display', 'grid').style('grid-template-columns', 'repeat(auto-fit, minmax(min(100%, 290px), 1fr))').style('gap', '26px').selectAll('section').data([...d3.group(rows, (d) => d.alliance)]).join('section')
    .style('min-width', 0).style('border-top', ([name]) => `5px solid ${paint(name)}`)

  side.append('div').style('font-size', '15px').style('font-weight', 650).style('padding', '10px 0 8px').text(([name]) => (name === 'red' ? 'Red alliance' : 'Blue alliance'))
  const tiles = side.append('div').style('display', 'grid').style('grid-template-columns', 'auto auto auto').style('gap', '8px').style('margin-bottom', '10px')
    .selectAll('div').data(([, g]) => { const o = outlook(g); return [['gears expected', fmt.one(o.gears)], ['climbs expected', fmt.one(o.climbs)], ['chance of 3 rotors', fmt.pct(o.third)]] }).join('div')
    .style('background', C.faint).style('border-radius', '4px').style('padding', '8px')
  tiles.append('div').style('font-size', '22px').style('font-weight', 650).style('line-height', '1.15').text((d) => d[1])
  tiles.append('div').style('color', C.ink2).text((d) => d[0])

  const table = side.append('table')
  table.append('thead').append('tr').selectAll('th').data(['Robot', 'Gears per match', 'Auto gear', 'Climb']).join('th').style('padding', '5px 4px').text((d) => d)
  const line = table.append('tbody').selectAll('tr').data(([, g]) => g).join('tr')
  const cell = () => line.append('td').style('padding', '9px 4px')
  const name = cell()
  name.append('div').style('font-size', '15px').style('font-weight', 650).text((d) => d.team)
  name.append('div').style('color', C.ink2).text((d) => (d.start === 'Changes' ? 'start changes' : `starts ${d.start.toLowerCase()}`))
  const gears = cell().append('div').style('display', 'inline-flex').style('align-items', 'flex-end').style('gap', '10px')
  gears.append('div').style('display', 'flex').style('align-items', 'flex-end').style('gap', '2px').style('height', '30px').selectAll('i').data((d) => d.gears).join('i')
    .style('width', '7px').style('height', (g) => `${Math.max(2, (30 * g) / most)}px`).style('background', (g) => (g ? C.s1 : C.muted)).style('border-radius', '1px')
  gears.append('b').style('font-size', '15px').style('min-width', '24px').text((d) => fmt.one(d3.mean(d.gears)))
  cell().text((d) => `${d.autoGears} of ${d.gears.length}`)
  cell().text((d) => `${d.climbs} of ${d.gears.length}`)
  tip(line, (d) => ({ title: `${d.team}, ${d.gears.length} scouted matches`, rows: [['Gears, oldest first', d.gears.join(', ')], ['Auto gears', d.autoGears], ['Climbs', d.climbs], ['Usual start', d.start]] }))
}

export function takeaway(rows) {
  const sides = [...d3.group(rows, (d) => d.alliance)].map(([name, g]) => ({ name, score: g[0].score, chance: g[0].chance, ...outlook(g) })).sort((a, b) => b.gears - a.gears), [more, less] = sides
  const plan = `Scouting expects ${fmt.one(more.gears)} gears from ${more.name} and ${fmt.one(less.gears)} from ${less.name}, with a third rotor for ${more.name} in ${fmt.pct(more.third)} of cases against ${fmt.pct(less.third)}.`
  const winner = d3.greatest(sides, (s) => s.score)
  return more.score === less.score ? plan : `${plan} In the real match ${winner.name} won ${winner.score} to ${sides.find((s) => s !== winner).score}, after a rating model gave it ${fmt.pct(winner.chance)}.`
}
