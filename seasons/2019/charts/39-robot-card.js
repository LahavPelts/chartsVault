import { d3, panel, choose, memory, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy, matchOrder, rank } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2019-39',
  title: 'Everything about one robot on one card',
  question: 'What should our drivers know about this robot before we play with it or against it?',
  form: 'Team card',
  family: 'cards',
  data: ['scouting_4611_ohcl.csv', 'pit_4611_ohcl.csv', 'teams.csv'],
  scope: 'Buckeye Regional 2019, 90 qualification matches, the 24 robots of the playoffs to choose from',
  shape: '[{ team, name, matches, points, panels, cargo, climb, ...Rank, places, log, facts }] one row per robot',
  read: 'Start with the sentence under the name, then the four big numbers. Points count placed pieces and the climb. The place compares all 60 robots and is only written for the better half. The small bars show each match in order. The table puts what the team said in the pit next to what scouts saw. Scouts miss some cargo, so cargo numbers are a little low.',
  adapt: 'Keep the order: sentence, big numbers, bars, facts. Rewrite prepare() with next season’s pieces and pit questions.',
}

const EVENT = '2019ohcl', START = 3641
const PANEL = 2, CARGO = 3, CLIMB = [0, 3, 6, 12]
const PLACES = { 'Cargo ship': /ship/, 'Rocket, low': /rocket.*low/, 'Rocket, middle': /rocket.*mid/, 'Rocket, high': /rocket.*high/ }
const count = (r, pattern) => d3.sum(Object.keys(r).filter((k) => /^(ss|tele)_/.test(k) && pattern.test(k)), (k) => r[k])

export function prepare({ scouting_4611_ohcl, pit_4611_ohcl, teams }) {
  let rows = [...groupBy(scouting_4611_ohcl.filter((r) => r.showed_up), 'team')].map(([team, g]) => {
    const log = sortBy(g, (r) => matchOrder(r.match)).map((r) => ({ match: r.match, panels: count(r, /hatch/), cargo: count(r, /cargo/) }))
    const pit = pit_4611_ohcl.find((p) => p.team === team)
    const seen = (test, known = g) => (known.some(test) ? `In ${known.filter(test).length} of ${known.length} matches` : 'Not at this event')
    const reach = ['high', 'mid', 'low'].find((l) => pit['reach_' + l]), level = { high: 'High', mid: 'Middle', low: 'Low' }[reach]
    const panels = mean(log.map((r) => r.panels)), cargo = mean(log.map((r) => r.cargo)), climb = mean(g.map((r) => CLIMB[r.climb_level]))
    return {
      team, name: teams.find((t) => t.event === EVENT && t.team === team).name, matches: g.length, panels, cargo, climb, points: PANEL * panels + CARGO * cargo + climb,
      places: Object.entries(PLACES).map(([place, pattern]) => ({ place, value: mean(g.map((r) => count(r, pattern))) })), log,
      facts: [
        ['Highest rocket level', level ?? 'Cargo ship only', level ? seen((r) => count(r, PLACES[`Rocket, ${level.toLowerCase()}`])) : ''],
        ['Climb', pit.climb_max ? `Level ${pit.climb_max}` : 'No climb',
          pit.climb_max ? seen((r) => r.climb_level >= pit.climb_max, g.filter((r) => r.climb_level !== null)) : ''],
        ['Cargo from the floor', pit.ground_cargo ? 'Yes' : 'No', seen((r) => r.ground_cargo)],
        ['Main job is defense', { yes: 'Yes', no: 'No' }[pit.defense_focus] ?? 'Sometimes', seen((r) => r.defended)],
        ['Drivetrain', pit.drivetrain[0].toUpperCase() + pit.drivetrain.slice(1),
          g.some((r) => r.failed) ? `Played ${g.length} matches` : `Never stopped in ${g.length} matches`],
      ],
    }
  })
  for (const key of ['points', 'panels', 'cargo', 'climb']) rows = rank(rows, key, { name: key + 'Rank' })
  const playoffs = new Set(teams.filter((t) => t.event === EVENT && t.alliance !== null).map((t) => t.team))
  return d3.sort(rows, (d) => d.team !== START, (d) => d.team).map((d) => ({ ...d, of: rows.length })).filter((d) => playoffs.has(d.team))
}

const role = (d) => {
  const share = d.panels / (d.panels + d.cargo), ship = d.places[0].value / d3.sum(d.places, (p) => p.value)
  const piece = share > 0.65 ? 'mostly hatch panels' : share < 0.35 ? 'mostly cargo' : 'both panels and cargo'
  return `Places ${piece}, ${ship > 0.65 ? 'mainly on the cargo ship' : ship < 0.35 ? 'mainly in the rocket' : 'on the ship and in the rocket'}, and adds ${fmt.one(d.climb)} points with its climb.`
}

