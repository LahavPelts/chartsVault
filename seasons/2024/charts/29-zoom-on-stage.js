import { d3, frame, bar, tip, inkOn, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2024-29',
  title: 'What hides inside the small endgame slice?',
  question: 'How big is the endgame compared with everything else, and what is it made of?',
  form: 'Bar with a zoomed slice',
  family: 'composition',
  data: 'official_breakdowns_wildstang.csv',
  scope: 'Central Illinois and Midwest regionals 2024, official results of 113 qualification matches (226 alliance scores)',
  shape: '[{ part, share, points, inside: [{ name, how, share, points }] }] one row per part of the score, in match order',
  read: 'The top bar is all the points an average alliance scored. The coloured slice is the endgame, when robots go to their stage. The lower bar is that same slice made as wide as the page, so its own parts can be seen: widths in the lower bar are shares of the endgame, not of the whole score.',
  adapt: 'List next season’s parts in PARTS as [name, points per alliance row]. ZOOM is the part to open, INSIDE is what it is made of.',
}

const PARTS = {
  'Auto': (r) => r.auto_points,
  'Teleop notes': (r) => r.teleop_points - r.stage_points,   // the official teleop total includes the stage
  'Endgame': (r) => r.stage_points,
  'Fouls': (r) => r.foul_points,
}
const ZOOM = 'Endgame'
const INSIDE = [
  ['Climb', 'onstage_points', 'hanging from a chain, 3 points'],
  ['Park', 'park_points', 'on the floor, 1 point'],
  ['Trap', 'trap_points', '5 points a note'],
  ['Harmony', 'harmony_points', 'a second robot on the same chain, 2 points'],
  ['Spotlight', 'spotlight_points', 'a note on the microphone above the chain, 1 point'],
]

export function prepare({ official_breakdowns_wildstang: games }) {
  const n = games.length, score = d3.sum(games, (r) => r.score), zoomed = d3.sum(games, PARTS[ZOOM])
  return Object.entries(PARTS).map(([part, points]) => {
    const total = d3.sum(games, points), row = { part, points: total / n, share: total / score }
    if (part === ZOOM) row.inside = INSIDE.map(([name, column, how]) => { const p = d3.sum(games, (r) => r[column]); return { name, how, points: p / n, share: p / zoomed } })
    return row
  })
}

const stack = (list) => { let at = 0; return list.map((d) => { const from = at; at += d.share; return { ...d, from, to: at } }) }

export function draw(el, rows) {
  const f = frame(el, { height: el.clientWidth < 500 ? 356 : 344, margin: { top: 30, left: 12, right: 12, bottom: 8 } }), small = f.w < 500
  const x = d3.scaleLinear([0, 1], [0, f.w]), H = 44, LOW = 150
  const whole = stack(rows), zoom = whole.find((d) => d.inside), inside = stack(zoom.inside)
  const text = (x, y, label, cls, anchor = 'start') => f.g.append('text').attr('x', x).attr('y', y).attr('class', cls).attr('text-anchor', anchor).text(label)

  text(0, -12, `Average alliance score: ${fmt.one(d3.sum(rows, (d) => d.points))} points`, 'strong')

  // the slice opens like a fan: two thin lines join its edges to the ends of the lower bar
  f.g.append('path').attr('d', `M${x(zoom.from)},${H}L0,${LOW}H${f.w}L${x(zoom.to) - 2},${H}Z`).attr('fill', C.faint).lower()
  f.g.append('path').attr('d', `M${x(zoom.from)},${H}L0,${LOW}M${x(zoom.to) - 2},${H}L${f.w},${LOW}`).attr('stroke', C.axis).attr('fill', 'none')

  text(f.w / 2, LOW - 12, `${ZOOM} only: ${fmt.one(zoom.points)} points`, 'strong', 'middle')

  const blocks = (list, y, fill) => {
    const g = f.g.append('g').selectAll('path').data(list).join('path').attr('fill', fill)
      .attr('d', (d, i) => bar(x(d.from), y, Math.max(1, x(d.to - d.from) - (i < list.length - 1 ? 2 : 0)), H, 'right', i === list.length - 1 ? 3 : 0))
    return tip(g, (d) => ({ title: d.part ?? d.name, rows: [[d.part ? 'Share of all points' : `Share of the ${ZOOM.toLowerCase()}`, fmt.pct1(d.share)], ['Points per alliance', fmt.two(d.points)], ...(d.how ? [['What it is', d.how]] : [])] }))
  }
  const fill = (d) => (d.inside ? C.s1 : C.muted)
  blocks(whole, 0, fill)
  blocks(inside, LOW, C.s1)
  for (const d of whole) {
    const mid = x((d.from + d.to) / 2) - 1, fits = x(d.share) > 44
    f.g.append('g').attr('text-anchor', 'middle').style('pointer-events', 'none').selectAll('text').data([small && d.inside ? 'End' : d.part, fmt.pct(d.share)].slice(fits || !small ? 0 : 1)).join('text')
      .attr('x', mid).attr('y', (t, i, all) => H / 2 + 4 + (i - (all.length - 1) / 2) * 15).attr('class', (t) => (t.endsWith('%') ? 'strong' : '')).style('fill', d.inside ? inkOn(C.s1) : C.ink).style('font-size', small ? '10px' : '11px').text((t) => t)
  }

  // wide parts are named right below; the two thin ones at the end go lower, so no line crosses a name
  const step = small ? 42 : 40, narrow = inside.filter((d) => x(d.share) < 40)
  for (const d of inside) {
    const thin = narrow.indexOf(d), mid = x((d.from + d.to) / 2) - 1, y = LOW + H + 20 + (thin + 1) * step
    const at = thin < 0 ? x(d.from) + 1 : mid - 8, anchor = thin < 0 ? 'start' : 'end'
    if (thin >= 0) f.g.append('path').attr('d', `M${mid},${LOW + H + 3}V${y - 4}H${mid - 5}`).attr('stroke', C.axis).attr('fill', 'none')
    text(at, y, `${d.name} ${fmt.pct(d.share)}`, 'strong', anchor)
    if (!small || thin >= 0) text(at, y + 15, d.how, 'soft', anchor)
  }
}

export function takeaway(rows) {
  const zoom = rows.find((d) => d.inside), [first, second] = d3.sort(zoom.inside, (d) => -d.share), trap = zoom.inside.find((d) => d.name === 'Trap')
  return `The endgame is only ${fmt.pct(zoom.share)} of all points. Inside it, ${first.name.toLowerCase()} points are ${fmt.pct(first.share)} and ${second.name.toLowerCase()} points ${fmt.pct(second.share)}. A note in the trap was worth 5 points, but the average alliance got only ${fmt.one(trap.points)} points a match from it.`
}
