import { d3, frame, xAxis, legend, tip, roomFor, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { rateInterval } from '../../../lib/stats.js'

export const meta = {
  id: '2025-37',
  title: 'Is an auto lead worth the same everywhere?',
  question: 'How often does the alliance that leads after auto win the match, in each part of the world and at each kind of event?',
  form: 'Forest plot',
  family: 'prediction',
  data: ['season_matches.csv', 'events.csv'],
  scope: 'All of 2025, every match with a leader after auto and a winner, official scores',
  shape: '[{ group, matches, wins, rate, low, high }] one row per group of events, highest rate first, and a last row for all matches',
  read: 'Auto is the first 15 seconds, when robots drive alone. Each square is one group of events: its place shows how often the auto leader won, its size shows how many matches there were. A district is a region with its own events; the district championships are counted in a row of their own. The line is the 95% range, where the true value most likely lies. The diamond at the bottom is all matches together. If a line crosses the dashed line, that group may simply be like all the others. An auto lead does not only cause wins: strong alliances are good at both.',
  adapt: 'Works for any yes or no result split into groups: by week, by event or by team. Change groupOf() and the test in prepare().',
}

const DISTRICTS = {
  pch: 'Peachtree', fin: 'Indiana', isr: 'Israel', ne: 'New England', fim: 'Michigan', ont: 'Ontario', pnw: 'Pacific Northwest', fma: 'Mid-Atlantic', fit: 'Texas', chs: 'Chesapeake', fnc: 'North Carolina', fsc: 'South Carolina',
}
const TYPES = { regional: 'Regionals', district_cmp: 'District championships', champs_div: 'FIRST Championship', einstein: 'FIRST Championship' }
const groupOf = (event) => TYPES[event.type] ?? DISTRICTS[event.district]
const ALL = 'All matches'

export function prepare({ season_matches, events }) {
  const event = new Map(events.map((e) => [e.event, e])), clear = season_matches.filter((m) => m.red_auto !== m.blue_auto && m.red !== m.blue)
  const row = (group, g) => {
    const wins = g.filter((m) => (m.red_auto > m.blue_auto) === (m.red > m.blue)).length
    return { group, matches: g.length, wins, ...rateInterval(wins, g.length) }
  }
  const rows = [...groupBy(clear, (m) => groupOf(event.get(m.event)))].map(([group, g]) => row(group, g))
  return [...d3.sort(rows, (d) => -d.rate), row(ALL, clear)]
}

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) >= 560, all = rows.at(-1), groups = rows.slice(0, -1), line = 25
  const f = frame(el, { height: rows.length * line + 88, margin: { top: 26, left: roomFor(rows.map((d) => d.group)), right: wide ? 170 : 50, bottom: 46 } })
  const x = d3.scaleLinear([d3.min(rows, (d) => d.low), d3.max(rows, (d) => d.high)], [0, f.w]).nice(), y = (d) => (rows.indexOf(d) + 0.5) * line + (d === all ? 12 : 0)
  const box = (d) => 24 * Math.sqrt(d.matches / d3.max(groups, (q) => q.matches))

  legend(f, [{ label: 'One group, bigger = more matches', color: C.s1 }, { label: 'All matches', color: C.s2 }])
  xAxis(f, x, { label: 'Matches won by the leader after auto', format: fmt.pct, grid: true, ticks: wide ? 7 : 4 })
  f.g.append('line').attr('class', 'ref').attr('x1', x(all.rate)).attr('x2', x(all.rate)).attr('y2', y(all) - 10)
  f.g.append('line').attr('x1', -f.margin.left).attr('x2', f.w + f.margin.right).attr('y1', y(all) - 18).attr('y2', y(all) - 18).attr('stroke', C.axis)
  f.g.append('g').selectAll('line').data(groups).join('line').attr('x1', (d) => x(d.low)).attr('x2', (d) => x(d.high)).attr('y1', y).attr('y2', y)
    .attr('stroke', C.ink2).attr('stroke-width', 2)
  f.g.append('g').selectAll('rect').data(groups).join('rect').attr('x', (d) => x(d.rate) - box(d) / 2).attr('y', (d) => y(d) - box(d) / 2).attr('width', box)
    .attr('height', box).attr('fill', C.s1).attr('stroke', C.surface)
  f.g.append('path').attr('d', `M${x(all.low)},${y(all)}L${x(all.rate)},${y(all) - 8}L${x(all.high)},${y(all)}L${x(all.rate)},${y(all) + 8}Z`).attr('fill', C.s2)

  const columns = [['group', -12, 'Events'], ['rate', f.w + (wide ? 50 : 46), 'Won'], ...(wide ? [['range', f.w + 112, '95% range'], ['count', f.w + 166, 'Matches']] : [])]
  const cell = { group: (d) => d.group, rate: (d) => fmt.pct(d.rate), range: (d) => `${Math.round(d.low * 100)} to ${Math.round(d.high * 100)}`, count: (d) => fmt.int(d.matches) }
  for (const [key, at, title] of columns) {
    f.g.append('text').attr('class', 'soft').attr('x', at).attr('y', -10).attr('text-anchor', 'end').text(title)
    f.g.append('g').selectAll('text').data(rows).join('text').attr('class', (d) => (key === 'rate' || d === all ? 'strong' : key === 'group' ? '' : 'soft'))
      .attr('x', at).attr('y', (d) => y(d) + 4).attr('text-anchor', 'end').text(cell[key])
  }
  const hit = f.g.append('g').selectAll('rect').data(rows).join('rect').attr('x', 0).attr('y', (d) => y(d) - line / 2).attr('width', f.w).attr('height', line)
    .attr('fill', 'transparent')
  tip(hit, (d) => ({ title: d.group, rows: [['Auto leader won', `${fmt.int(d.wins)} of ${fmt.int(d.matches)}`], ['Share', fmt.pct1(d.rate)], ['95% range', `${fmt.pct1(d.low)} to ${fmt.pct1(d.high)}`]] }))
}

export function takeaway(rows) {
  const all = rows.at(-1), groups = rows.slice(0, -1), same = groups.filter((d) => d.low <= all.rate && d.high >= all.rate).length, below = groups.filter((d) => d.high < all.rate), above = groups.filter((d) => d.low > all.rate)
  const list = (part) => new Intl.ListFormat('en').format(part.map((d) => d.group.replace('District', 'district').replace('Regionals', 'regionals').replace('FIRST', 'the FIRST')))
  const lower = below.length ? `It is clearly lower for ${list(below)}, where a comeback is more common` : 'No group is clearly below that'
  const end = above.length ? `${lower}, and a little higher for ${list(above)}.` : `${lower}.`
  return `The leader after auto wins ${fmt.pct(all.rate)} of matches. For ${same} of ${groups.length} groups the 95% range includes that value. ${end}`
}