export function draw(el, rows) {
  const state = memory(el, { team: rows[0].team }), d = rows.find((r) => r.team === state.team), root = panel(el)
  const card = root.append('div').style('border', '1px solid var(--axis)').style('border-radius', '8px').style('padding', '16px 18px')
  const grid = (width, gap) => card.append('div').style('display', 'grid').style('grid-template-columns', `repeat(auto-fit, minmax(${width}px, 1fr))`)
    .style('gap', gap).style('margin-top', '16px')
  const title = (box, text) => box.append('div').style('font-weight', 600).style('margin-bottom', '8px').text(text)

  const head = card.append('div').style('display', 'flex').style('flex-wrap', 'wrap').style('justify-content', 'space-between').style('gap', '6px 16px')
  const who = head.append('div').style('display', 'flex').style('flex-wrap', 'wrap').style('align-items', 'baseline').style('gap', '0 12px')
  who.append('span').style('font-size', '34px').style('font-weight', 700).style('line-height', 1.1).text(d.team)
  who.append('span').style('font-size', '16px').text(d.name)
  choose({ head: head.append('div') }, { label: 'Robot', options: rows.map((r) => r.team).sort((a, b) => a - b), value: d.team }, (v) => { state.team = v; draw(el, rows) })
  card.append('div').style('font-size', '14px').style('margin-top', '6px').text(role(d))

  const big = [['Points per match', 'points'], ['Hatch panels', 'panels'], ['Cargo', 'cargo'], ['Climb points', 'climb']]
  const tile = grid(118, '10px').selectAll('div').data(big).join('div').style('background', 'var(--faint)').style('border-radius', '6px').style('padding', '9px 12px')
  tile.append('div').style('color', 'var(--ink-2)').text((t) => t[0])
  tile.append('div').style('font-size', '24px').style('font-weight', 650).style('line-height', 1.25).text((t) => fmt.one(d[t[1]]))
  tile.append('div').style('color', 'var(--ink-2)').text((t) => (d[t[1] + 'Rank'] <= d.of / 2 ? `${fmt.nth(d[t[1] + 'Rank'])} of ${d.of}` : 'per match'))
  tip(tile, (t) => ({ title: `${d.team}: ${t[0].toLowerCase()}`, rows: [['Average per match', fmt.one(d[t[1]])], ['Matches scouted', d.matches]] }))

  const middle = grid(260, '18px 28px'), most = d3.max(rows, (r) => d3.max(r.log, (m) => m.panels + m.cargo)), high = 84
  const log = middle.append('div'), kinds = [['cargo', 'Cargo', C.s2], ['panels', 'Panels', C.s1]]
  title(log, 'Pieces in each match')
  const column = log.append('div').style('display', 'flex').style('align-items', 'flex-end').style('gap', '5px').style('height', `${high + 34}px`).selectAll('div')
    .data(d.log).join('div').style('flex', '1 1 0').style('text-align', 'center')
  column.append('div').style('font-weight', 600).text((m) => m.panels + m.cargo)
  column.selectAll('i').data((m) => kinds.map(([key, , color]) => ({ value: m[key], color })).filter((k) => k.value)).join('i').style('display', 'block')
    .style('border-radius', '2px').style('margin-bottom', '2px')
    .style('height', (k) => `${(high * k.value) / most - 2}px`).style('background', (k) => k.color)
  column.append('div').style('color', 'var(--ink-2)').style('font-size', '10px').style('border-top', '1px solid var(--axis)').text((m) => m.match.replace('qm', ''))
  tip(column, (m) => ({ title: `Match ${m.match.replace('qm', '')}`, rows: kinds.map(([key, name, color]) => [name, m[key], color]) }))
  const key = log.append('div').attr('class', 'vc-legend').style('color', 'var(--ink-2)').style('margin-top', '6px').selectAll('span').data([...kinds].reverse())
    .join('span')
  key.append('i').style('--k', (k) => k[2])
  key.append('em').style('font-style', 'normal').text((k) => k[1])

  const where = middle.append('div'), top = d3.max(d.places, (p) => p.value)
  title(where, 'Where it scores, pieces per match')
  const line = where.selectAll('div.place').data(d.places).join('div').attr('class', 'place').style('display', 'grid')
    .style('grid-template-columns', '92px 1fr 28px').style('align-items', 'center').style('height', '29px')
  line.append('span').text((p) => p.place)
  line.append('i').style('height', '14px').style('border-radius', '0 3px 3px 0').style('background', C.s3).style('width', (p) => `${(100 * p.value) / top}%`)
  line.append('b').style('text-align', 'right').style('font-weight', 600).text((p) => fmt.one(p.value))

  const table = card.append('table').style('margin-top', '18px'), left = (cell) => cell.style('text-align', 'left').style('padding-left', 0)
  left(table.append('tr').selectAll('th').data(['', 'Team said', 'Scouts saw']).join('th')).text(String)
  left(table.selectAll('tr.fact').data(d.facts).join('tr').attr('class', 'fact').selectAll('td').data((x) => x).join('td'))
    .style('color', (v, i) => (i ? null : 'var(--ink-2)')).text(String)
}

export function takeaway(rows) {
  const d = rows[0], totals = d.log.map((m) => m.panels + m.cargo), [low, high] = d3.extent(totals)
  return `${d.team} scores ${fmt.one(d.points)} points a match, ${d.pointsRank === 1 ? 'the most' : fmt.nth(d.pointsRank)} of ${d.of} robots, and ${fmt.one(d.climb)} of them come from the climb. Even its weakest of ${d.matches} matches had ${low} piece${low === 1 ? '' : 's'}; its best had ${high}.`
}
