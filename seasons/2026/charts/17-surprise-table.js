import { d3, panel, tip, diverge, inkOn, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { sum } from '../../../lib/stats.js'

export const meta = {
  id: '2026-17',
  title: 'Do robots that cross the bump get stuck more?',
  question: 'Does the way a robot crosses the field go together with getting stuck?',
  form: 'Cross-tab with surprise colours',
  family: 'relationship',
  data: 'scouting_4089.csv',
  scope: 'Pacific Northwest championship 2026, 87 qualification matches, one count per robot and match',
  shape: '[{ route, stuck, count, expected, surprise, rowTotal, robots }] one row per cell of the table; robots is how many different robots used that route',
  read: 'The field has two ways to the middle: over a bump, or through a low tunnel (the trench). Each row is a way of crossing, each column is what happened. The big number counts robots in a match. The small number is what we would expect if the route made no difference. Teal means more than expected, orange means fewer. Strong colours are surprises: chance alone rarely gives them. Pale cells can be luck. The same robot is counted once for every match it played, so a row with few different robots says less than its total suggests. Several scouts watched each robot, so an answer counts when at least half of them gave it.',
  adapt: 'Works for any two yes/no or multiple-choice columns. Change ROUTES and STUCK. Join rare answers together, because expected counts below about 5 are not reliable.',
}

const has = (column, ...words) => (r) => words.includes(r[column])
const BUMP = has('field_traversal', 'bump', 'both'), TRENCH = has('field_traversal', 'trench', 'both'), ON_BUMP = has('beached', 'on_bump', 'both')
const ON_FUEL = has('beached', 'on_fuel', 'both')
const ROUTES = ['Bump only', 'Bump and trench', 'Trench only'], STUCK = ['Never stuck', 'Stuck on fuel', 'Stuck on the bump']

export function prepare({ scouting_4089 }) {
  const robots = [...groupBy(scouting_4089, (r) => `${r.match} ${r.team}`).values()].map((g) => {
    const most = (test) => g.filter(test).length * 2 >= g.length, bump = most(BUMP), trench = most(TRENCH)
    return { team: g[0].team, route: bump && trench ? ROUTES[1] : bump ? ROUTES[0] : trench ? ROUTES[2] : null, stuck: most(ON_BUMP) ? STUCK[2] : most(ON_FUEL) ? STUCK[1] : STUCK[0] }
  }).filter((r) => r.route)   // robots that never crossed are left out
  const count = (test) => robots.filter(test).length, n = robots.length
  return ROUTES.flatMap((route) => STUCK.map((stuck) => {
    const row = count((r) => r.route === route), column = count((r) => r.stuck === stuck), expected = (row * column) / n, cell = count((r) => r.route === route && r.stuck === stuck)
    return { route, stuck, count: cell, expected, surprise: (cell - expected) / Math.sqrt(expected * (1 - row / n) * (1 - column / n)), rowTotal: row, robots: new Set(robots.filter((r) => r.route === route).map((r) => r.team)).size }   // adjusted residual: beyond 2 is rare by chance
  }))
}

const word = (s) => (Math.abs(s) < 2 ? 'could be luck' : s > 0 ? 'more than expected' : 'fewer than expected')

export function draw(el, rows) {
  const root = panel(el), wide = el.clientWidth >= 500, color = diverge([-5, 0, 5])
  const key = root.append('div').style('display', 'flex').style('gap', '10px').style('align-items', 'center').style('flex-wrap', 'wrap').style('margin-bottom', '10px')
    .style('color', C.ink2)
  key.append('span').text(wide ? 'Fewer than expected' : 'Fewer')
  key.append('div').style('display', 'flex').style('gap', '1px').selectAll('i').data(color.range()).join('i').style('width', wide ? '22px' : '15px').style('height', '11px')
    .style('background', (c) => c)
  key.append('span').text('More than expected')

  const table = root.append('div').style('display', 'grid').style('grid-template-columns', wide ? '150px repeat(3, 1fr)' : '66px repeat(3, 1fr)').style('gap', '3px')
  table.append('div')
  table.selectAll('.top').data(STUCK).join('div').attr('class', 'top').style('font-weight', 650).style('font-size', wide ? '14px' : '12px').style('padding', '4px 2px 6px')
    .style('text-align', 'center').style('align-self', 'end').text((d) => d)
  for (const route of ROUTES) {
    const cells = rows.filter((d) => d.route === route), head = table.append('div').style('align-self', 'center').style('padding-right', '6px')
    head.append('div').style('font-weight', 650).style('font-size', wide ? '14px' : '12px').text(route)
    head.append('div').style('color', C.ink2).text(wide ? `${cells[0].rowTotal} times, ${cells[0].robots} robots` : `${cells[0].rowTotal} times`)
    const box = table.selectAll(null).data(cells).join('div').attr('class', 'mark').style('background', (d) => color(d.surprise)).style('color', (d) => inkOn(color(d.surprise)))
      .style('min-height', wide ? '96px' : '84px').style('border-radius', '3px').style('display', 'flex').style('flex-direction', 'column').style('align-items', 'center')
        .style('justify-content', 'center')
    box.append('b').style('font-size', wide ? '27px' : '21px').style('line-height', 1.15).style('font-variant-numeric', 'tabular-nums').text((d) => d.count)
    box.append('span').text((d) => `${fmt.auto(+d.expected.toFixed(d.expected < 10 ? 1 : 0))} expected`)
    tip(box, (d) => ({ title: `${d.route}, ${d.stuck.toLowerCase()}`,
      rows: [['Counted', d.count], ['Expected', fmt.one(d.expected)], ['Share of this route', fmt.pct(d.count / d.rowTotal)], ['Surprise', word(d.surprise)]] }))
  }
}

export function takeaway(rows) {
  const share = (route) => { const g = rows.filter((d) => d.route === route); return sum(g.filter((d) => d.stuck !== STUCK[0]).map((d) => d.count)) / g[0].rowTotal }
  const bump = rows.filter((d) => d.route === ROUTES[0] && d.stuck !== STUCK[0]), most = d3.greatest(bump, (d) => d.count)
  return `Robots that only used the bump got stuck in ${fmt.pct(share(ROUTES[0]))} of their matches, against ${fmt.pct(share(ROUTES[2]))} for the trench. ` +
    `Most of them were ${most.stuck.toLowerCase()} (${most.count} of ${sum(bump.map((d) => d.count))})${most.stuck === STUCK[1] ? ', not on the bump itself.' : '.'} ` +
    `Only ${bump[0].robots} different robots are behind these ${bump[0].rowTotal} cases, so check it at another event.`
}
