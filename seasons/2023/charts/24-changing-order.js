import { d3, frame, legend, tip, cat, inkOn, C, fmt } from '../../../lib/vault.js'
import { groupBy, uniqueBy } from '../../../lib/data.js'

export const meta = {
  id: '2023-24',
  title: 'Which way of scoring took over during the season?',
  question: 'How did the order of the biggest point sources change from event to event?',
  form: 'Ribbon chart',
  family: 'composition',
  data: 'scouting_phoenix5654.csv',
  scope: 'Israel 2023, three district events and the championship, qualification matches, 1,223 scouted robot-matches',
  shape: '[{ event, matches, parts: { "Top row": 3.4, ... } }] points per robot per match, one row per event in time order',
  read: 'Each column is one event. Blocks are sorted again at every event, the biggest on top, and a ribbon joins the same source. A ribbon that climbs has overtaken another one. Auto counts pieces, the charge station and leaving the community. The rows are teleop pieces only. District 2 was not scouted, and District 1 has no match names, so it may include playoffs. Points were counted by scouts, without links.',
  adapt: 'Put your events in EVENTS and next season’s sources in PARTS as [name, points of one row]. Six sources at most.',
}

const EVENTS = { '2023isde1': 'District 1', '2023isde3': 'District 3', '2023isde4': 'District 4', '2023iscmp': 'Championship' }
const AUTO_CHARGE = { docked: 8, engaged: 12 }, ENDGAME = { parked: 2, docked: 6, engaged: 10 }
const PARTS = {
  'Auto': (r) => r.auto_piece_points + (AUTO_CHARGE[r.auto_charge] ?? 0) + 3 * r.mobility,
  'Endgame': (r) => ENDGAME[r.endgame] ?? 0,
  'Top row': (r) => 5 * (r.tele_high_cones + r.tele_high_cubes),
  'Middle row': (r) => 3 * (r.tele_mid_cones + r.tele_mid_cubes),
  'Bottom row': (r) => 2 * (r.tele_low_cones + r.tele_low_cubes),
}

export function prepare({ scouting_phoenix5654 }) {
  // some events also have scouted playoffs, which would make them look stronger
  const quals = scouting_phoenix5654.filter((r) => r.team_matches_schedule !== 0 && !/^s?f/.test(r.match ?? ''))
  // a few robots were scouted twice in one match; the first district has no match numbers, so there every row stays
  const clean = uniqueBy(quals, (r) => (r.match ? `${r.event}|${r.match}|${r.team}` : r))
  const events = groupBy(clean, 'event')
  return Object.entries(EVENTS).map(([event, name]) => {
    const g = events.get(event)
    return { event: name, matches: g.length, parts: Object.fromEntries(Object.entries(PARTS).map(([part, points]) => [part, d3.mean(g, points)])) }
  })
}

export function draw(el, rows) {
  const parts = Object.keys(rows[0].parts), color = cat(parts), small = (el.clientWidth || 720) < 500
  const f = frame(el, { height: 460, margin: { top: 30, bottom: 26, left: small ? 6 : 10, right: small ? 6 : 82 } })
  const x = d3.scaleBand(rows.map((d) => d.event), [0, f.w]).paddingInner(small ? 0.42 : 0.5), gap = 4
  const total = (d) => d3.sum(parts, (p) => d.parts[p]), k = (f.h - gap * (parts.length - 1)) / d3.max(rows, total)
  const blocks = rows.map((d) => {
    let at = f.h - k * total(d) - gap * (parts.length - 1)
    return d3.sort(parts, (p) => -d.parts[p]).map((part, i) => {
      const b = { part, event: d.event, matches: d.matches, place: i + 1, value: d.parts[part], y: at, h: k * d.parts[part] }
      at += b.h + gap
      return b
    })
  })
  const find = (i, part) => blocks[i].find((b) => b.part === part), bw = x.bandwidth()

  legend(f, parts.map((p) => ({ label: p, color: color(p) })))
  const ribbon = (a, b) => {
    const x0 = x(a.event) + bw, x1 = x(b.event), m = (x0 + x1) / 2
    return `M${x0},${a.y}C${m},${a.y} ${m},${b.y} ${x1},${b.y}V${b.y + b.h}C${m},${b.y + b.h} ${m},${a.y + a.h} ${x0},${a.y + a.h}Z`
  }
  const joins = d3.pairs(d3.range(rows.length)).flatMap(([i, j]) => parts.map((p) => ({ part: p, a: find(i, p), b: find(j, p) })))
  const bands = f.g.append('g').selectAll('path').data(joins).join('path').attr('d', (d) => ribbon(d.a, d.b)).attr('fill', (d) => color(d.part)).attr('fill-opacity', 0.3)
  tip(bands, (d) => ({ title: d.part, rows: [d.a, d.b].map((q) => [q.event, `${fmt.one(q.value)} points, ${fmt.nth(q.place)}`, color(d.part)]) }))

  const flat = blocks.flat(), marks = f.g.append('g').selectAll('rect').data(flat).join('rect')
    .attr('x', (b) => x(b.event)).attr('y', (b) => b.y).attr('width', bw).attr('height', (b) => b.h).attr('rx', 2).attr('fill', (b) => color(b.part))
  tip(marks, (b) => ({
    title: `${b.part}, ${b.event}`,
    rows: [['Points per robot', fmt.one(b.value), color(b.part)], ['Place', `${fmt.nth(b.place)} of ${parts.length}`], ['Robot-matches', b.matches]],
  }))
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(flat).join('text').attr('x', (b) => x(b.event) + bw / 2)
    .attr('y', (b) => b.y + b.h / 2 + 4).attr('text-anchor', 'middle').style('fill', (b) => inkOn(color(b.part))).text((b) => fmt.one(b.value))
  if (!small) f.g.append('g').selectAll('text').data(blocks.at(-1)).join('text').attr('class', 'strong').attr('x', f.w + 8).attr('y', (b) => b.y + b.h / 2 + 4)
    .text((b) => b.part)
  const under = f.g.append('g').selectAll('text').data(rows).join('text').attr('x', (d) => x(d.event) + bw / 2).attr('y', f.h + 18).attr('text-anchor', 'middle')
    .text((d) => d.event)
  if (small) under.style('font-size', '10px')
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong').attr('x', (d) => x(d.event) + bw / 2).attr('y', (d, i) => blocks[i][0].y - 8)
    .attr('text-anchor', 'middle').text((d) => fmt.one(total(d)))
  f.g.append('text').attr('class', 'soft').attr('y', -14).text('Points per robot per match')
}

export function takeaway(rows) {
  const first = rows[0], last = rows.at(-1), places = (d) => d3.sort(Object.keys(d.parts), (p) => -d.parts[p])
  const [lead] = places(last), climb = d3.greatest(Object.keys(last.parts).filter((p) => p !== lead), (p) => last.parts[p] - first.parts[p])
  const before = places(first)[0]
  const close = first.parts[before] - first.parts[lead] < 0.5
  const beginning = close ? `${before} and ${lead.toLowerCase()} started level` : `${before} was the biggest source at first`
  const start = lead === before ? `${lead} stayed the biggest source.`
    : `${beginning}, but ${lead.toLowerCase()} took over and gave ${fmt.one(last.parts[lead])} points at the last event.`
  return `${start} After ${lead.toLowerCase()}, the ${climb.toLowerCase()} gained most, from ${fmt.one(first.parts[climb])} to ${fmt.one(last.parts[climb])} points per robot.`
}
