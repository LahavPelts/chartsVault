import { d3, frame, xAxis, bar, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { correlation, mean } from '../../../lib/stats.js'

export const meta = {
  id: '2020-18',
  title: 'Which part of the score goes with winning?',
  question: 'When an alliance is better in one part of the match, how closely does the final margin follow?',
  form: 'Correlation bars',
  family: 'relationship',
  data: 'matches.csv',
  scope: 'Northern Connecticut and two Israeli district events 2020, all 240 matches, official scores',
  shape: '[{ part, r, gap, wins, decided }] one row per scoring part, strongest link first',
  read: 'For every match we take the lead in one part (red minus blue) and compare it with the final winning margin. The bar is their correlation: 0 means no link, 1 means they always move together. A part that differs a lot from match to match has more weight than one where both sides score the same. On the right: how often the alliance with more points in that part won, without matches where the part was equal.',
  adapt: 'List next season’s scoring parts in PARTS as [name, points of an alliance row].',
}

const PARTS = {
  'Endgame': (m) => m.endgame,
  'Power cells in teleop': (m) => m.teleop - m.control_panel_points,
  'Power cells in auto': (m) => m.auto - m.auto_init_line_points,
  'Leaving the line in auto': (m) => m.auto_init_line_points,
  'Points from the other side’s fouls': (m) => m.foul,
  'Control panel': (m) => m.control_panel_points,
}

export function prepare({ matches }) {
  const pairs = [...groupBy(matches, (m) => `${m.event} ${m.match}`).values()].filter((g) => g.length === 2).map((g) => sortBy(g, 'alliance'))
  const margin = pairs.map(([a, b]) => a.score - b.score)
  const rows = Object.entries(PARTS).map(([part, points]) => {
    const lead = pairs.map(([a, b]) => points(a) - points(b))
    const decided = lead.map((v, i) => [v, margin[i]]).filter(([v, m]) => v && m)
    return { part, r: correlation(lead, margin), gap: mean(lead.map(Math.abs)), wins: decided.filter(([v, m]) => v * m > 0).length, decided: decided.length }
  })
  return sortBy(rows, 'r', 'desc')
}

export function draw(el, rows) {
  const f = frame(el, { height: 28 + rows.length * 48 + 42, margin: { top: 22, left: 4, right: 40 } })
  const x = d3.scaleLinear([Math.min(0, d3.min(rows, (d) => d.r)), 1], [0, f.w]), step = f.h / rows.length
  const y = (d) => rows.indexOf(d) * step + 20

  xAxis(f, x, { label: 'Correlation with the final margin', grid: true, values: [0, 0.25, 0.5, 0.75, 1], format: d3.format('.2~f') })
  f.g.append('text').attr('class', 'soft').attr('y', -9).text('no link')
  f.g.append('text').attr('class', 'soft').attr('x', f.w).attr('y', -9).attr('text-anchor', 'end').text('always together')
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'halo').attr('x', x(0) + 1).attr('y', (d) => y(d) - 5).style('font-size', '12px').text((d) => d.part)
  const marks = f.g.append('g').selectAll('path').data(rows).join('path')
    .attr('d', (d) => bar(x(Math.min(0, d.r)), y(d), Math.abs(x(d.r) - x(0)), 18, d.r < 0 ? 'left' : 'right')).attr('fill', (d) => (d === rows[0] ? C.s1 : C.muted))
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong halo').attr('x', (d) => x(Math.max(0, d.r)) + 6).attr('y', (d) => y(d) + 13)
    .style('font-size', '12px').text((d) => fmt.two(d.r))
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'soft halo').attr('x', f.w).attr('y', (d) => y(d) - 5).attr('text-anchor', 'end')
    .text((d) => `better side won ${d.wins} of ${d.decided}`)
  tip(marks, (d) => ({
    title: d.part,
    rows: [['Correlation', fmt.two(d.r)], ['Average gap between alliances', `${fmt.one(d.gap)} points`], ['Better side won', `${d.wins} of ${d.decided} matches`]],
  }))
}

export function takeaway(rows) {
  const [first, second] = rows
  return `${first.part} has the strongest link with winning (${fmt.two(first.r)}), ahead of ${second.part.toLowerCase()} (${fmt.two(second.r)}). The alliance with more ` +
    `points there won ${first.wins} of ${first.decided} matches, and the two sides were ${fmt.int(first.gap)} points apart in that part on average.`
}
