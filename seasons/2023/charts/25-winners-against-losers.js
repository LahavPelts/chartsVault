import { d3, frame, legend, bar, tip, cat, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2023-25',
  title: 'What do winners have that losers lack?',
  question: 'In which parts of the score is the winning alliance really ahead?',
  form: 'Mirrored stacked bars',
  family: 'composition',
  data: 'matches.csv',
  scope: 'Israel district championship 2023, 82 qualification matches with a winner, official scores',
  shape: '[{ part, winners: { Auto: 17.4, ... }, losers: { ... }, gap }] average points per match, biggest gap first',
  read: 'Each row is one way to score. Winners grow to the right and losers to the left, on the same scale. Colours show when the points came. Compare the two sides: equal bars mean this part does not decide matches. Foul points are left out. A link is three filled nodes side by side in one row.',
  adapt: 'List your scoring parts in PARTS, split by phase. EVENT can be your own event.',
}

const EVENT = '2023iscmp'
const PHASES = ['Auto', 'Teleop', 'Endgame']
// auto_charge_points = 3 per robot that left the community + 8 (docked) or 12 (level); only one split fits each value
const autoCharge = (r) => [12, 8, 0].find((c) => r.auto_charge_points >= c && (r.auto_charge_points - c) % 3 === 0 && r.auto_charge_points - c <= 9)
const PARTS = {
  'Cones and cubes': { Auto: (r) => r.auto_grid_points, Teleop: (r) => r.teleop_grid_points },
  'Links': { Teleop: (r) => 5 * r.links },
  'Charge station and parking': { Auto: autoCharge, Endgame: (r) => r.endgame },
  'Leaving the community': { Auto: (r) => r.auto_charge_points - autoCharge(r) },
}

export function prepare({ matches }) {
  const list = matches.filter((r) => r.event === EVENT && r.level === 'qm' && r.score > 0)
  const side = (result, split) => Object.fromEntries(Object.entries(split).map(([phase, points]) => [phase, d3.mean(list.filter((r) => r.result === result), points)]))
  return Object.entries(PARTS).map(([part, split]) => {
    const winners = side('W', split), losers = side('L', split)
    return { part, winners, losers, gap: total(winners) - total(losers) }
  }).sort((a, b) => b.gap - a.gap)
}
const total = (split) => d3.sum(Object.values(split))

export function draw(el, rows) {
  const color = cat(PHASES), small = (el.clientWidth || 720) < 500
  const f = frame(el, { height: 330, margin: { top: 34, left: 10, right: 10, bottom: 14 } })
  const room = 34, most = d3.max(rows, (d) => Math.max(total(d.winners), total(d.losers)))
  const x = d3.scaleLinear([-most, most], [room, f.w - room]), y = d3.scaleBand(rows.map((d) => d.part), [0, f.h]), thick = 24, top = (d) => y(d.part) + y.bandwidth() / 2 - 2

  legend(f, PHASES.map((p) => ({ label: p, color: color(p) })))
  const blocks = rows.flatMap((d) => [['losers', -1], ['winners', 1]].flatMap(([side, way]) => {
    const used = PHASES.filter((p) => d[side][p])
    let at = 0
    return used.map((phase, i) => { const value = d[side][phase], b = { ...d, side, way, phase, value, from: at, last: i === used.length - 1 }; at += value; return b })
  }))
  const marks = f.g.append('g').selectAll('path').data(blocks).join('path').attr('fill', (b) => color(b.phase)).attr('d', (b) => {
    const a = x(b.way * b.from), z = x(b.way * (b.from + b.value))
    return bar(Math.min(a, z) + 1, top(b), Math.abs(z - a) - 2, thick, b.way > 0 ? 'right' : 'left', b.last ? 3 : 0)
  })
  f.g.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y2', f.h).attr('stroke', C.axis)

  const text = (cls, px, py, anchor, words) => f.g.append('g').selectAll('text').data(rows).join('text').attr('class', cls).attr('x', px).attr('y', py)
    .attr('text-anchor', anchor).text(words)
  text('strong halo', x(0), (d) => top(d) - 9, 'middle', (d) => `${d.part}: ${fmt.signed(d.gap)}`)
  text('', (d) => x(total(d.winners)) + 6, (d) => top(d) + 16, 'start', (d) => fmt.one(total(d.winners)))
  text('', (d) => x(-total(d.losers)) - 6, (d) => top(d) + 16, 'end', (d) => fmt.one(total(d.losers)))
  f.g.append('text').attr('class', 'strong').attr('x', x(0) - 12).attr('y', -18).attr('text-anchor', 'end').text(small ? 'Losers' : 'Losers, points per match')
  f.g.append('text').attr('class', 'strong').attr('x', x(0) + 12).attr('y', -18).text(small ? 'Winners' : 'Winners, points per match')
  tip(marks, (b) => ({
    title: `${b.part}, ${b.side}`,
    rows: [...PHASES.filter((p) => b[b.side][p]).map((p) => [p, fmt.one(b[b.side][p]), color(p)]), ['Together', fmt.one(total(b[b.side]))]],
  }))
}

export function takeaway(rows) {
  const [first] = rows, all = d3.sum(rows, (d) => d.gap), end = rows.find((d) => d.winners.Endgame), gap = end.winners.Endgame - end.losers.Endgame
  const ending = Math.abs(gap) < 1 ? 'The endgame does not separate them: both sides earn' : `Endgame points differ by ${fmt.one(Math.abs(gap))}: winners earn`
  return `Without fouls, winners are ${fmt.one(all)} points ahead, and ${fmt.one(first.gap)} of them come from ${first.part.toLowerCase()}. ${ending} about ${fmt.int(end.winners.Endgame)} points there.`
}
