import { d3, frame, tip, spread, C, fmt } from '../../../lib/vault.js'
import { groupBy, rank } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2019-07',
  title: 'Which strong robot did the ranking hide?',
  question: 'Do the official ranking, two calculated ratings and our own scouting put the robots in the same order?',
  form: 'Rank comparison lines',
  family: 'ranking',
  data: ['teams.csv', 'scouting_4611_ohcl.csv'],
  scope: 'Buckeye Regional 2019, all 60 robots, 90 qualification matches',
  shape: '[{ team, name, ranks: { \'Official ranking\': 1, OPR: 11, ... } }] one row per robot, in the official order',
  read: 'Every line is one robot and place 1 is at the top. Flat lines mean the lists agree. The official ranking counts wins and bonus points of the whole alliance. OPR and EPA are ratings calculated from alliance scores: how many points a robot adds to its alliance. Scouted points are what people saw the robot score itself. The orange robot climbs most from the official ranking to the scouting.',
  adapt: 'Put any lists of the same robots in LISTS, for example your pick list and a friend’s. The order of the columns is up to you.',
}

const EVENT = '2019ohcl', NAMED = 5
const HATCH = 2, CARGO = 3, CLIMB = [0, 3, 6, 12], LEAVE = 3
const placed = (r, piece) => d3.sum(Object.keys(r).filter((k) => /^(ss|tele)_/.test(k) && k.includes(piece)), (k) => r[k])
const scouted = (g) => mean(g.map((r) => HATCH * placed(r, 'hatch') + CARGO * placed(r, 'cargo') + (r.crossed_line ? LEAVE * r.start_level : 0))) + mean(g.map((r) => (r.showed_up ? CLIMB[r.climb_level] : 0)))
const LISTS = { 'Official ranking': (t) => -t.rank, 'OPR': (t) => t.opr, 'EPA': (t) => t.epa, 'Scouted points': (t) => t.scouted }   // more is better

export function prepare({ teams, scouting_4611_ohcl }) {
  const reports = groupBy(scouting_4611_ohcl, 'team')
  const robots = teams.filter((t) => t.event === EVENT).map((t) => ({ ...t, scouted: scouted(reports.get(t.team)) }))
  const place = Object.fromEntries(Object.entries(LISTS).map(([list, value]) => [list, new Map(rank(robots, value).map((t) => [t.team, t.rank]))]))
  return robots.map((t) => ({ team: t.team, name: t.name, ranks: Object.fromEntries(Object.keys(LISTS).map((list) => [list, place[list].get(t.team)])) }))
    .sort((a, b) => a.ranks['Official ranking'] - b.ranks['Official ranking'])
}

const ends = (d) => { const r = Object.values(d.ranks); return [r[0], r.at(-1)] }
const hidden = (rows) => d3.greatest(rows, (d) => ends(d)[0] - ends(d)[1])

export function draw(el, rows) {
  const lists = Object.keys(rows[0].ranks), star = hidden(rows), narrow = el.clientWidth < 500
  const f = frame(el, { height: 600, margin: { top: 34, left: 66, right: 66, bottom: 12 } })
  const x = d3.scalePoint(lists, [0, f.w]), y = d3.scaleLinear([1, rows.length], [0, f.h])
  const path = (d) => d3.line((l) => x(l), (l) => y(d.ranks[l])).curve(d3.curveBumpX)(lists)

  f.g.append('g').selectAll('line').data(lists).join('line').attr('x1', x).attr('x2', x).attr('y1', -4).attr('y2', f.h + 4).attr('stroke', C.axis)
  f.g.append('g').selectAll('text').data(lists).join('text').attr('class', 'strong').attr('x', x).attr('y', -18)
    .attr('text-anchor', 'middle').text((l) => (narrow ? l.split(' ')[0] : l))
  f.g.append('g').selectAll('path').data(rows).join('path').attr('d', path).attr('fill', 'none').attr('stroke', C.muted).attr('stroke-width', 1.2)
    .attr('opacity', (d) => (ends(d).some((r) => r <= NAMED) ? 1 : 0.5))
  f.g.append('path').attr('d', path(star)).attr('fill', 'none').attr('stroke', C.s2).attr('stroke-width', 3.5)

  const dots = f.g.append('g').selectAll('circle').data(rows.flatMap((d) => lists.map((list) => ({ ...d, list, place: d.ranks[list] })))).join('circle')
    .attr('cx', (d) => x(d.list)).attr('cy', (d) => y(d.place)).attr('r', (d) => (d.team === star.team ? 6 : 4))
      .attr('fill', (d) => (d.team === star.team ? C.s2 : C.axis)).attr('stroke', C.surface).attr('stroke-width', 1)
  tip(dots, (d) => ({ title: `${d.team} ${d.name}`, rows: lists.map((l) => [l, fmt.nth(d.ranks[l])]) }))

  for (const [side, i, anchor] of [[-1, 0, 'end'], [1, lists.length - 1, 'start']]) {
    const named = rows.filter((d) => d === star || d.ranks[lists[i]] <= NAMED), place = (d) => d.ranks[lists[i]]
    f.g.append('g').selectAll('text').data(spread(named, { pos: (d) => y(place(d)), gap: 13, min: -4 })).join('text').attr('class', (d) => (d.team === star.team ? 'strong' : ''))
      .attr('x', x(lists[i]) + side * 11).attr('y', (d) => d.at + 4).attr('text-anchor', anchor).text((d) => `${fmt.nth(place(d))}  ${d.team}`)
  }
}

export function takeaway(rows) {
  const star = hidden(rows), [from, to] = ends(star), lists = Object.keys(star.ranks)
  const best = rows.filter((d) => ends(d)[0] <= 10), shared = best.filter((d) => ends(d)[1] <= 10).length
  return `${star.team} was ${fmt.nth(from)} in the official ranking but ${fmt.nth(to)} in scouted points. ${lists.slice(1, -1).map((l) => `${l} put it ${fmt.nth(star.ranks[l])}`).join(' and ')}. The official and scouted lists share ${shared} of their top 10.`
}
