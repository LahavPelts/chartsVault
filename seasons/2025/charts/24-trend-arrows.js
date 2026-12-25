import { d3, panel, textWidth, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { mean, linearFit, sd, tValue } from '../../../lib/stats.js'

export const meta = {
  id: '2025-24',
  title: 'Who is getting better right now?',
  question: 'Which robots finish the event stronger than their average says?',
  form: 'Trend arrow table',
  family: 'time',
  data: ['scouting_195.csv', 'teams.csv'],
  scope: 'Hartford event 2025, qualification matches, the 12 best of the improving and steady robots',
  shape: '[{ team, name, average, last, slope, clear, points: [..] }] one row per robot, best last three matches first',
  read: 'The arrow turns with the trend: straight up is a fast climb, flat is steady. It uses every match, not only the last three. A coloured arrow is a clear trend. A grey one can still be luck, because twelve matches are few. Points are auto and teleop as counted by scouts, without the climb. Robots with a falling trend are left out.',
  adapt: 'Any number per match works. STEEP is the gain per match that turns the arrow straight up.',
}

const EVENT = '2025cthar', SHOW = 12, LAST = 3
const STEEP = 4         // points gained per match for an arrow straight up
const FALLING = -0.5    // robots below this trend are not listed

export function prepare({ scouting_195, teams }) {
  const names = new Map(teams.filter((t) => t.event === EVENT).map((t) => [t.team, t.name]))
  const seen = sortBy(scouting_195.filter((r) => r.tele_coral !== null && !r.no_show), 'match_number')
  const robots = [...groupBy(seen, 'team')].map(([team, g]) => {
    const points = g.map((r) => r.scouted_auto_points + r.scouted_tele_points), at = points.map((_, i) => i + 1), fit = linearFit(at, points)
    const doubt = tValue(points.length - 2) * fit.se / (sd(at) * Math.sqrt(points.length - 1))   // 95% range of the slope
    return { team, name: names.get(team), average: mean(points), last: mean(points.slice(-LAST)), slope: fit.slope, clear: fit.slope > doubt, points }
  })
  return d3.sort(robots.filter((d) => d.slope >= FALLING), (d) => -d.last).slice(0, SHOW)
}

export function draw(el, rows) {
  const root = panel(el), W = el.clientWidth || 720, narrow = W < 560, max = d3.max(rows, (d) => d3.max(d.points))
  const table = root.append('table'), left = narrow ? ['Robot'] : ['Robot', 'Team name']
  const head = [...left, narrow ? 'Average' : 'Average, all matches', `Last ${LAST}`, 'Trend', ...(narrow ? ['Per match'] : ['Points gained per match', 'Every match'])]
  table.append('thead').append('tr').selectAll('th').data(head).join('th').text(String)
    .style('text-align', (d) => (left.includes(d) ? 'left' : d === 'Trend' || d === 'Every match' ? 'center' : null)).style('line-height', '1.2')
  const tr = table.append('tbody').selectAll('tr').data(rows).join('tr')
  tr.append('td').style('font-weight', 650).text((d) => d.team)
  if (!narrow) tr.append('td').style('text-align', 'left').style('color', 'var(--ink-2)').style('overflow-wrap', 'anywhere')
    .text((d) => (textWidth(d.name, 12) > 150 ? d.name.slice(0, 21).trim() + '…' : d.name))
  tr.append('td').text((d) => fmt.one(d.average))
  tr.append('td').style('font-weight', 650).text((d) => fmt.one(d.last))

  const arrow = tr.append('td').style('text-align', 'center').style('padding', '3px 8px').append('svg').attr('width', 26).attr('height', 26)
    .attr('viewBox', '-13 -13 26 26').style('display', 'inline-block').style('vertical-align', 'middle')
  arrow.append('path').attr('d', 'M-10,-2H2V-7L11,0L2,7V2H-10Z').attr('transform', (d) => `rotate(${-90 * Math.max(-1, Math.min(1, d.slope / STEEP))})`)
    .attr('fill', (d) => (d.clear ? C.s1 : C.muted))
  tr.append('td').text((d) => fmt.signed(d.slope))
  if (!narrow) {
    const step = 9, bars = tr.append('td').style('padding', '3px 8px').style('text-align', 'center').append('svg').attr('viewBox', `0 0 ${12 * step} 26`).style('width', '100%').style('max-width', `${12 * step}px`)
      .style('display', 'inline-block').style('vertical-align', 'middle')
    bars.selectAll('rect').data((d) => d.points.map((v, i) => ({ v, late: i >= d.points.length - LAST }))).join('rect').attr('x', (d, i) => i * step)
      .attr('width', step - 2)
      .attr('y', (d) => 25 - 24 * d.v / max).attr('height', (d) => Math.max(1, 24 * d.v / max)).attr('fill', (d) => (d.late ? C.ink2 : C.muted))
  }
  tip(tr, (d) => ({ title: `${d.team} ${d.name}`, rows: [['Points in each match', d.points.join(', ')], ['Trend', d.clear ? 'clearly up' : 'may be luck']] }))
}

export function takeaway(rows) {
  const clear = rows.filter((d) => d.clear), up = d3.greatest(rows, (d) => d.slope), lead = rows[0]
  return `${lead.team} is the strongest right now with ${fmt.one(lead.last)} points in its last ${LAST} matches (average ${fmt.one(lead.average)}). ${up.team} climbs fastest: ${fmt.signed(up.slope)} points every match. ${clear.length} of these ${rows.length} trends ${clear.length === 1 ? 'is' : 'are'} too clear to be luck.`
}
