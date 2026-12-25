import { d3, frame, xAxis, yAxis, legend, tip, cat, inkOn, fmt } from '../../../lib/vault.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2017-10',
  title: 'Where do points come from as alliances get better?',
  question: 'Do high-scoring alliances score more of the same, or do they score in a different way?',
  form: 'Marimekko chart',
  family: 'composition',
  data: 'matches.csv',
  scope: 'Qualification matches of four events in 2017 (Los Angeles, Israel district 1, Israel championship, Carson division), 692 alliance scores',
  shape: '[{ tier, alliances, score, source, points, share }] one row per score group and source',
  read: 'Each column is a group of alliances with a similar score. A wide column means many alliances. Inside a column, the height of a block is its share of the points, so all columns are 100% tall. The width counts alliances, not points. All numbers are official.',
  adapt: 'Set the score limits in TIERS and your game’s sources in SOURCES, and leave out playoff matches if they have bonus points.',
}

const TIERS = [['Under 150', 0, 150], ['150 to 249', 150, 250], ['250 to 349', 250, 350], ['350 and up', 350, Infinity]]
const SOURCES = {
  'Rotors in teleop': 'teleop_rotor_points',
  'Climbs': 'takeoff_points',
  'Rotors in auto': 'auto_rotor_points',
  'Base line': 'auto_mobility_points',
  'Fuel': 'kpa',
  'Fouls by the opponent': 'foul',
}
const names = Object.keys(SOURCES)

export function prepare({ matches }) {
  return TIERS.flatMap(([tier, low, high]) => {
    const group = matches.filter((m) => m.level === 'qm' && m.score >= low && m.score < high), score = mean(group.map((m) => m.score))
    return names.map((source) => { const points = mean(group.map((m) => m[SOURCES[source]])); return { tier, alliances: group.length, score, source, points, share: points / score } })
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 44, left: 44, right: 6, bottom: 46 } }), small = f.w < 450
  const tiers = rows.filter((d) => d.source === names[0]), all = d3.sum(tiers, (d) => d.alliances)
  const x = d3.scaleLinear([0, all], [0, f.w]), y = d3.scaleLinear([0, 1], [f.h, 0]), color = cat(names)
  const start = new Map(tiers.map((d, i) => [d.tier, d3.sum(tiers.slice(0, i), (q) => q.alliances)]))

  legend(f, names.map((n) => ({ label: n, color: color(n) })))
  yAxis(f, y, { format: fmt.pct, values: [0, 0.25, 0.5, 0.75, 1], grid: false })
  xAxis(f, x, { label: 'Number of alliances (column width)', ticks: small ? 4 : 7 })

  const blocks = tiers.flatMap((t) => {
    let at = 0
    return rows.filter((d) => d.tier === t.tier).map((d) => { const b = { ...d, from: at }; at += d.share; return b })
  })
  const width = (d) => x(d.alliances) - 3, height = (d) => y(d.from) - y(d.from + d.share)
  const marks = f.g.append('g').selectAll('rect').data(blocks).join('rect')
    .attr('x', (d) => x(start.get(d.tier)) + 1.5).attr('y', (d) => y(d.from + d.share) + 0.75).attr('width', width).attr('height', (d) => Math.max(0.5, height(d) - 1.5)).attr('fill', (d) => color(d.source))
  const center = (d) => x(start.get(d.tier) + d.alliances / 2)
  f.g.append('g').attr('text-anchor', 'middle').style('pointer-events', 'none').selectAll('text').data(blocks.filter((d) => height(d) > 16 && width(d) > 24)).join('text')
    .attr('x', center).attr('y', (d) => y(d.from + d.share / 2) + 4).style('fill', (d) => inkOn(color(d.source))).text((d) => fmt.pct(d.share))

  const head = f.g.append('g').attr('text-anchor', 'middle').selectAll('g').data(tiers).join('g').attr('transform', (d) => `translate(${center(d)},0)`)
  head.append('text').attr('class', 'strong').attr('y', -23).text((d) => (small ? d.tier.replace(' to ', '–').replace('Under ', '<').replace(' and up', '+') : d.tier))
  head.append('text').attr('class', 'soft').attr('y', -9).text((d) => (small ? d.alliances : `${d.alliances} alliances`))
  tip(marks, (d) => ({ title: `${d.tier} points`, rows: [[d.source, fmt.pct1(d.share), color(d.source)], ['Points per match', fmt.one(d.points)], ['Average score', fmt.int(d.score)], ['Alliances', d.alliances]] }))
}

export function takeaway(rows) {
  const first = rows[0].tier, last = rows.at(-1).tier, find = (tier, source) => rows.find((d) => d.tier === tier && d.source === source), share = (tier, source) => find(tier, source).share
  const change = (n) => share(last, n) - share(first, n), up = d3.greatest(names, change), down = d3.least(names, change)
  return `Better alliances score in a different way. From the lowest to the highest group, ${up.toLowerCase()} grow from ${fmt.pct(share(first, up))} to ${fmt.pct(share(last, up))} of the points, while ${down.toLowerCase()} shrink from ${fmt.pct(share(first, down))} to ${fmt.pct(share(last, down))}. That is only their share: in points they go from ${fmt.int(find(first, down).points)} to ${fmt.int(find(last, down).points)}.`
}
