import { d3, frame, legend, spread, tip, C, fmt } from '../../../lib/vault.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2016-10',
  title: 'What are 100 points made of?',
  question: 'Where do the points of an average championship alliance come from?',
  form: 'Waffle chart',
  family: 'composition',
  data: 'matches.csv',
  scope: 'Hopper and Newton divisions 2016, 250 qualification matches',
  shape: '[{ source, detail, points, share, squares }] one row per way to score; squares add up to 100',
  read: 'Each square is one point out of every 100 that an average alliance scores, from official results. Count the squares of one colour to get its share. One full row is 10 points. Shares are rounded to whole squares; the tooltip has the exact share.',
  adapt: 'List next season’s ways to score in SOURCES with their points. Join small ones together until there are six or fewer.',
}

const EVENTS = ['2016hop', '2016new']
const SOURCES = [
  { source: 'Defenses in auto', detail: '10 for a crossing, 2 for a touch', color: C.s1, points: (m) => m.auto_reach_points + m.auto_crossing_points },
  { source: 'Defenses in driver control', detail: '5 for a crossing', color: C.s3, points: (m) => m.teleop_crossing_points },
  { source: 'High goals', detail: '10 in auto, 5 in driver control', color: C.s2, points: (m) => 10 * m.auto_high_boulders + 5 * m.teleop_high_boulders },
  { source: 'Low goals', detail: '5 in auto, 2 in driver control', color: C.s4, points: (m) => 5 * m.auto_low_boulders + 2 * m.teleop_low_boulders },
  { source: 'Tower at the end', detail: '15 for a scale, 5 for a challenge', color: C.s6, points: (m) => m.challenge_points + m.scale_points },
  { source: 'Fouls by the opponent', detail: '5 for each foul', color: C.muted, points: (m) => m.foul },
]

export function prepare({ matches }) {
  const played = matches.filter((m) => EVENTS.includes(m.event) && m.level === 'qm')
  const rows = SOURCES.map(({ source, detail, points }) => ({ source, detail, points: mean(played.map(points)) }))
  const total = d3.sum(rows, (d) => d.points), exact = rows.map((d) => (100 * d.points) / total), squares = exact.map(Math.floor)
  // the squares lost by rounding down go to the largest remainders, so there are always exactly 100
  d3.sort(d3.range(rows.length), (i) => squares[i] - exact[i]).slice(0, 100 - d3.sum(squares)).forEach((i) => { squares[i]++ })
  return rows.map((d, i) => ({ ...d, share: d.points / total, squares: squares[i] }))
}

export function draw(el, rows) {
  const wide = el.clientWidth > 560, side = wide ? 380 : Math.min(380, el.clientWidth - 2), cell = side / 10
  const f = frame(el, { height: side + (wide ? 18 : 2), margin: { top: 1, left: 1, right: 0, bottom: 1 } })
  const color = (d) => SOURCES.find((s) => s.source === d.source).color
  const squares = rows.flatMap((d) => Array(d.squares).fill(d))

  const marks = f.g.append('g').selectAll('rect').data(squares).join('rect').attr('x', (d, i) => (i % 10) * cell + 1.5).attr('y', (d, i) => Math.floor(i / 10) * cell + 1.5)
    .attr('width', cell - 3).attr('height', cell - 3).attr('rx', 3).attr('fill', color)
  tip(marks, (d) => ({ title: d.source, rows: [['Share of the score', fmt.pct1(d.share), color(d)], ['Points per match', fmt.one(d.points)]] }))
  if (!wide) { legend(f, rows.map((d) => ({ label: `${d.source}: ${d.squares}`, color: color(d) }))); return }

  let before = 0
  const middles = rows.map((d) => { const y = ((before + d.squares / 2) / 100) * side; before += d.squares; return { ...d, y } })
  const placed = spread(middles, { pos: (d) => d.y, gap: 40, min: 17, max: side - 2 })
  const names = f.g.append('g').selectAll('g').data(placed).join('g').attr('transform', (d) => `translate(${side + 26},${d.at})`)
  names.append('rect').attr('y', -17).attr('width', 5).attr('height', 34).attr('rx', 2).attr('fill', color)
  names.append('text').attr('class', 'strong').attr('x', 48).attr('y', 8).attr('text-anchor', 'end').style('font-size', '23px').text((d) => d.squares)
  names.append('text').attr('class', 'strong').attr('x', 60).attr('y', -3).style('font-size', '13px').text((d) => d.source)
  names.append('text').attr('class', 'soft').attr('x', 60).attr('y', 13).text((d) => d.detail)
}

export function takeaway(rows) {
  const at = (word) => d3.sum(rows.filter((d) => d.source.startsWith(word)), (d) => d.squares), total = d3.sum(rows, (d) => d.points)
  return `Of every 100 points, ${at('Defenses')} come from driving over defenses and ${at('High')} from high goals. The tower at the end adds ${at('Tower')}. An average alliance scored ${fmt.int(total)} points in a match.`
}
