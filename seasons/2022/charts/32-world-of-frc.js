import { d3, frame, legend, labelPoints, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, top } from '../../../lib/data.js'
import { land } from '../../../vendor/land.js'

export const meta = {
  id: '2022-32',
  title: 'Where in the world are the teams?',
  question: 'How many teams from each country played in 2022?',
  form: 'World bubble map',
  family: 'field',
  data: 'season_teams.csv',
  scope: 'All of 2022, every team that played an official match',
  shape: '[{ country, teams, share }] one row per country, most teams first',
  read: 'One circle per country, placed near its middle. A circle with twice the area means twice as many teams. Countries with one to nine teams would be too small to see, so they all get the same small ring.',
  adapt: 'Any number per country works. When a new country joins, add its longitude and latitude to PLACES.',
}

const PLACES = {   // [longitude, latitude] of a point near the middle
  'USA': [-98, 39], 'Canada': [-106, 57], 'Türkiye': [35, 39], 'Mexico': [-101, 21], 'Israel': [35, 31], 'Chinese Taipei': [121, 24], 'Australia': [134, -25],
  'Brazil': [-52, -11], 'India': [79, 22], 'Dominican Republic': [-70.5, 19], 'Japan': [138, 36], 'United Kingdom': [-2, 53], 'Netherlands': [5.5, 52], 'Kazakhstan': [67, 48],
  'Singapore': [104, 1], 'France': [2.5, 46.5], 'Czech Republic': [15.5, 50], 'Switzerland': [8, 47], 'Colombia': [-73, 4], 'Libya': [17, 27], 'Poland': [19, 52], 'Indonesia': [113, -2],
}
const FEW = 10   // countries with fewer teams get a ring

export function prepare({ season_teams }) {
  const rows = [...groupBy(season_teams, 'country')].map(([country, g]) => ({ country, teams: g.length, share: g.length / season_teams.length }))
  return top(rows, rows.length, 'teams')
}

export function draw(el, rows) {
  const width = el.clientWidth || 720, small = width < 520
  const f = frame(el, { height: Math.round(width * 0.47) + 12, margin: { top: 6, bottom: 6, left: 2, right: 2 } })
  const world = { ...land, coordinates: land.coordinates.filter((p) => d3.max(p[0], (q) => q[1]) > -60) }   // without Antarctica
  const projection = d3.geoNaturalEarth1().fitSize([f.w, f.h], world), r = d3.scaleSqrt([0, rows[0].teams], [0, f.w * (small ? 0.062 : 0.054)]), ring = small ? 2 : 3.5
  const dots = rows.filter((d) => PLACES[d.country]).map((d) => { const [x, y] = projection(PLACES[d.country]); return { ...d, x, y, r: d.teams < FEW ? ring : r(d.teams) } })

  legend(f, [{ label: 'area = number of teams', color: C.s1, shape: 'dot' }, { label: `fewer than ${FEW} teams`, color: C.s1, shape: 'ring' }])
  f.g.append('path').attr('d', d3.geoPath(projection)(world)).attr('fill', C.faint).attr('stroke', C.axis).attr('stroke-width', 0.6)
  const marks = f.g.append('g').selectAll('circle').data(dots).join('circle').attr('cx', (d) => d.x).attr('cy', (d) => d.y).attr('r', (d) => d.r)
    .attr('fill', (d) => (d.teams < FEW ? C.surface : C.s1)).attr('stroke', (d) => (d.teams < FEW ? C.s1 : C.surface)).attr('stroke-width', (d) => (d.teams < FEW ? 1.8 : 1))
  tip(marks, (d) => ({ title: d.country, rows: [['Teams', fmt.int(d.teams)], ['Share of the world', fmt.pct1(d.share)]] }))

  const [first, ...rest] = dots
  const big = f.g.append('g').attr('transform', `translate(${first.x},${first.y})`).attr('text-anchor', 'middle').style('pointer-events', 'none')
  big.append('text').attr('class', 'strong').attr('y', small ? 4 : -1).style('font-size', small ? '10px' : '13px').style('fill', 'var(--on-light)').text(first.country)
  if (!small) big.append('text').attr('y', 14).style('font-size', '12px').style('fill', 'var(--on-light)').text(fmt.int(first.teams))
  labelPoints(f, rest.filter((d) => d.teams >= (small ? 50 : FEW)), { x: (d) => d.x, y: (d) => d.y, r: small ? 5 : 8, size: small ? 10 : 12, avoid: dots, text: (d) => `${d.country} ${d.teams}` })
}

export function takeaway(rows) {
  const [first, second, third] = rows, total = d3.sum(rows, (d) => d.teams), few = rows.filter((d) => d.teams < FEW)
  return `${fmt.pct(first.share)} of the ${fmt.int(total)} teams come from the ${first.country}. ${second.country} (${second.teams}) and ${third.country} (${third.teams}) follow. `
    + `${few.length} of the ${rows.length} countries have fewer than ${FEW} teams, ${d3.sum(few, (d) => d.teams)} together.`
}
