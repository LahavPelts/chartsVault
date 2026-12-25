import { d3, frame, labelPoints, tip, C, fmt } from '../../../lib/vault.js'
import { countBy, top } from '../../../lib/data.js'
import { land } from '../../../vendor/land.js'

export const meta = {
  id: '2026-33',
  title: 'Where in North America are the teams?',
  question: 'Which states and provinces had the most teams in 2026?',
  form: 'Spike map',
  family: 'field',
  data: 'season_teams.csv',
  scope: 'All of 2026, every team from the USA, Canada and Mexico that played an official match',
  shape: '[{ place, name, teams, share, world }] one row per state or province, most teams first; world is the number of teams on Earth',
  read: 'One spike per US state and Canadian province, standing near its middle, and one for all of Mexico. Twice as high means twice as many teams. Spikes are thin, so that small neighbours in the north-east can stand side by side. Alaska and Hawaii are moved next to the coast, in the small boxes.',
  adapt: 'Any number per place works: teams, wins, average rating. For another part of the world, change PLACES and the corners in VIEW.',
}

const VIEW = [[-128, 50], [-64, 47], [-81, 24], [-117, 19]], LABELS = 6   // corners of the map as [longitude, latitude]; how many places to name
const PLACES = {   // code: [name, longitude, latitude] of a point near the middle
  AL: ['Alabama', -86.8, 32.8], AR: ['Arkansas', -92.4, 34.8], AZ: ['Arizona', -111.7, 34.3], CA: ['California', -119.5, 37.2], CO: ['Colorado', -105.5, 39], CT: ['Connecticut', -72.7, 41.6], DC: ['Washington DC', -77, 38.9],
  DE: ['Delaware', -75.5, 39], FL: ['Florida', -81.7, 28.5], GA: ['Georgia', -83.4, 32.7], IA: ['Iowa', -93.5, 42], ID: ['Idaho', -114.5, 44], IL: ['Illinois', -89.2, 40], IN: ['Indiana', -86.2, 39.9], KS: ['Kansas', -98.4, 38.5],
  KY: ['Kentucky', -85.3, 37.5], LA: ['Louisiana', -92, 31], MA: ['Massachusetts', -71.8, 42.3], MD: ['Maryland', -76.8, 39.2], ME: ['Maine', -69.2, 45.3], MI: ['Michigan', -84.7, 43.5], MN: ['Minnesota', -94.3, 46.3], MO: ['Missouri', -92.5, 38.4],
  MS: ['Mississippi', -89.7, 32.7], MT: ['Montana', -109.6, 47], NC: ['North Carolina', -79.4, 35.5], ND: ['North Dakota', -100.5, 47.4], NE: ['Nebraska', -99.8, 41.5], NH: ['New Hampshire', -71.6, 43.7], NJ: ['New Jersey', -74.5, 40.2],
  NM: ['New Mexico', -106.1, 34.4], NV: ['Nevada', -116.7, 39.3], NY: ['New York', -75.5, 42.9], OH: ['Ohio', -82.8, 40.3], OK: ['Oklahoma', -97.5, 35.6], OR: ['Oregon', -120.6, 43.9], PA: ['Pennsylvania', -77.8, 40.9], RI: ['Rhode Island', -71.5, 41.6],
  SC: ['South Carolina', -80.9, 33.9], SD: ['South Dakota', -100.2, 44.4], TN: ['Tennessee', -86.4, 35.8], TX: ['Texas', -99.3, 31.4], UT: ['Utah', -111.7, 39.3], VA: ['Virginia', -78.7, 37.5], VT: ['Vermont', -72.7, 44.1], WA: ['Washington', -120.4, 47.4],
  WI: ['Wisconsin', -89.9, 44.6], WV: ['West Virginia', -80.6, 38.6], WY: ['Wyoming', -107.5, 43], AK: ['Alaska', -122, 31.6], HI: ['Hawaii', -120.6, 27.2],
  ON: ['Ontario', -81.5, 46.5], QC: ['Quebec', -72.5, 47.5], BC: ['British Columbia', -122.5, 50.5], AB: ['Alberta', -114, 51.5], MB: ['Manitoba', -98, 50.5], MX: ['Mexico', -102.5, 23.5],
}
const MOVED = ['AK', 'HI']

