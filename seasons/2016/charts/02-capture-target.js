import { d3, frame, xAxis, yAxis, refLine, legend, bar, tip, C, fmt, cased } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2016-02',
  title: 'Which alliances score enough boulders to capture?',
  question: 'Does each playoff alliance score the 10 boulders that a tower capture needs?',
  form: 'Columns against a target line',
  family: 'comparison',
  data: ['matches.csv', 'teams.csv'],
  scope: 'Hopper and Newton division playoffs 2016, all 16 alliances',
  shape: '[{ division, alliance, value, matches, captures, finalWins }] one row per alliance',
  read: 'Each column is one playoff alliance and its average boulders per match, from official results. A capture is worth 25 points and needs 10 boulders in the tower, plus all three robots at the tower when the match ends. Alliance 1 chose first after qualification. Columns that reach the dashed line have colour. Alliances that lost early played only two matches, so their averages are less sure.',
  adapt: 'Set TARGET to any goal your alliance must reach: a bonus limit, a cycle count, a score to beat.',
}

const DIVISIONS = { '2016hop': 'Hopper', '2016new': 'Newton' }
const TARGET = 10   // tower strength at the Championship; it was 8 at earlier events

export function prepare({ matches, teams }) {
  const allianceOf = new Map(teams.filter((t) => t.alliance).map((t) => [t.event + t.team, t.alliance]))
  const played = matches.filter((m) => DIVISIONS[m.event] && m.level !== 'qm' && m.boulders !== null)
    .map((m) => ({ ...m, number: allianceOf.get(m.event + m.team1) ?? allianceOf.get(m.event + m.team2) }))
  const rows = [...groupBy(played, (m) => `${m.event} ${m.number}`).values()].map((g) => ({
    division: DIVISIONS[g[0].event], alliance: g[0].number, value: mean(g.map((m) => m.boulders)), matches: g.length,
    captures: g.filter((m) => m.rp2 === 1).length, finalWins: g.filter((m) => m.level === 'f' && m.result === 'W').length,
  }))
  return sortBy(rows, (d) => d.division + d.alliance)
}

const winner = (rows, division) => d3.greatest(rows.filter((d) => d.division === division), (d) => d.finalWins)

export function draw(el, rows) {
  const divisions = groupBy(rows, 'division'), wide = el.clientWidth > 500, gap = 26, row = 330   // side by side, or one above the other on a phone
  const f = frame(el, { height: wide ? row + 50 : divisions.size * row, margin: { top: 24, left: 34, right: 6, bottom: 50 } })
  const w = wide ? (f.w - gap * (divisions.size - 1)) / divisions.size : f.w, h = wide ? f.h : row - 74, reach = (d) => d.value >= TARGET
  const x = d3.scaleBand([...new Set(rows.map((d) => d.alliance))].sort(d3.ascending), [0, w]).padding(0.34)
  const y = d3.scaleLinear([0, d3.max(rows, (d) => d.value)], [h, 0]).nice()

  legend(f, [{ label: `${TARGET} or more`, color: C.s1 }, { label: `fewer than ${TARGET}`, color: C.muted },
    { label: 'boulders needed for a capture', color: C.ink, shape: 'dash' }])
  yAxis({ ...f, h }, y, { label: 'Boulders per match' })
  ;[...divisions].forEach(([name, group], i) => {
    const g = f.g.append('g').attr('transform', wide ? `translate(${i * (w + gap)},0)` : `translate(0,${i * row})`), p = { ...f, g, w, h }
    if (!wide && i) yAxis(p, y)
    xAxis(p, x)
    const marks = g.append('g').selectAll('path').data(group).join('path')
      .attr('d', (d) => bar(x(d.alliance), y(d.value), x.bandwidth(), h - y(d.value), 'up')).attr('fill', (d) => (reach(d) ? C.s1 : C.muted))
    cased(refLine(p, { y: TARGET, scale: y }).select('line').style('stroke', C.ink))
    // short columns carry their number inside, clear of the target line
    g.append('g').selectAll('text').data(group).join('text').attr('text-anchor', 'middle').attr('class', (d) => (reach(d) ? 'strong halo' : null))
      .attr('x', (d) => x(d.alliance) + x.bandwidth() / 2).attr('y', (d) => y(d.value) + (reach(d) ? -6 : 14)).text((d) => fmt.one(d.value))
    g.append('text').attr('class', 'strong').attr('x', w / 2).attr('y', h + 42).attr('text-anchor', 'middle').text(`${name} division, won by alliance ${winner(rows, name).alliance}`)
    tip(marks, (d) => ({ title: `${d.division}, alliance ${d.alliance}`, rows: [['Boulders per match', fmt.one(d.value)], ['Captures', `${d.captures} of ${d.matches} matches`]] }))
  })
}

export function takeaway(rows) {
  const enough = rows.filter((d) => d.value >= TARGET), champions = [...new Set(rows.map((d) => d.division))].map((name) => winner(rows, name))
  const names = champions.map((d) => `alliance ${d.alliance} in ${d.division} (${fmt.one(d.value)})`).join(' and ')
  return `${enough.length} of ${rows.length} alliances average ${TARGET} boulders or more. The division winners were ${names}: you need to pass the line, but the tallest column does not always win.`
}
