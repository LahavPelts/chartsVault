import { d3, frame, xAxis, yAxis, refLine, legend, nearest, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2020-15',
  title: 'Do scouts count too high or too low?',
  question: 'How far is the scouted score of an alliance from the official one, and does it get worse in big matches?',
  form: 'Residual plot',
  family: 'relationship',
  data: ['matches.csv', 'scouting_6328_ctnct.csv'],
  scope: 'Northern Connecticut 2020 (week 1), 152 alliances in 76 qualification matches',
  shape: '[{ match, alliance, official, scouted, miss, around }] one row per alliance, lowest official score first',
  read: 'Each dot is one alliance. The dashed line means the scouts counted exactly right; dots above it were counted too high, dots below too low. The orange line is the average miss of the 25 alliances around that score: if it stays near the dashed line, mistakes go both ways. Only auto and teleop points are compared, because fouls and the level bonus were not scouted.',
  adapt: 'List your scouted point columns in POINTS and the official ones they should match in OFFICIAL.',
}

const EVENT = '2020ctnct'
const POINTS = (r) => r.auto_points + r.tele_cell_points + 10 * r.rotation_done
const OFFICIAL = (m) => m.auto + m.teleop
const WINDOW = 25   // alliances in the rolling average

export function prepare({ matches, scouting_6328_ctnct }) {
  const key = (r) => `${r.match} ${r.alliance}`
  const official = new Map(matches.filter((m) => m.event === EVENT).map((m) => [key(m), OFFICIAL(m)]))
  const rows = [...groupBy(scouting_6328_ctnct, key)].filter(([k, g]) => g.length === 3 && official.has(k)).map(([k, g]) => {
    const scouted = d3.sum(g, POINTS)
    return { match: g[0].match, alliance: g[0].alliance, official: official.get(k), scouted, miss: scouted - official.get(k) }
  })
  const half = Math.floor(WINDOW / 2)
  return sortBy(rows, 'official').map((r, i, all) => ({ ...r, around: mean(all.slice(Math.max(0, i - half), i + half + 1).map((d) => d.miss)) }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 400, margin: { top: 28 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => d.official)], [0, f.w]).nice()
  const reach = Math.ceil(d3.max(rows, (d) => Math.abs(d.miss)) / 10) * 10
  const y = d3.scaleLinear([-reach, reach], [f.h, 0])

  legend(f, [{ label: 'one alliance', color: C.s1, shape: 'dot' }, { label: 'average miss around this score', color: C.s2, shape: 'line' }])
  xAxis(f, x, { label: 'Official auto and teleop points' })
  yAxis(f, y, { label: 'Scouted minus official points', format: (v) => fmt.signed(v, 0) })
  refLine(f, { y: 0, scale: y })
  f.g.append('text').attr('class', 'soft').attr('x', f.w).attr('y', 11).attr('text-anchor', 'end').text('counted too many points')
  f.g.append('text').attr('class', 'soft').attr('x', f.w).attr('y', f.h - 8).attr('text-anchor', 'end').text('counted too few points')

  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (d) => x(d.official)).attr('cy', (d) => y(d.miss))
    .attr('r', f.w < 500 ? 4 : 5).attr('fill', C.s1).attr('fill-opacity', 0.55).attr('stroke', C.surface)
  const line = d3.line((d) => x(d[0]), (d) => y(d[1]))
  // several alliances can share a score, so the line takes one average per score
  f.g.append('path').attr('d', line(d3.rollups(rows, (g) => mean(g.map((d) => d.around)), (d) => d.official))).attr('fill', 'none').attr('stroke', C.s2).attr('stroke-width', 2.5)
  nearest(f, rows, { x: (d) => x(d.official), y: (d) => y(d.miss) }, (d) => ({
    title: `${d.match}, ${d.alliance} alliance`, rows: [['Scouted', d.scouted], ['Official', d.official], ['Difference', fmt.signed(d.miss, 0)]],
  }))
}

export function takeaway(rows) {
  const typical = mean(rows.map((d) => Math.abs(d.miss))), bias = mean(rows.map((d) => d.miss)), far = rows.filter((d) => Math.abs(d.miss) > 10).length
  const both = Math.abs(bias) < typical / 4
  const answer = both ? 'Both, about equally' : bias > 0 ? 'Too high' : 'Too low'
  return `${answer}: over all ${rows.length} alliances the average difference is ${both ? 'only ' : ''}${fmt.signed(bias)} points. ` +
    `But a single alliance is off by ${fmt.one(typical)} points on average, and ${far} of them are off by more than 10.`
}
