import { d3, frame, rampLegend, legend, seq, inkOn, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'

export const meta = {
  id: '2025-34',
  title: 'How big is FRC in every state?',
  question: 'Where are the teams of this season, and where is FRC still young?',
  form: 'Dorling cartogram',
  family: 'field',
  data: 'season_teams.csv',
  scope: 'All of 2025: teams of the United States, Canada, Mexico and the six largest other countries',
  shape: '[{ code, name, teams, young, x, y, r, far }] one row per state, province or country; x, y and r are places on a map 720 wide',
  read: 'Every state is a circle, and its area shows how many teams played. The circles sit as close as possible to their real place on the map without covering each other; only Hawaii is moved closer. A stronger colour means more young teams: teams whose first season was 2021 or later. Circles without colour have fewer than ten teams, too few for a percent. The row below the map holds the largest countries that lie far away; smaller ones are left out.',
  adapt: 'Works for anything you can count per place. Add places to PLACES as code, longitude, latitude; list far countries in FAR.',
}

const YOUNG = 2021, ENOUGH = 10, SCALE = 2.6        // a circle has radius SCALE x square root of teams
const FAR = ['Türkiye', 'Brazil', 'Israel', 'China', 'Australia', 'Chinese Taipei']
const PLACES = Object.fromEntries(`
AK -152 64 Alaska,AL -86.8 32.8 Alabama,AR -92.4 34.8 Arkansas,AZ -111.7 34.3 Arizona,CA -119.5 37 California,CO -105.5 39 Colorado,CT -72.7 41.6 Connecticut,
DC -77 38.9 Washington DC,DE -75.5 39 Delaware,FL -81.7 28.1 Florida,GA -83.4 32.6 Georgia,HI -120.5 25.5 Hawaii,IA -93.5 42 Iowa,ID -114.5 44.2 Idaho,
IL -89.2 40 Illinois,IN -86.3 39.9 Indiana,KS -98.4 38.5 Kansas,KY -85.3 37.5 Kentucky,LA -92 31 Louisiana,MA -71.8 42.3 Massachusetts,MD -76.8 39.1 Maryland,
ME -69.2 45.3 Maine,MI -84.8 43.8 Michigan,MN -94.3 46.2 Minnesota,MO -92.5 38.4 Missouri,MS -89.7 32.7 Mississippi,MT -109.6 47 Montana,
NC -79.4 35.6 North Carolina,ND -100.5 47.5 North Dakota,NE -99.8 41.5 Nebraska,NH -71.6 43.7 New Hampshire,NJ -74.5 40.2 New Jersey,NM -106.1 34.4 New Mexico,
NV -116.6 39.5 Nevada,NY -75.5 42.9 New York,OH -82.8 40.3 Ohio,OK -97.5 35.5 Oklahoma,OR -120.6 43.9 Oregon,PA -77.8 40.9 Pennsylvania,
RI -71.5 41.6 Rhode Island,SC -80.9 33.9 South Carolina,SD -100.2 44.4 South Dakota,TN -86.4 35.8 Tennessee,TX -99.3 31.4 Texas,UT -111.7 39.3 Utah,
VA -78.8 37.5 Virginia,VT -72.7 44 Vermont,WA -120.4 47.4 Washington,WI -89.8 44.6 Wisconsin,WV -80.6 38.6 West Virginia,WY -107.5 43 Wyoming,
ON -81 46.5 Ontario,QC -73 47.5 Quebec,AB -114.5 53 Alberta,BC -123.5 51 British Columbia,Mexico -103 25 Mexico`.split(',').map((s) => s.trim().split(' ')).map(([code, lon, lat, ...name]) => [code, { at: [+lon, +lat], name: name.join(' ') }]))

export function prepare({ season_teams }) {
  const place = (t) => (['USA', 'Canada'].includes(t.country) ? t.state : t.country), map = d3.geoConicEqualArea().parallels([29.5, 45.5]).rotate([97, 0]).center([0, 39]).scale(840).translate([360, 218])
  const rows = [...groupBy(season_teams.filter((t) => PLACES[place(t)] || FAR.includes(place(t))), place)].map(([code, g]) => {
    const far = FAR.includes(code), [x, y] = far ? [null, null] : map(PLACES[code].at)
    return { code, name: PLACES[code]?.name ?? code, teams: g.length, young: g.filter((t) => t.rookie_year >= YOUNG).length / g.length, x, y, r: SCALE * Math.sqrt(g.length), far }
  }).sort((a, b) => b.teams - a.teams)
  // each circle is pulled to its real place while circles that touch push each other away
  const near = rows.filter((d) => !d.far), home = new Map(near.map((d) => [d, [d.x, d.y]])), sim = d3.forceSimulation(near).stop()
  sim.force('x', d3.forceX((d) => home.get(d)[0]).strength(0.12)).force('y', d3.forceY((d) => home.get(d)[1]).strength(0.12)).force('touch', d3.forceCollide((d) => d.r + 1).iterations(8)).tick(300)
  const top = d3.min(near, (d) => d.y - d.r), bottom = d3.max(near, (d) => d.y + d.r)
  let at = 0
  for (const d of rows.filter((q) => q.far)) { d.x = at + d.r; at += 2 * d.r + 46 }
  return rows.map(({ code, name, teams, young, x, y, r, far }) => ({ code, name, teams, young, x: far ? x + (720 - at + 46) / 2 : x, y: far ? bottom - top + 58 : y - top, r, far }))
}

export function draw(el, rows) {
  const k = Math.min(1, (el.clientWidth || 720) / 720), strip = d3.min(rows.filter((d) => d.far), (d) => d.y - d.r) * k
  const f = frame(el, { height: d3.max(rows, (d) => d.y + d.r) * k + 30, margin: { top: 4, right: 0, bottom: 0, left: 0 } })
  const paint = seq([0, 0.9]), fill = (d) => (d.teams >= ENOUGH ? paint(d.young) : C.surface), shift = (f.w - 720 * k) / 2

  rampLegend(f, paint, { label: `Teams that started in ${YOUNG} or later`, format: fmt.pct })
  legend(f, [{ label: `Fewer than ${ENOUGH} teams`, color: C.axis, shape: 'ring' }])
  f.g.append('line').attr('x2', f.w).attr('y1', strip - 9).attr('y2', strip - 9).attr('stroke', C.grid)
  const spot = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${shift + d.x * k},${d.y * k})`)
  const marks = spot.append('circle').attr('r', (d) => Math.max(2, d.r * k)).attr('fill', fill).attr('stroke', (d) => (d.teams >= ENOUGH ? 'none' : C.axis))
    .attr('stroke-width', 1.5)
  const label = spot.filter((d) => !d.far && d.r * k > (d.code.length > 2 ? 19 : 8)).append('text').attr('text-anchor', 'middle')
    .style('pointer-events', 'none').style('fill', (d) => inkOn(fill(d)))
  const count = (d) => d.r * k > 17
  label.append('tspan').attr('x', 0).attr('y', (d) => (count(d) ? -1 : 4)).style('font-weight', (d) => (count(d) ? 650 : 400))
    .style('font-size', (d) => (d.r * k > 30 ? '14px' : '10.5px')).text((d) => d.code)
  label.filter(count).append('tspan').attr('x', 0).attr('y', (d) => (d.r * k > 30 ? 15 : 12)).style('font-size', '11px').text((d) => d.teams)
  spot.filter((d) => d.far).append('text').attr('text-anchor', 'middle').attr('y', (d) => d.r * k + 15).text((d) => (k < 0.8 ? d.code.replace('Chinese ', '') : d.code))
  if (k >= 0.8) spot.filter((d) => d.far).append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('y', 4).style('pointer-events', 'none')
    .style('fill', (d) => inkOn(fill(d))).text((d) => d.teams)
  tip(marks, (d) => ({ title: d.name, rows: [['Teams', fmt.int(d.teams)], [`Started in ${YOUNG} or later`, fmt.pct(d.young)]] }))
}

export function takeaway(rows) {
  const [first, second] = rows, young = d3.greatest(rows.filter((d) => d.teams >= 50), (d) => d.young)
  return `${first.name} has ${first.teams} teams, ${fmt.one(first.teams / second.teams)} times as many as ${second.name} in second. The youngest large place is ${young.name}: ${fmt.pct(young.young)} of its ${young.teams} teams started in ${YOUNG} or later.`
}
