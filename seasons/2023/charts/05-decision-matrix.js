import { d3, panel, tip, seq, inkOn, C, fmt } from '../../../lib/vault.js'
import { groupBy, top, uniqueBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2023-05',
  title: 'Who should be our second pick?',
  question: 'After captains and first picks are gone, which robot fits the job of a third robot best?',
  form: 'Decision matrix',
  family: 'ranking',
  data: ['scouting_phoenix5654.csv', 'teams.csv'],
  scope: 'Israel district championship 2023, the 6 best fits among the 29 robots that were not captains or first picks',
  shape: '[{ team, went, total, scores: { Defends: { value, score }, ... } }] one row per candidate, best total first',
  read: 'Each row is a candidate and each column is something we want from a third robot. A 5 means the robot is in the best fifth of all 45 robots at the event, a 1 means the last fifth. Few robots defend, so even a small share can give a high score there. The small number is what scouts saw. Important columns have a higher weight (x3). The total is the weighted average of the five scores.',
  adapt: 'Agree on CRITERIA and weights with your team before you look at names. Any yes or no column or count per match works.',
}

const EVENT = '2023iscmp', SHOW = 6
const WORKED = ['disrupted_opponent', 'defended_and_harassed', 'stopped_opponent_scoring', 'gave_alliance_advantage']
const CRITERIA = [
  { name: 'Defends', weight: 3, share: true, long: 'matches where its defense worked', value: (r) => +WORKED.includes(r.defense_rating) },
  { name: 'Balances', weight: 3, share: true, long: 'matches that ended level on the charge station', value: (r) => +(r.endgame === 'engaged') },
  { name: 'Low row', weight: 2, long: 'pieces on the low row per match, teleop', value: (r) => r.tele_low_cones + r.tele_low_cubes },
  { name: 'Auto piece', weight: 1, long: 'pieces per match in auto', value: (r) => r.auto_pieces },
  { name: 'Leaves', weight: 1, share: true, long: 'matches where it left the community in auto', value: (r) => r.mobility },
]
const report = (r) => `${r.match} ${r.team}`   // some robots were scouted twice in one match, the last report counts
const show = (c, v) => (c.share ? fmt.pct(v) : fmt.one(v))

export function prepare({ scouting_phoenix5654, teams }) {
  const played = uniqueBy(scouting_phoenix5654.filter((r) => r.event === EVENT && r.team_matches_schedule !== 0 && r.role !== 'no_show'), report, 'last')
  const robots = [...groupBy(played, 'team')].map(([team, g]) => ({ team, scores: Object.fromEntries(CRITERIA.map((c) => [c.name, { value: mean(g.map(c.value)) }])) }))
  for (const { name } of CRITERIA) for (const d of robots) {
    const below = robots.filter((o) => o.scores[name].value < d.scores[name].value).length / robots.length
    d.scores[name].score = 1 + Math.floor(5 * below)
  }
  const draft = new Map(teams.filter((t) => t.event === EVENT).map((t) => [t.team, t]))
  const free = robots.filter((d) => { const { pick } = draft.get(d.team); return pick === null || pick > 1 })
  return top(free.map((d) => ({
    team: d.team, went: draft.get(d.team).alliance, scores: d.scores,
    total: d3.sum(CRITERIA, (c) => c.weight * d.scores[c.name].score) / d3.sum(CRITERIA, (c) => c.weight),
  })), SHOW, 'total')
}

export function draw(el, rows) {
  const root = panel(el), narrow = el.clientWidth < 520, color = seq([0.5, 5.5]), best = rows[0].total
  const table = root.append('table').style('table-layout', 'fixed'), pad = narrow ? '7px 2px' : '9px 6px'
  const head = table.append('thead').append('tr')
  head.append('th').style('width', narrow ? '60px' : '112px').style('vertical-align', 'bottom').style('padding-left', narrow ? '4px' : '10px').text('Robot')
  const th = head.selectAll('th.c').data(CRITERIA).join('th').attr('class', 'c').style('text-align', 'center').style('vertical-align', 'bottom').style('padding', pad)
  th.append('div').style('color', C.ink).style('font-size', narrow ? '10.5px' : null).text((c) => c.name)
  th.append('div').style('font-weight', 400).text((c) => (narrow ? `x${c.weight}` : `weight x${c.weight}`))
  head.append('th').style('width', narrow ? '46px' : '190px').style('text-align', 'left').style('vertical-align', 'bottom').style('padding-left', narrow ? '6px' : '12px').text('Total')

  const tr = table.append('tbody').selectAll('tr').data(rows).join('tr').style('background', (d) => (d.total === best ? C.faint : null))
  const name = tr.append('td').style('padding', pad).style('padding-left', narrow ? '4px' : '10px').style('border-left', (d) => `4px solid ${d.total === best ? C.ink : 'transparent'}`)
  name.append('div').style('font-size', (d) => (d.total === best ? '16px' : '13px')).style('font-weight', (d) => (d.total === best ? 700 : 600)).text((d) => d.team)
  name.append('div').style('color', C.ink2).style('font-size', '11px').text((d) => (d.went ? `${narrow ? '' : 'went to '}alliance ${d.went}` : 'not picked'))

  const cell = tr.selectAll('td.c').data((d) => CRITERIA.map((c) => ({ d, c, ...d.scores[c.name] }))).join('td').attr('class', 'c').style('padding', '2px 1px')
  const box = cell.append('div').attr('class', 'mark').style('text-align', 'center').style('padding', '6px 0').style('border-radius', '3px')
    .style('background', (q) => color(q.score)).style('color', (q) => inkOn(color(q.score)))
  box.append('div').style('font-size', '17px').style('font-weight', 650).style('line-height', 1.1).text((q) => q.score)
  box.append('div').style('font-size', '11px').text((q) => show(q.c, q.value))
  tip(box, (q) => ({ title: `${q.d.team}: ${q.score} out of 5`, rows: [[q.c.long, show(q.c, q.value)], ['Adds to the total', `${q.score} x ${q.c.weight}`]] }))

  const total = tr.append('td').style('text-align', 'left').style('padding-left', narrow ? '6px' : '12px').append('div').style('display', 'flex').style('align-items', 'center').style('gap', '8px')
  total.append('b').style('font-size', (d) => (d.total === best ? '18px' : '14px')).style('font-weight', (d) => (d.total === best ? 700 : 500)).text((d) => fmt.one(d.total))
  if (!narrow) total.append('div').style('flex', 1).append('div').style('height', '14px').style('border-radius', '0 3px 3px 0')
    .style('width', (d) => `${20 * d.total}%`).style('background', (d) => (d.total === best ? C.ink : C.muted))
}

export function takeaway(rows) {
  const [a, b] = rows, next = rows.slice(1).filter((d) => d.total === b.total).map((d) => d.team), left = rows.filter((d) => !d.went).length, five = CRITERIA.filter((c) => a.scores[c.name].score === 5).map((c) => c.name.toLowerCase())
  return `${a.team} wins with ${fmt.one(a.total)} out of 5, just ahead of ${next.join(' and ')} with ${fmt.one(b.total)}. It scores a full 5 in ${five.length} of ${CRITERIA.length} columns. ${left} of the ${rows.length} candidates ${left === 1 ? 'was' : 'were'} not picked by any alliance.`
}
