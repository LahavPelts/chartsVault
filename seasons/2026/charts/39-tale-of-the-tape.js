import { d3, panel, tip, C, fmt } from '../../../lib/vault.js'
import { summarise } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2026-39',
  title: 'How do two Curie finalists compare?',
  question: 'Two strong robots met in the division final. What does each one do better?',
  form: 'Tale of the tape',
  family: 'cards',
  data: ['teams.csv', 'pit_3128.csv', 'scouting_3128.csv'],
  scope: 'Curie division 2026, two robots that met in the final, all their scouted qualification matches (10 for 254, 9 for 6369)',
  shape: '[{ label, from, digits, unit, a, b, better, teams: [{ team, name, record, shooter }] }] one row per line on the card; better is "a", "b" or null',
  read: 'Like the poster before a boxing match: one robot on each side, the thing that is compared in the middle. The bars of one line share a scale, and the check mark shows the better value. When the two are within 3% of each other, nobody gets a mark. Lines marked "claimed" were told by the team in the pit; the others are averages per match counted by scouts, who usually see a little less fuel than was really scored. A higher number is not always a better partner: look for the line you need.',
  adapt: 'Set TEAMS to any two robots, for example your last two pick candidates. Each entry of LINES is one line on the card.',
}

const EVENT = '2026cur', TEAMS = [254, 6369], CLOSE = 0.03   // values within 3% of each other get no check mark
const LINES = [   // label, where it comes from, digits, unit, value(scouted matches, pit answers)
  ['Fuel scored in auto', 'scouted', 0, '', (g) => mean(g.map((r) => r.auto_fuel_scored_est))],
  ['Fuel scored in teleop', 'scouted', 0, '', (g) => mean(g.map((r) => r.tele_fuel_scored_est))],
  ['Teleop shots that go in', 'scouted', 0, '%', (g) => (100 * d3.sum(g, (r) => r.tele_fuel_scored_est)) / d3.sum(g, (r) => r.tele_shots)],
  ['Fuel passed to partners', 'scouted', 0, '', (g) => mean(g.map((r) => r.tele_feeds))],
  ['Seconds of defence', 'scouted', 0, '', (g) => mean(g.map((r) => r.defending_seconds))],
  ['Shots per second', 'claimed', 0, '', (g, pit) => pit.balls_per_second],
  ['Fuel in the hopper', 'claimed', 0, '', (g, pit) => pit.hopper_capacity],
]
const COUNTED = ['auto_fuel_scored_est', 'tele_fuel_scored_est', 'tele_shots', 'tele_feeds', 'defending_seconds']
const SHOOTERS = { turret: 'turret shooter', double_turret: 'two turrets', single: 'one fixed barrel', double: 'two fixed barrels', triple: 'three fixed barrels', quad: 'four fixed barrels' }

export function prepare({ teams, pit_3128, scouting_3128 }) {
  const robots = TEAMS.map((team) => {
    const t = teams.find((r) => r.event === EVENT && r.team === team), pit = pit_3128.find((r) => r.team === team), sheets = scouting_3128.filter((r) => r.event === EVENT && r.team === team)
    const seen = summarise(sheets, 'match', Object.fromEntries(COUNTED.map((c) => [c, (g) => mean(g.map((r) => r[c]))])))   // two scouts on one match count once
    return { team, name: t.name, record: `${t.qual_w} won, ${t.qual_l} lost`, shooter: SHOOTERS[pit.shooter] ?? 'special shooter', pit, seen }
  })
  const heads = robots.map(({ team, name, record, shooter }) => ({ team, name, record, shooter }))
  return LINES.map(([label, from, digits, unit, value]) => {
    const [a, b] = robots.map((r) => value(r.seen, r.pit)), close = Math.abs(a - b) <= CLOSE * Math.max(a, b)
    return { label, from, digits, unit, a, b, better: close ? null : a > b ? 'a' : 'b', teams: heads }
  })
}

const text = (d, side) => `${d[side].toFixed(d.digits)}${d.unit}`

