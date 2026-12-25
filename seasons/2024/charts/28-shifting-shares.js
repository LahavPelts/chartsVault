import { d3, frame, yAxis, tip, cat, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2024-28',
  title: 'What do stronger events score more of?',
  question: 'Does the mix of auto, teleop and endgame points change from the first week to the championship?',
  form: 'Share slope chart',
  family: 'composition',
  data: ['season_matches.csv', 'events.csv'],
  scope: 'All of 2024 worldwide: qualification matches of weeks 1 and 4, district championships and the 8 championship divisions',
  shape: '[{ stage, matches, average, shares: { Teleop: 0.51, ... } }] one row per stage of the season',
  read: 'Each column is a stage of the season, from the first events to the world championship. The lines show which share of the points comes from auto (the first 15 seconds, no drivers), teleop (drivers in control) and endgame (climbing, parking and the trap). A rising line takes a bigger share of the score, even if every part grows in points. Penalty points are left out. Official scores.',
  adapt: 'Change STAGES to any groups of matches: weeks, districts, your own events. The shares in a column always add up to 100%.',
}

const STAGES = {
  'Week 1': (e) => e.week === 1,
  'Week 4': (e) => e.week === 4 && e.type !== 'district_cmp',
  'District champs': (e) => e.type === 'district_cmp',
  'World champs': (e) => e.type === 'champs_div',
}
const PARTS = { Teleop: 'teleop', Auto: 'auto', Endgame: 'endgame' }

export function prepare({ season_matches, events }) {
  const event = new Map(events.map((e) => [e.event, e]))
  const played = season_matches.filter((m) => m.level === 'qm' && event.has(m.event))
  return Object.entries(STAGES).map(([stage, test]) => {
    const g = played.filter((m) => test(event.get(m.event))), points = Object.values(PARTS).map((p) => d3.sum(g, (m) => m[`red_${p}`] + m[`blue_${p}`]))
    const total = d3.sum(points)
    return { stage, matches: g.length, average: total / g.length / 2, shares: Object.fromEntries(Object.keys(PARTS).map((name, i) => [name, points[i] / total])) }
  })
}

export function draw(el, rows) {
  const phone = (el.clientWidth || 720) < 500, names = Object.keys(PARTS), color = cat(names)
  const f = frame(el, { height: 440, margin: { top: 28, left: 42, right: phone ? 62 : 128, bottom: 62 } })
  const x = d3.scalePoint(rows.map((d) => d.stage), [0, f.w]).padding(phone ? 0.25 : 0.2)
  const y = d3.scaleLinear([0, d3.max(rows, (d) => d3.max(Object.values(d.shares))) * 1.09], [f.h, 0])
  const lines = names.map((name) => ({ name, points: rows.map((d) => ({ ...d, name, share: d.shares[name] })) }))
  const change = (l) => 100 * (l.points.at(-1).share - l.points[0].share)

  yAxis(f, y, { label: 'Share of the points an alliance scores', format: fmt.pct })
  f.g.append('g').selectAll('line').data(rows).join('line').attr('x1', (d) => x(d.stage)).attr('x2', (d) => x(d.stage)).attr('y2', f.h).attr('stroke', C.axis)
  f.g.append('g').selectAll('path').data(lines).join('path').attr('fill', 'none').attr('stroke', (l) => color(l.name)).attr('stroke-width', 3)
    .attr('stroke-linejoin', 'round').attr('d', (l) => d3.line((p) => x(p.stage), (p) => y(p.share))(l.points))
  const dots = f.g.append('g').selectAll('circle').data(lines.flatMap((l) => l.points)).join('circle').attr('cx', (p) => x(p.stage)).attr('cy', (p) => y(p.share))
    .attr('r', 6).attr('fill', (p) => color(p.name)).attr('stroke', C.surface).attr('stroke-width', 2)
  f.g.append('g').selectAll('text').data(lines.flatMap((l) => l.points)).join('text').attr('class', 'strong halo').attr('x', (p) => x(p.stage))
    .attr('y', (p) => y(p.share) - 13).attr('text-anchor', 'middle').text((p) => fmt.pct(p.share))

  const ends = f.g.append('g').selectAll('g').data(lines).join('g').attr('transform', (l) => `translate(${x(rows.at(-1).stage) + 16},${y(l.points.at(-1).share)})`)
  ends.append('text').attr('class', 'strong').attr('y', 0).style('font-size', '13px').text((l) => l.name)
  ends.append('text').attr('class', 'soft').attr('y', 15).text((l) => `${fmt.signed(change(l))}${phone ? '' : ' points of share'}`)
  const feet = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${x(d.stage)},${f.h})`)
  feet.append('text').attr('class', 'strong').attr('y', 18).attr('text-anchor', 'middle').text((d) => (phone ? d.stage.replace(' champs', '') : d.stage))
  feet.append('text').attr('class', 'soft').attr('y', 34).attr('text-anchor', 'middle')
    .text((d) => (phone ? fmt.int(d.average) : `${fmt.int(d.average)} points per alliance`))
  if (phone) f.g.append('text').attr('class', 'soft').attr('x', 0).attr('y', f.h + 52).text('Below each name: points per alliance')
  tip(dots, (p) => ({
    title: `${p.stage}: ${p.name}`,
    rows: [['Share', fmt.pct1(p.share), color(p.name)], ['Points per alliance', fmt.one(p.share * p.average)], ['Matches', fmt.int(p.matches)]],
  }))
}

export function takeaway(rows) {
  const first = rows[0], last = rows.at(-1), [up] = d3.sort(Object.keys(PARTS), (n) => -(last.shares[n] - first.shares[n]))
  const times = (n) => (last.shares[n] * last.average) / (first.shares[n] * first.average)
  return `${up} grows from ${fmt.pct(first.shares[up])} of the points in ${first.stage.toLowerCase()} to ${fmt.pct(last.shares[up])} at the ${last.stage.toLowerCase()}. Everything grows, but not equally: ${Object.keys(PARTS).map((n) => `${n.toLowerCase()} ${times(n).toFixed(1)} times`).join(', ')}.`
}
