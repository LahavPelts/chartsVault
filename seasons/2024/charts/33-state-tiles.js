import { d3, frame, rampLegend, seq, inkOn, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, top } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2024-33',
  title: 'Which states have the strongest teams?',
  question: 'How strong are the ten best teams of each US state?',
  form: 'US tile map',
  family: 'field',
  data: 'season_teams.csv',
  scope: 'All of 2024, 2,806 teams from the United States',
  shape: '[{ state, name, teams, value, best, col, row }] one row per state, strongest first; value is null with fewer than ten teams',
  read: 'Every state is a square of the same size, placed about where it lies on a real map, so small states can be read as easily as big ones. The number is the average OPR of the ten best teams there. OPR is a team’s calculated share of the points its alliances score in a match, taken from its best event of the season. Using ten teams everywhere is fairer than using all teams, because some states have hundreds and some have ten. A state with many teams still has a head start: it has more teams to choose the ten from. Hollow squares are states with fewer than ten teams.',
  adapt: 'Works for any number per state. For another country, write its regions into MAP in the same way: one line per row, two letters per square.',
}

const COUNTRY = 'USA', BEST = 10
const NAMES = Object.fromEntries(`AK Alaska,AL Alabama,AR Arkansas,AZ Arizona,CA California,CO Colorado,CT Connecticut,DC Washington DC,DE Delaware,FL Florida,GA Georgia,HI Hawaii,IA Iowa,
ID Idaho,IL Illinois,IN Indiana,KS Kansas,KY Kentucky,LA Louisiana,MA Massachusetts,MD Maryland,ME Maine,MI Michigan,MN Minnesota,MO Missouri,MS Mississippi,MT Montana,
NC North Carolina,ND North Dakota,NE Nebraska,NH New Hampshire,NJ New Jersey,NM New Mexico,NV Nevada,NY New York,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,RI Rhode Island,
SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VA Virginia,VT Vermont,WA Washington,WI Wisconsin,WV West Virginia,WY Wyoming`.split(',').map((s) => s.trim()).map((s) => [s.slice(0, 2), s.slice(3)]))
const MAP = `
AK .. .. .. .. .. .. .. .. .. ME
.. .. .. .. .. .. .. .. .. VT NH
WA ID MT ND MN IL WI MI NY RI MA
OR NV WY SD IA IN OH PA NJ CT ..
CA UT CO NE MO KY WV VA MD DE ..
.. AZ NM KS AR TN NC SC DC .. ..
.. .. .. OK LA MS AL GA .. .. ..
HI .. .. TX .. .. .. .. FL .. ..`.trim().split('\n').map((line) => line.split(' '))

export function prepare({ season_teams }) {
  const states = groupBy(season_teams.filter((t) => t.country === COUNTRY), 'state')
  const rows = MAP.flatMap((line, row) => line.map((state, col) => ({ state, col, row }))).filter((d) => d.state !== '..').map((d) => {
    const teams = states.get(d.state) ?? [], best = top(teams, BEST, 'opr')
    return { state: d.state, name: NAMES[d.state], teams: teams.length, value: teams.length >= BEST ? mean(best.map((t) => t.opr)) : null, best: best[0] ? `${best[0].team} ${best[0].name}` : null, col: d.col, row: d.row }
  })
  return d3.sort(rows, (d) => -(d.value ?? 0))
}

export function draw(el, rows) {
  const columns = d3.max(rows, (d) => d.col) + 1, lines = d3.max(rows, (d) => d.row) + 1, W = el.clientWidth || 720, size = Math.min(62, (W - 8) / columns), gap = size > 40 ? 4 : 2
  const side = (W - size * columns) / 2, f = frame(el, { height: size * lines + 8, margin: { top: 4, bottom: 4, left: side, right: side } }), big = size > 40
  const known = rows.filter((d) => d.value !== null), values = known.map((d) => d.value), color = seq([Math.floor(d3.min(values) / 10) * 10, Math.ceil(d3.max(values) / 10) * 10])
  rampLegend(f, color, { label: `OPR of the ${BEST} best teams` })
  f.head.append('span').text(`Hollow = fewer than ${BEST} teams`)

  const tile = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${d.col * size},${d.row * size})`)
  tile.append('rect').attr('x', gap / 2 + 0.5).attr('y', gap / 2 + 0.5).attr('width', size - gap - 1).attr('height', size - gap - 1).attr('rx', 3)
    .attr('fill', (d) => (d.value === null ? C.surface : color(d.value))).attr('stroke', (d) => (d.value === null ? C.axis : 'none'))
  const ink = (d) => (d.value === null ? C.ink2 : inkOn(color(d.value))), line = (cls, y, px, text) => tile.append('text').attr('class', cls).attr('text-anchor', 'middle').attr('x', size / 2).attr('y', y).style('font-size', px + 'px').style('fill', ink).text(text)
  line('', size * (big ? 0.38 : 0.44), big ? 12 : 10, (d) => d.state)
  line('strong', size * (big ? 0.71 : 0.82), big ? 17 : 10.5, (d) => (d.value === null ? '' : fmt.int(d.value)))
  tip(tile, (d) => ({ title: d.name, rows: [[`Average OPR of the best ${BEST}`, d.value === null ? 'too few teams' : fmt.one(d.value)], ['Teams this season', d.teams], ...(d.best ? [['Highest OPR', d.best]] : [])] }))
}

export function takeaway(rows) {
  const known = rows.filter((d) => d.value !== null), [first, second] = known, crowd = d3.greatest(known, (d) => d.teams), place = known.indexOf(crowd) + 1
  const most = crowd === first ? `It also has the most teams, ${first.teams}.` : `${crowd.name} has the most teams (${crowd.teams}, against ${first.teams} in ${first.name}) and comes ${fmt.nth(place)}.`
  return `The ten best teams of ${first.name} average ${fmt.one(first.value)} points of OPR, ${fmt.one(first.value - second.value)} more than those of ${second.name}. ${most} Among the ${known.length} states with at least ${BEST} teams, the middle one averages ${fmt.one(d3.median(known, (d) => d.value))}.`
}
