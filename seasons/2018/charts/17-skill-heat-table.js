import { d3, panel, memory, seq, inkOn, tip, fmt } from '../../../lib/vault.js'
import { top, sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2018-17',
  title: 'Which robot is good at what?',
  question: 'Who puts cubes where, and who can also climb?',
  form: 'Heat table',
  family: 'comparison',
  data: 'pit_pnw_crossteam.csv',
  scope: 'Pacific Northwest 2018, the 14 busiest of 64 scouted robots, each at its best event',
  shape: '[{ team, event, auto, switch, exchange, scale, cubes, climb }] one row per robot',
  read: 'Every number is an average per match (climb is the share of matches), counted by scouts of several teams. A stronger colour means better inside that column only. The exchange is the slot that feeds the vault. Switch counts both switches. Click a column name to sort.',
  adapt: 'List the columns you care about in COLUMNS. Each gets its own colour scale, so percent and counts can stand side by side.',
}

const SHOW = 14
const COLUMNS = [
  { key: 'cubes', label: 'All cubes' },
  { key: 'auto', label: 'Auto' },
  { key: 'switch', label: 'Switch' },
  { key: 'exchange', label: 'Exchange' },
  { key: 'scale', label: 'Scale' },
  { key: 'climb', label: 'Climb', percent: true },
]
const show = (c, v) => (c.percent ? fmt.pct(v) : fmt.one(v))

export function prepare({ pit_pnw_crossteam }) {
  return top(pit_pnw_crossteam, SHOW, 'avg_cubes_total').map((t) => ({
    team: t.team, event: t.event, cubes: t.avg_cubes_total, auto: t.avg_auto_switch + t.avg_auto_scale,
    switch: t.avg_tele_switch + (t.avg_tele_opp_switch ?? 0), exchange: t.avg_tele_exchange, scale: t.avg_tele_scale, climb: t.climb_pct / 100,
  }))
}

export function draw(el, rows, context) {
  const root = panel(el), state = memory(el, { sort: 'cubes' })
  const colors = new Map(COLUMNS.map((c) => [c.key, seq([0, d3.max(rows, (d) => d[c.key])])]))
  const narrow = el.clientWidth < 500, table = root.append('table').style('table-layout', 'fixed').style('border-collapse', 'separate').style('border-spacing', '2px')

  const head = table.append('thead').append('tr')
  head.append('th').style('width', narrow ? '38px' : '64px').style('padding', '4px 2px').text('Team')
  head.selectAll('th.sort').data(COLUMNS).join('th').attr('class', 'sort').attr('aria-sort', (c) => (c.key === state.sort ? 'descending' : 'none'))
    .style('padding', 0).style('text-align', 'center')
    .append('button').attr('type', 'button').style('font', 'inherit').style('background', 'none').style('border', 0).style('cursor', 'pointer').style('width', '100%').style('padding', '6px 0')
    .style('font-size', narrow ? '10px' : '12px').style('color', (c) => (c.key === state.sort ? 'var(--ink)' : 'var(--ink-2)'))
    .text((c) => c.label + (c.key === state.sort ? ' ▾' : ''))
    .on('click', (e, c) => { state.sort = c.key; draw(el, rows, context); el.querySelector('th[aria-sort=descending] button').focus() })

  const line = table.append('tbody').selectAll('tr').data(sortBy(rows, state.sort, 'desc')).join('tr')
  line.append('td').style('padding', '4px 2px').style('font-weight', 600).style('border', 0).text((d) => d.team)
  const cells = line.selectAll('td.cell').data((d) => COLUMNS.map((c) => ({ row: d, column: c, value: d[c.key] }))).join('td').attr('class', 'cell')
    .style('text-align', 'center').style('padding', '6px 0').style('border', 0).style('border-radius', '2px')
    .style('background', (d) => colors.get(d.column.key)(d.value)).style('color', (d) => inkOn(colors.get(d.column.key)(d.value)))
    .text((d) => show(d.column, d.value))
  tip(cells, (d) => {
    const place = 1 + rows.filter((r) => r[d.column.key] > d.value).length
    return { title: `${d.row.team}, ${d.column.label.toLowerCase()}`, rows: [[d.column.percent ? 'Matches with a climb' : 'Average per match', show(d.column, d.value)], ['Place in this table', `${place} of ${rows.length}`], ['Event', d.row.event]] }
  })
}

export function takeaway(rows) {
  const best = (k) => d3.greatest(rows, (d) => d[k]), half = rows.filter((d) => d.climb >= 0.5), busy = best('cubes'), scale = best('scale')
  return `${busy.team} moves the most cubes, ${fmt.one(busy.cubes)} a match, and ${scale.team} leads on the scale with ${fmt.one(scale.scale)}. Only ${half.length} of these ${rows.length} cube movers climbed in at least half of their matches.`
}
