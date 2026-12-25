import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2020-24',
  title: 'Did teams get better at their second event?',
  question: 'How did a team’s rating move during its first event, and how during its second?',
  form: 'Small-multiple slopes',
  family: 'time',
  data: ['epa_history.csv', 'teams.csv'],
  scope: 'Season 2020, teams from three district events that played a second event before the season stopped',
  shape: '[{ team, name, start, between, end, shown }] one row per team, highest final rating first',
  read: 'Every panel is one team and all panels use the same scale. The three dots are its EPA (the points a team is expected to add per match) before its first event, between the two events, and after the second. Green lines go up, orange lines go down, and the number in the corner is the change over both events. The first rating of a year comes from last season, so a drop at the first event is common. When scores grow during a season, ratings rise for most teams.',
  adapt: 'Works for any team with two or more events. SHOW sets the number of panels.',
}

const SHOW = 8

export function prepare({ epa_history, teams }) {
  const arrived = new Map(teams.map((t) => [`${t.team} ${t.event}`, t]))
  const rows = [...groupBy(epa_history, 'team')].flatMap(([team, g]) => {
    const first = arrived.get(`${team} ${g[0].event}`), last = g.at(-1)
    return last.event !== g[0].event ? [{ team, name: first.name, start: first.epa_start, between: g.findLast((r) => r.event === g[0].event).epa, end: last.epa }] : []
  })
  return sortBy(rows, 'end', 'desc').map((d, i) => ({ ...d, shown: i < SHOW, team: i < SHOW ? d.team : 'Another team', name: i < SHOW ? d.name : null }))
}

export function draw(el, rows) {
  const shown = rows.filter((d) => d.shown), columns = (el.clientWidth || 720) < 560 ? 2 : 4, lines = Math.ceil(shown.length / columns)
  const f = frame(el, { height: lines * 178 + 6, margin: { top: 0, left: 2, right: 2, bottom: 6 } })
  const gap = 18, w = (f.w - gap * (columns - 1)) / columns, x = d3.scalePoint([0, 1, 2], [20, w - 20])
  const y = d3.scaleLinear([0, d3.max(shown, (d) => Math.max(d.start, d.between, d.end))], [140, 56]), color = (a, b) => (b >= a ? C.s1 : C.s2)

  legend(f, [{ label: 'rating went up', color: C.s1, shape: 'line' }, { label: 'rating went down', color: C.s2, shape: 'line' }])
  const cell = f.g.append('g').selectAll('g').data(shown).join('g').attr('transform', (d, i) => `translate(${(i % columns) * (w + gap)},${Math.floor(i / columns) * 178})`)
  cell.append('rect').attr('width', w).attr('height', 164).attr('rx', 4).attr('fill', C.faint)
  cell.append('text').attr('class', 'strong').attr('x', 10).attr('y', 19).style('font-size', '13px').text((d) => d.team)
  cell.append('text').attr('class', 'soft').attr('x', w - 10).attr('y', 19).attr('text-anchor', 'end').text((d) => fmt.signed(d.end - d.start))
  cell.each(function (d) {
    const g = d3.select(this), v = [d.start, d.between, d.end]
    g.selectAll('line').data([0, 1]).join('line').attr('x1', (i) => x(i)).attr('x2', (i) => x(i + 1)).attr('y1', (i) => y(v[i])).attr('y2', (i) => y(v[i + 1]))
      .attr('stroke', (i) => color(v[i], v[i + 1])).attr('stroke-width', 2.5)
    g.selectAll('circle').data(v).join('circle').attr('cx', (n, i) => x(i)).attr('cy', y).attr('r', 4.5).attr('fill', C.ink2).attr('stroke', C.faint).attr('stroke-width', 1.5)
    // a number sits above its dot, or below it when the line passes above
    g.selectAll('text.n').data(v).join('text').attr('class', 'n').attr('x', (n, i) => x(i))
      .attr('y', (n, i) => y(n) + (i === 1 && v[1] < (v[0] + v[2]) / 2 ? 18 : -9)).attr('text-anchor', 'middle').text(fmt.int)
    g.selectAll('text.t').data(['before', 'between', 'after']).join('text').attr('class', 't soft').attr('x', (t, i) => x(i)).attr('y', 159)
      .attr('text-anchor', 'middle').style('font-size', '10px').text((t) => t)
  })
  tip(cell, (d) => ({
    title: `${d.team} ${d.name}`,
    rows: [['Before the first event', fmt.one(d.start)], ['Between the events', fmt.one(d.between)], ['After the second event', fmt.one(d.end)]],
  }))
}

export function takeaway(rows) {
  const up1 = rows.filter((d) => d.between > d.start).length, up2 = rows.filter((d) => d.end > d.between).length
  const best = d3.greatest(rows.filter((d) => d.shown), (d) => d.end - d.between)
  return `${up2 === rows.length ? `All ${up2}` : `${up2} of ${rows.length}`} teams that played twice went up at their second event, but only ${up1} of them had gone up at ` +
    `their first. ${best.team} gained the most the second time: ${fmt.signed(best.end - best.between)} points per match.`
}
