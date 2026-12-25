import { d3, frame, legend, roomFor, textWidth, bar, tip, inkOn, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2025-28',
  title: 'Where do FRC teams come from?',
  question: 'Which states and countries have the most teams, and how much do all the small ones add up to?',
  form: 'Packed bars',
  family: 'composition',
  data: 'season_teams.csv',
  scope: 'All 3,688 teams with a known home that played in 2025',
  shape: '[{ place, code, kind, teams }] one row per state, province or country, biggest first',
  read: 'The coloured bars show the 12 biggest places, all starting from zero. The grey bars are every other place, packed behind them in the same rows, so nothing is hidden. Compare the colours by length and the grey by area. The USA is split by state and Canada by province, other countries are whole. Short codes are states, provinces or countries.',
  adapt: 'Good for any list with a few big and many small items: points by robot, spare parts, sponsors. Set FOCUS to the number of named bars.',
}

const FOCUS = 12
const KINDS = { state: 'US state', other: 'Canadian province or other country' }
const NAMES = {
  MI: 'Michigan', CA: 'California', MN: 'Minnesota', TX: 'Texas', NY: 'New York', ON: 'Ontario', NJ: 'New Jersey', WA: 'Washington',
  NC: 'North Carolina', FL: 'Florida', GA: 'Georgia', IN: 'Indiana', PA: 'Pennsylvania', MA: 'Massachusetts', QC: 'Québec',
}
const SHORT = { Australia: 'AUS', 'Chinese Taipei': 'Taipei' }   // for names too long for their grey bar
const SPLIT = ['USA', 'Canada']   // countries shown by state or province

export function prepare({ season_teams }) {
  const known = season_teams.filter((t) => t.country && (!SPLIT.includes(t.country) || t.state))
  return d3.rollups(known, (g) => ({
    code: SPLIT.includes(g[0].country) ? g[0].state : g[0].country, kind: g[0].country === 'USA' ? 'state' : 'other', teams: g.length,
  }), (t) => (SPLIT.includes(t.country) ? `${t.state}, ${t.country}` : t.country))
    .map(([key, d]) => ({ place: NAMES[d.code] ?? key, ...d })).sort((a, b) => b.teams - a.teams || d3.ascending(a.place, b.place))
}

export function draw(el, rows) {
  const focus = rows.slice(0, FOCUS), rest = rows.slice(FOCUS), color = { state: C.s1, other: C.s2 }
  const f = frame(el, { height: 30 + FOCUS * 32, margin: { top: 4, left: roomFor(focus.map((d) => d.place)), right: 8, bottom: 26 } })
  // packing: the next biggest place always goes to the row that is shortest so far
  const ends = focus.map((d) => d.teams), packed = rest.map((d) => { const row = d3.minIndex(ends), from = ends[row]; ends[row] += d.teams; return { ...d, row, from } })
  const x = d3.scaleLinear([0, d3.max(ends)], [0, f.w]), y = d3.scaleBand(d3.range(FOCUS), [0, f.h]).padding(0.16), h = y.bandwidth()

  legend(f, [...Object.keys(KINDS).map((k) => ({ label: KINDS[k], color: color[k] })), { label: `${rest.length} smaller places`, color: C.muted }])
  f.g.append('line').attr('y2', f.h).attr('stroke', C.axis)
  f.g.append('g').selectAll('text').data(focus).join('text').attr('x', -8).attr('y', (d, i) => y(i) + h / 2 + 4).attr('text-anchor', 'end').text((d) => d.place)
  const small = f.g.append('g').selectAll('rect').data(packed).join('rect').attr('x', (d) => x(d.from) + 2).attr('y', (d) => y(d.row) + 2)
    .attr('width', (d) => Math.max(0.8, x(d.teams) - (x(d.teams) > 5 ? 2 : 1))).attr('height', h - 4).attr('fill', C.muted)
  const big = f.g.append('g').selectAll('path').data(focus).join('path').attr('d', (d, i) => bar(0, y(i), x(d.teams), h, 'right')).attr('fill', (d) => color[d.kind])
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(focus).join('text').attr('class', 'strong').attr('x', (d) => x(d.teams) - 6)
    .attr('y', (d, i) => y(i) + h / 2 + 4).attr('text-anchor', 'end').style('fill', (d) => inkOn(color[d.kind])).text((d) => d.teams)
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(packed.filter((d) => x(d.teams) > textWidth(SHORT[d.code] ?? d.code) + 8)).join('text')
    .attr('x', (d) => x(d.from + d.teams / 2) + 1).attr('y', (d) => y(d.row) + h / 2 + 4).attr('text-anchor', 'middle').text((d) => SHORT[d.code] ?? d.code)
  // the space beside the packed rows says what all the grey adds up to
  const total = d3.sum(rest, (d) => d.teams), side = d3.max(ends.slice(1))
  if (f.w - x(side) > 200) {
    const note = f.g.append('text').attr('x', x(side) + 28).attr('y', y(5))
    note.append('tspan').attr('class', 'strong').style('font-size', '20px').style('font-weight', 650).text(`${fmt.int(total)} teams`)
    note.append('tspan').attr('class', 'soft').attr('x', x(side) + 28).attr('dy', 18).text(`in the ${rest.length} smaller places together`)
  }
  const all = d3.sum(rows, (d) => d.teams), content = (d) => ({ title: d.place, rows: [['Teams', fmt.int(d.teams)], ['Share of FRC', fmt.pct1(d.teams / all)]] })
  tip(big, content)
  tip(small, content)
  f.g.append('text').attr('class', 'axis-label').attr('x', f.w).attr('y', f.h + 18).attr('text-anchor', 'end').text('Bar length = number of teams')
}

export function takeaway(rows) {
  const all = d3.sum(rows, (d) => d.teams), focus = rows.slice(0, FOCUS), rest = rows.slice(FOCUS), [first, second] = rows
  return `${first.place} has ${first.teams} teams, ${fmt.pct(first.teams / all)} of FRC and ${fmt.one(first.teams / second.teams)} times as many as ${second.place}. The ${FOCUS} biggest places hold ${fmt.pct(d3.sum(focus, (d) => d.teams) / all)} of all teams, and the other ${rest.length} share the rest.`
}
