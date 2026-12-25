import { d3, frame, bar, tip, C, fmt } from '../../../lib/vault.js'
import { median, quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2025-09',
  title: 'Are the best teams older?',
  question: 'Is the age of a team different in the strongest quarter than in the rest of FRC?',
  form: 'Population pyramid',
  family: 'distribution',
  data: 'season_teams.csv',
  scope: 'All of 2025, every team in the world with a known first year',
  shape: '[{ from, to, best, others, bestCount, othersCount, bestAge, othersAge }] one row per age group, youngest first',
  read: 'Age is the number of years since a team’s first season; 0 is a rookie. Left are the strongest quarter of all teams by EPA, the points a robot adds in one match. Right are all other teams. Each side adds up to 100%, so you can compare the shapes. The dashed lines are the median ages: half of the teams on that side are younger. Older teams may be better because of experience, or because weak teams stopped early.',
  adapt: 'Works for any two groups and one number cut into equal steps. Change SEASON, STEP and the rule for the best quarter.',
}

const SEASON = 2025
const STEP = 3   // years in one bar
const BEST = 0.75   // the best quarter starts here

export function prepare({ season_teams }) {
  const teams = season_teams.filter((t) => t.rookie_year !== null && t.epa !== null).map((t) => ({ age: SEASON - t.rookie_year, epa: t.epa }))
  const line = quantile(teams.map((t) => t.epa), BEST), best = teams.filter((t) => t.epa >= line), others = teams.filter((t) => t.epa < line)
  const count = (group, from) => group.filter((t) => t.age >= from && t.age < from + STEP).length
  return d3.range(0, d3.max(teams, (t) => t.age) + 1, STEP).map((from) => ({
    from, to: from + STEP - 1, best: count(best, from) / best.length, others: count(others, from) / others.length,
    bestCount: count(best, from), othersCount: count(others, from), bestAge: median(best.map((t) => t.age)), othersAge: median(others.map((t) => t.age)),
  }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 30, left: 14, right: 14 } }), gutter = 56, side = (f.w - gutter) / 2
  const x = d3.scaleLinear([0, d3.max(rows, (d) => Math.max(d.best, d.others))], [0, side]).nice()
  const y = d3.scaleBand(rows.map((d) => d.from), [f.h, 0]).padding(0.16), age = d3.scaleLinear([0, rows.length * STEP], [f.h, 0])
  const sides = [
    { key: 'best', count: 'bestCount', title: 'Strongest quarter', color: C.s1, middle: rows[0].bestAge, at: (v) => side - x(v), end: 'left' },
    { key: 'others', count: 'othersCount', title: 'All other teams', color: C.s2, middle: rows[0].othersAge, at: (v) => side + gutter + x(v), end: 'right' },
  ]
  const ticks = x.ticks(f.w > 500 ? 4 : 2)
  for (const s of sides) {
    const g = f.g.append('g'), zero = s.at(0), out = s.at(x.domain()[1])
    g.append('g').selectAll('line').data(ticks).join('line').attr('x1', s.at).attr('x2', s.at).attr('y2', f.h).attr('stroke', (t) => (t ? C.grid : C.axis))
    g.append('g').selectAll('text').data(ticks).join('text').attr('class', 'soft').attr('x', s.at).attr('y', f.h + 18).attr('text-anchor', 'middle').text(fmt.pct)
    const label = g.append('g').attr('transform', `translate(${(zero + out) / 2},-14)`)
    label.append('text').attr('class', 'strong').attr('text-anchor', 'middle').style('font-size', '12px').text(s.title)
    const marks = g.append('g').selectAll('path').data(rows.filter((d) => d[s.count])).join('path')
      .attr('d', (d) => bar(Math.min(zero, s.at(d[s.key])), y(d.from), x(d[s.key]), y.bandwidth(), s.end)).attr('fill', s.color)
    tip(marks, (d) => ({ title: `${d.from} to ${d.to} years old`, rows: [[s.title, fmt.pct1(d[s.key]), s.color], ['Teams', fmt.int(d[s.count])]] }))
    const middle = age(s.middle + 0.5)   // a team of 14 fills the year from 14 to 15
    g.append('line').attr('class', 'ref').attr('x1', zero).attr('x2', out).attr('y1', middle).attr('y2', middle)
    g.append('text').attr('class', 'halo').attr('x', out).attr('y', middle - 5).attr('text-anchor', s.end === 'left' ? 'start' : 'end').text(`median ${s.middle}${f.w > 400 ? ' years' : ''}`)
  }
  f.g.append('g').attr('text-anchor', 'middle').selectAll('text').data(rows).join('text').attr('x', side + gutter / 2)
    .attr('y', (d) => y(d.from) + y.bandwidth() / 2 + 4).text((d) => `${d.from}–${d.to}`)
  f.g.append('text').attr('class', 'soft').attr('x', side + gutter / 2).attr('y', -14).attr('text-anchor', 'middle').text('Age')
  f.g.append('text').attr('class', 'soft').attr('x', f.w).attr('y', f.h + 35).attr('text-anchor', 'end').text('Share of the teams on each side')
}

export function takeaway(rows) {
  const { bestAge, othersAge } = rows[0], young = rows[0]
  return `The middle team of the strongest quarter is ${bestAge} years old, against ${othersAge} for everyone else. Teams in their first ${STEP} seasons are ${fmt.pct(young.others)} of the others but only ${fmt.pct(young.best)} of the best. Still, ${young.bestCount} of these young teams made it.`
}
