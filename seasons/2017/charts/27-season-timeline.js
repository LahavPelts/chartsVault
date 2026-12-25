import { d3, frame, xAxis, yAxis, legend, tip, C } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'

export const meta = {
  id: '2017-27',
  title: 'Where and when was the season played?',
  question: 'Which weeks were the busiest, and how did each region plan its season?',
  form: 'Event timeline',
  family: 'time',
  data: 'events.csv',
  scope: 'All of 2017, every official event in the file',
  shape: '[{ event, name, group, kind, monday, start, teams }] one row per event',
  read: 'Each dot is one event in the week it started, and a bigger dot had more teams. In a district, teams play small local events and then a district championship. Everywhere else they play larger regionals. Both roads end at the world championship. The smallest dots in the Michigan and World rows are finals between division winners.',
  adapt: 'Update DISTRICTS each year; new ones appear almost every season. Any list with a date and a size works.',
}

const DISTRICTS = {
  fim: 'Michigan', ne: 'New England', pnw: 'Pacific Northwest', ont: 'Ontario', fma: 'Mid-Atlantic', chs: 'Chesapeake', fnc: 'North Carolina', pch: 'Peachtree (Georgia)', isr: 'Israel', fin: 'Indiana',
}
const KINDS = { Regional: C.s1, 'District event': C.s4, 'District championship': C.s2, 'World championship': C.s3 }
const kindOf = (type) => (type === 'regional' ? 'Regional' : type === 'district' ? 'District event' : type === 'district_cmp' ? 'District championship' : 'World championship')

export function prepare({ events }) {
  return d3.sort(events.map((e) => {
    const kind = kindOf(e.type), start = new Date(e.start)
    return { event: e.event, name: e.name.trim(), group: kind === 'Regional' ? 'Regionals' : kind === 'World championship' ? 'World' : DISTRICTS[e.district] ?? e.district, kind, monday: +d3.utcMonday(start), start: +start, teams: e.teams }
  }), (d) => d.monday, (d) => -d.teams)
}

export function draw(el, rows) {
  const small = el.clientWidth < 560, size = d3.scaleSqrt([0, d3.max(rows, (d) => d.teams)], [0, small ? 5 : 8]), cell = 2 * size.range()[1] + 1.5
  const sizes = d3.rollup(rows, (g) => g.length, (d) => d.group), groups = ['Regionals', ...d3.sort([...sizes.keys()].filter((g) => g !== 'Regionals' && g !== 'World'), (g) => -sizes.get(g)), 'World']
  const left = small ? 78 : 126, width = (el.clientWidth || 720) - left - 8
  const weeks = d3.utcMonday.range(d3.min(rows, (d) => d.monday), d3.max(rows, (d) => d.monday) + 1).map(Number), across = Math.floor(width / weeks.length / cell)

  // dots of one group in one week form a small block, so a row is as tall as its busiest week needs
  const blocks = [...groupBy(rows, (d) => `${d.group} ${d.monday}`).values()], lines = (g) => Math.ceil(g.length / across)
  const tall = new Map(groups.map((name) => [name, d3.max(blocks.filter((g) => g[0].group === name), lines) * cell + 14]))
  const f = frame(el, { height: d3.sum(tall.values()) + 52, margin: { top: 6, right: 8, bottom: 46, left } })
  const x = d3.scaleBand(weeks, [0, f.w]), y = d3.scaleOrdinal(groups, d3.cumsum([0, ...groups.slice(0, -1)], (g) => tall.get(g) ?? 0))
  const dots = blocks.flatMap((g) => g.map((d, i) => {
    const line = Math.floor(i / across), inLine = Math.min(across, g.length - line * across)
    return { ...d, cx: x(d.monday) + x.bandwidth() / 2 + ((i % across) - (inLine - 1) / 2) * cell, cy: y(d.group) + tall.get(d.group) / 2 + (line - (lines(g) - 1) / 2) * cell }
  }))

  legend(f, Object.entries(KINDS).map(([label, color]) => ({ label, color, shape: 'dot' })))
  const row = f.g.append('g').selectAll('g').data(groups).join('g').attr('transform', (d) => `translate(0,${y(d)})`)
  row.append('line').attr('x1', -left).attr('x2', f.w).attr('stroke', C.grid)
  row.append('text').attr('x', -left + 2).attr('y', (d) => tall.get(d) / 2 + 4).text((d) => (small ? d.split(' (')[0].replace('Pacific Northwest', 'Pacific NW') : d))
  const date = d3.utcFormat('%-d %b')
  xAxis(f, x, { label: 'Week starting on Monday', format: (d, i) => (small && i % 2 ? '' : date(d)) })
  const marks = f.g.append('g').selectAll('circle').data(dots).join('circle').attr('cx', (d) => d.cx).attr('cy', (d) => d.cy).attr('r', (d) => size(d.teams)).attr('fill', (d) => KINDS[d.kind])
  tip(marks, (d) => ({ title: d.name, rows: [['Kind', d.kind], ['First day', d3.utcFormat('%-d %B')(d.start)], ['Teams', d.teams]] }), { focus: false })
}

export function takeaway(rows) {
  const weeks = d3.rollups(rows, (g) => g.length, (d) => d.monday), most = d3.max(weeks, (d) => d[1])
  const busy = weeks.filter((d) => d[1] === most).map((d) => d3.utcFormat('%-d %B')(d[0]))
  const districts = rows.filter((d) => d.kind === 'District event'), regionals = rows.filter((d) => d.kind === 'Regional'), size = (g) => Math.round(d3.mean(g, (d) => d.teams))
  return `The busiest ${busy.length > 1 ? 'weeks' : 'week'} started on ${busy.join(' and ')}, with ${most} of the ${rows.length} events${busy.length > 1 ? ' each' : ''}. A regional had ${size(regionals)} teams on average, a district event only ${size(districts)}.`
}