export function prepare({ season_teams }) {
  const here = season_teams.filter((t) => ['USA', 'Canada', 'Mexico'].includes(t.country)), counts = countBy(here, (t) => (t.country === 'Mexico' ? 'MX' : t.state))
  const rows = Object.entries(counts).filter(([place]) => PLACES[place]).map(([place, teams]) => ({ place, name: PLACES[place][0], teams, share: teams / season_teams.length, world: season_teams.length }))
  return top(rows, rows.length, 'teams')
}

export function draw(el, rows) {
  const W = el.clientWidth || 720, small = W < 520, tall = W * 0.22, half = small ? 3.5 : 6.5
  const f = frame(el, { height: Math.round(W * 0.62) + 40, margin: { top: 40, right: 4, bottom: 4, left: 4 } })
  const projection = d3.geoConicEqualArea().parallels([29.5, 45.5]).rotate([96, 0]).fitSize([f.w, f.h], { type: 'MultiPoint', coordinates: VIEW }).clipExtent([[0, -40], [f.w, f.h]])
  const y = d3.scaleLinear([0, rows[0].teams], [0, tall])
  const spikes = rows.map((d) => { const [px, py] = projection(PLACES[d.place].slice(1)); return { ...d, x: px, y: py, tip: py - Math.max(2, y(d.teams)) } })

  f.g.append('path').attr('d', d3.geoPath(projection)(land)).attr('fill', C.faint).attr('stroke', C.axis).attr('stroke-width', 0.8)
  const box = f.g.append('g').selectAll('g').data(spikes.filter((d) => MOVED.includes(d.place))).join('g').attr('transform', (d) => `translate(${d.x},${d.y})`), size = small ? 17 : 27
  box.append('rect').attr('x', -size).attr('y', -size).attr('width', 2 * size).attr('height', size + 5).attr('rx', 3).attr('fill', C.faint).attr('stroke', C.axis)
  box.append('text').attr('class', 'soft').attr('y', 18).attr('text-anchor', 'middle').style('font-size', small ? '10px' : null).text((d) => (small ? d.place : d.name))

  const marks = f.g.append('g').selectAll('path').data(d3.sort(spikes, (d) => d.y)).join('path').attr('d', (d) => `M${d.x - half},${d.y}L${d.x},${d.tip}L${d.x + half},${d.y}Z`)
    .attr('fill', C.s1).attr('fill-opacity', 0.55).attr('stroke', C.s1).attr('stroke-width', 1.3).attr('stroke-linejoin', 'round')
  const body = spikes.flatMap((d) => d3.range(0, 1.01, 0.2).map((t) => ({ x: d.x, tip: d.tip + t * (d.y - d.tip) })))   // names should not cover spikes
  labelPoints(f, spikes.slice(0, small ? 4 : LABELS), { x: (d) => d.x, y: (d) => d.tip, r: 2, size: small ? 11 : 12, avoid: body, text: (d) => `${small ? d.place : d.name} ${d.teams}`, cls: 'strong' })
  tip(marks, (d) => ({ title: d.name, rows: [['Teams', fmt.int(d.teams)], ['Share of the world', fmt.pct1(d.share)]] }))
}

export function takeaway(rows) {
  const [first, second, third] = rows, { world } = first, n = rows.findIndex((d, i) => d3.sum(rows.slice(0, i + 1), (r) => r.teams) >= world / 3) + 1
  return `${first.name} has ${first.teams} teams, ${first.teams > second.teams + third.teams ? 'more than' : 'against'} ${second.name} (${second.teams}) and ${third.name} (${third.teams})${first.teams > second.teams + third.teams ? ' together' : ''}. Just ${n} places are home to a third of the ${fmt.int(world)} teams in the world.`
}
