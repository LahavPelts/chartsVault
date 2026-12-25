import { d3, panel, tip, C, fmt } from '../../../lib/vault.js'
import { sortBy, matchOrder } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2022-40',
  title: 'How is this robot doing, at one glance?',
  question: 'How do the scoring, aim, climb and reliability of one robot compare with the rest of the event?',
  form: 'Stat tile with sparkline',
  family: 'cards',
  data: 'scouting_wildstang.csv',
  scope: 'Team 2910 at the Newton division 2022, 10 qualification matches, compared with all 76 robots',
  shape: '[{ team, name, unit, value, event, matches: [{ match, value }] }] one row per tile',
  read: 'The big number is the average of one robot. Below it you see how far that is above or below the average of all robots at the event. The small chart shows every match in the order played, and its dashed line is the event average. '
    + 'A failure is a breakdown or a climb that was tried but did not work. Counted by scouts, who missed about one ball in ten at this event.',
  adapt: 'Change TEAM and EVENT, or put other measures in TILES: a name, a format and one number per match.',
}

const EVENT = '2022new', TEAM = 2910
const made = (r) => r.auto_high_made + r.auto_low_made + r.teleop_high_made + r.teleop_low_made
const missed = (r) => r.auto_high_missed + r.auto_low_missed + r.teleop_high_missed + r.teleop_low_missed
const TILES = [
  { name: 'Cargo points', unit: 'points', value: (r) => r.auto_cargo_points + r.teleop_cargo_points },
  { name: 'Shots that went in', unit: 'share', value: (r) => (made(r) + missed(r) ? made(r) / (made(r) + missed(r)) : null) },
  { name: 'Climb points', unit: 'points', value: (r) => r.climb_points },
  { name: 'Matches without a failure', unit: 'yes or no', value: (r) => +!(r.broke_down || r.climb === 'failed') },
]

export function prepare({ scouting_wildstang }) {
  const all = scouting_wildstang.filter((r) => r.event === EVENT), own = sortBy(all.filter((r) => r.team === TEAM), (r) => matchOrder(r.match))
  return TILES.map(({ name, unit, value }) => ({ team: TEAM, name, unit, value: mean(own.map(value)), event: mean(all.map(value)), matches: own.map((r) => ({ match: r.match, value: value(r) })) }))
}

const show = (d, v) => (d.unit === 'points' ? fmt.one(v) : fmt.pct(v))
const gap = (d) => (d.unit === 'points' ? `${fmt.signed(d.value - d.event)} points` : `${fmt.signed(100 * (d.value - d.event), 0)} percentage points`)

export function draw(el, rows) {
  const root = panel(el), width = el.clientWidth || 720, across = width < 520 ? 1 : 2, room = 12, w = (width - room * (across - 1)) / across - 34, h = across === 1 ? 56 : 74
  root.append('div').style('font-weight', 650).style('font-size', '15px').style('margin-bottom', '10px').text(`Team ${rows[0].team}`)
  const tiles = root.append('div').style('display', 'grid').style('grid-template-columns', `repeat(${across}, minmax(0, 1fr))`).style('gap', `${room}px`)
    .selectAll('div').data(rows).join('div').style('border', '1px solid var(--grid)').style('border-radius', '6px').style('padding', '12px 16px 10px')
  tiles.append('div').style('color', C.ink2).style('font-size', '13px').text((d) => d.name)
  const line = tiles.append('div').style('display', 'flex').style('flex-wrap', 'wrap').style('align-items', 'baseline').style('gap', '2px 12px')
  line.append('span').style('font-size', '34px').style('font-weight', 650).style('line-height', 1.25).text((d) => show(d, d.value))
  const note = line.append('span').style('display', 'inline-flex').style('align-items', 'center').style('gap', '6px')
  note.append('span').style('color', (d) => (d.value >= d.event ? C.good : C.bad)).text((d) => (d.value >= d.event ? '▲' : '▼'))
  note.append('span').text((d) => `${gap(d)} ${d.value >= d.event ? 'above' : 'below'} average`.replace(/^[+−]/, ''))
  tiles.each(function (d) { spark(d3.select(this), d, w, h) })
  tiles.append('div').style('color', C.ink2).style('font-size', '11px').text((d) => `${d.unit === 'yes or no' ? 'filled = no failure' : 'first match to last'}, event average ${show(d, d.event)}`)
}
/** Matches from left to right. Yes or no becomes a row of squares, everything else a line with dots. */
function spark(tile, d, w, h) {
  const svg = tile.append('svg').attr('width', w).attr('height', h).style('margin', '4px 0'), points = d.matches.filter((m) => m.value !== null)
  const x = d3.scalePoint(d.matches.map((m) => m.match), [6, w - 6]), content = (m) => ({ title: `Match ${m.match.slice(2)}`, rows: [[d.name, d.unit === 'yes or no' ? (m.value ? 'yes' : 'no') : show(d, m.value)]] })
  if (d.unit === 'yes or no') {
    const step = w / points.length, s = Math.min(step - 4, 26)
    return tip(svg.selectAll('rect').data(points).join('rect').attr('x', (m, i) => i * step + 1).attr('y', (h - s) / 2).attr('width', s).attr('height', s).attr('rx', 3)
      .attr('fill', (m) => (m.value ? C.s1 : C.surface)).attr('stroke', (m) => (m.value ? C.s1 : C.muted)).attr('stroke-width', 1.5), content)
  }
  const y = d3.scaleLinear([0, Math.max(d.event, d3.max(points, (m) => m.value))], [h - 6, 6])
  svg.append('line').attr('class', 'ref').attr('x2', w).attr('y1', y(d.event)).attr('y2', y(d.event))
  svg.append('path').attr('d', d3.line((m) => x(m.match), (m) => y(m.value))(points)).attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 2)
  tip(svg.selectAll('circle').data(points).join('circle').attr('cx', (m) => x(m.match)).attr('cy', (m) => y(m.value)).attr('r', 4.5).attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 1.5), content)
}

export function takeaway(rows) {
  const [cargo, aim] = rows, lowest = d3.min(cargo.matches, (m) => m.value), below = rows.filter((d) => d.value < d.event)
  return `Team ${cargo.team} scores ${fmt.one(cargo.value)} cargo points a match, ${fmt.one(cargo.value / cargo.event)} times the event average, and ${fmt.pct(aim.value)} of its shots go in. Even its lowest match brought ${lowest} cargo points. ${below.length ? `Below the event average: ${below.map((d) => `${d.name.toLowerCase()} (${show(d, d.value)} against ${show(d, d.event)})`).join(', ')}.` : 'It is above average in all four tiles.'}`
}