export function draw(el, rows) {
  const root = panel(el), small = el.clientWidth < 520, soft = 'var(--ink-2)', middle = small ? '112px' : '190px', COLOR = { a: C.s1, b: C.s2 }
  const card = root.append('div').style('border', '1px solid var(--axis)').style('border-radius', '8px').style('overflow', 'hidden')
  const line = (box) => box.style('display', 'grid').style('grid-template-columns', `1fr ${middle} 1fr`).style('align-items', 'center')

  const head = line(card.append('div')).style('background', 'var(--faint)').style('padding', small ? '12px 10px' : '18px 20px')
  const corner = (side, i) => {
    const t = rows[0].teams[i], box = head.append('div').style('text-align', i ? 'right' : 'left')
    box.append('div').style('font-size', small ? '30px' : '46px').style('font-weight', 750).style('line-height', 1).text(t.team)
    box.append('div').attr('class', 'mark').style('height', '5px').style('width', small ? '56px' : '92px').style('margin', i ? '7px 0 7px auto' : '7px 0').style('background', COLOR[side])
    box.append('div').style('font-weight', 650).style('font-size', small ? '12px' : '14px').text(t.name)
    for (const s of [t.record, t.shooter]) box.append('div').style('color', soft).text(s)
  }
  corner('a', 0)
  head.append('div').style('text-align', 'center').style('font-size', small ? '18px' : '24px').style('font-weight', 700).style('color', soft).text('vs')
  corner('b', 1)

  const row = line(card.selectAll('.row').data(rows).join('div').attr('class', 'row')).style('padding', small ? '7px 10px' : '9px 20px').style('border-top', '1px solid var(--grid)')
  const half = (side) => {
    const left = side === 'a', box = row.append('div').style('display', 'flex').style('flex-direction', left ? 'row' : 'row-reverse').style('align-items', 'center').style('gap', small ? '5px' : '10px')
    box.append('span').style('width', small ? '32px' : '48px').style('flex', 'none').style('text-align', left ? 'left' : 'right').style('font-size', small ? '15px' : '20px').style('font-weight', (d) => (d.better === side ? 750 : 450)).text((d) => text(d, side))
    box.append('span').style('width', '16px').style('height', '16px').style('flex', 'none').html((d) => (d.better === side ? '<svg width="16" height="16" viewBox="0 0 16 16" style="display:block"><circle cx="8" cy="8" r="8" fill="var(--good)"/><path d="M4.4 8.3l2.5 2.5 4.8-5.2" fill="none" stroke="var(--surface)" stroke-width="2"/></svg>' : ''))
    box.append('div').style('flex', 1).style('height', small ? '10px' : '14px').style('display', 'flex').style('justify-content', left ? 'flex-end' : 'flex-start')
      .append('div').attr('class', 'mark').style('height', '100%').style('width', (d) => `${(100 * d[side]) / Math.max(d.a, d.b)}%`).style('background', COLOR[side]).style('border-radius', left ? '3px 0 0 3px' : '0 3px 3px 0')
  }
  half('a')
  const name = row.append('div').style('text-align', 'center').style('padding', '0 8px')
  name.append('div').style('font-size', small ? '11px' : '13px').style('font-weight', 600).style('line-height', 1.2).text((d) => d.label)
  name.append('div').style('color', soft).style('font-size', '11px').text((d) => d.from)
  half('b')
  tip(row, (d) => ({ title: `${d.label} (${d.from})`, rows: d.teams.map((t, i) => { const side = 'ab'[i]; return [String(t.team), `${fmt.one(d[side])}${d.unit}`, COLOR[side]] }) }))
}

export function takeaway(rows) {
  const [a, b] = rows[0].teams, ahead = (s) => rows.filter((d) => d.better === s), fuel = rows.find((d) => d.label === 'Fuel scored in teleop'), other = ahead('b'), even = rows.filter((d) => !d.better)
  return `${a.team} is ahead in ${ahead('a').length} of ${rows.length} lines. In teleop it scores ${text(fuel, 'a')} fuel per match, ${b.team} scores ${text(fuel, 'b')}. ${b.team} ${other.length ? `leads in ${other.map((d) => d.label.toLowerCase()).join(' and ')}` : 'does not lead in any line'}${even.length ? `, and ${even.length} ${even.length === 1 ? 'line is' : 'lines are'} too close to call` : ''}.`
}
