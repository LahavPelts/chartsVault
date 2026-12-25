import { panel, memory, tip, C, fmt } from '../../../lib/vault.js'
import { summarise, sortBy, join } from '../../../lib/data.js'
import { mean, percentRanks } from '../../../lib/stats.js'

export const meta = {
  id: '2026-05',
  title: 'Who is still free, and who is next?',
  question: 'Which robot do we pick now, when others are already taken?',
  form: 'Pick-list board',
  family: 'ranking',
  data: ['scouting_3128.csv', 'teams.csv'],
  scope: 'Curie division 2026, 124 qualification matches, 74 robots; the two top seeds are taken as an example',
  shape: '[{ team, name, rank, fuel, feeds, defence, lost, first, second }] one row per robot',
  read: 'The left list is for the first pick: robots that score the most fuel. The right list is for the second pick, a helper: robots that pass a lot of fuel and also defend. Click a robot when another alliance takes it. It leaves both lists and the next one moves up. Click its number at the bottom to put it back. Numbers are averages per match from scouts. Robots that were stuck or broken for more than 20 seconds a match are left out of the helper list.',
  adapt: 'Change what first and second mean in prepare(). Keep to three numbers on a card, because nobody reads more during alliance selection.',
}

const EVENT = '2026cur', SHOW = 7, MAX_LOST = 20
const LISTS = [
  { key: 'first', title: 'First pick', need: 'scores the most fuel' },
  { key: 'second', title: 'Second pick', need: 'passes fuel and defends' },
]
const NUMBERS = [['fuel', 'fuel scored', ''], ['feeds', 'fuel passed', ''], ['defence', 'defending', ' s']]

export function prepare({ scouting_3128, teams }) {
  const average = (value) => (g) => mean(g.map(value))
  // a few robots were scouted twice in one match, so first one row per match, then one per robot
  const perMatch = summarise(scouting_3128, ['team', 'match'], {
    auto: average((r) => r.auto_fuel_scored_est), teleop: average((r) => r.tele_fuel_scored_est), feeds: average((r) => r.auto_feeds + r.tele_feeds),
    defence: average((r) => r.defending_seconds), lost: average((r) => r.out_of_action_seconds),
  })
  const robots = summarise(perMatch, 'team', {
    fuel: (g) => mean(g.map((r) => r.auto)) + mean(g.map((r) => r.teleop)), feeds: average((r) => r.feeds), defence: average((r) => r.defence), lost: average((r) => r.lost),
  })
  // passing and defending have different units, so each robot gets its place (0 to 1) in both and the average of the two
  const feeds = percentRanks(robots.map((r) => r.feeds)), defence = percentRanks(robots.map((r) => r.defence))
  const scored = robots.map((r, i) => ({ ...r, first: r.fuel, second: r.lost <= MAX_LOST ? (feeds[i] + defence[i]) / 2 : null }))
  return sortBy(join(scored, teams.filter((t) => t.event === EVENT).map(({ team, name, rank }) => ({ team, name, rank })), 'team'), 'rank', 'asc')
}

const free = (rows, key, taken) => sortBy(rows.filter((r) => r[key] !== null && !taken.includes(r.team)), key, 'desc')

export function draw(el, rows) {
  const state = memory(el, { taken: rows.slice(0, 2).map((r) => r.team) }), root = panel(el), wide = el.clientWidth >= 500
  const toggle = (team) => { state.taken = state.taken.includes(team) ? state.taken.filter((t) => t !== team) : [...state.taken, team]; draw(el, rows) }
  const board = root.append('div').style('display', 'grid').style('grid-template-columns', '1fr 1fr').style('gap', wide ? '20px' : '8px')

  for (const { key, title, need } of LISTS) {
    const column = board.append('div').style('min-width', 0), list = free(rows, key, state.taken).slice(0, SHOW)
    column.append('div').style('font-size', '14px').style('font-weight', 650).text(title)
    column.append('div').style('color', C.ink2).style('margin-bottom', '7px').text(need)
    const cards = column.selectAll('button').data(list).join('button').attr('type', 'button').attr('class', 'mark').on('click', (e, d) => toggle(d.team))
      .style('display', 'block').style('width', '100%').style('box-sizing', 'border-box').style('text-align', 'left').style('font', 'inherit').style('color', C.ink).style('cursor', 'pointer').style('margin-bottom', '6px').style('padding', wide ? '7px 11px' : '6px 7px')
      .style('border-radius', '5px').style('border', (d, i) => `1px solid ${i ? C.grid : C.s1}`).style('border-left', (d, i) => `5px solid ${i ? C.axis : C.s1}`).style('background', (d, i) => (i ? C.surface : 'var(--q1)'))
    const head = cards.append('div').style('display', 'flex').style('gap', '7px').style('align-items', 'baseline')
    head.append('b').style('font-size', '15px').text((d) => d.team)
    head.append('span').style('color', C.ink2).style('flex', 1).style('min-width', 0).style('overflow', 'hidden').style('text-wrap', 'nowrap').style('text-overflow', 'ellipsis').text((d) => (wide ? d.name : ''))
    head.append('span').style('font-weight', (d, i) => (i ? 400 : 650)).style('text-wrap', 'nowrap').text((d, i) => (i ? '' : 'next'))
    const numbers = cards.append('div').style('display', 'grid').style('grid-template-columns', '1fr 1fr 1fr').style('gap', '4px').style('margin-top', '2px')
    for (const [column, label, unit] of NUMBERS) {
      const cell = numbers.append('div').style('display', 'flex').style('flex-wrap', 'wrap').style('column-gap', '4px').style('align-items', 'baseline')
      cell.append('b').style('font-variant-numeric', 'tabular-nums').text((d) => fmt.int(d[column]) + unit)
      cell.append('span').style('font-size', '11px').style('color', C.ink2).text(wide ? label : label.split(' ').at(-1))
    }
    tip(cards, (d) => ({ title: `${d.team} ${d.name}`, rows: [['Rank', fmt.nth(d.rank)], ['Fuel scored', fmt.int(d.fuel)], ['Fuel passed', fmt.int(d.feeds)], ['Defending', `${fmt.int(d.defence)} s`], ['Stuck or broken', `${fmt.int(d.lost)} s`]] }), { focus: false })
  }
  const strip = root.append('div').style('display', 'flex').style('flex-wrap', 'wrap').style('gap', '6px').style('align-items', 'center').style('margin-top', '8px')
  strip.append('span').style('color', C.ink2).text(state.taken.length ? 'Taken, click to put back:' : 'Nobody is taken yet. Click a robot.')
  strip.selectAll('button').data(state.taken).join('button').attr('type', 'button').attr('class', 'vc-button').attr('aria-label', (t) => `Put ${t} back`).style('text-decoration', 'line-through').text((t) => t).on('click', (e, t) => toggle(t))
}

export function takeaway(rows) {
  const taken = rows.slice(0, 2).map((r) => r.team), first = free(rows, 'first', taken), [helper] = free(rows, 'second', taken)
  return `With ${taken.join(' and ')} taken, ${first[0].team} is the scorer to pick: ${fmt.int(first[0].fuel)} fuel a match, ${fmt.int(first[0].fuel - first[1].fuel)} more than ${first[1].team}. ` +
    `The best helper is ${helper.team}, which passes ${fmt.int(helper.feeds)} fuel and defends for ${fmt.int(helper.defence)} seconds.`
}
