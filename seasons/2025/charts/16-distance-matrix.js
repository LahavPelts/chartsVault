import { d3, frame, rampLegend, seq, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, top } from '../../../lib/data.js'
import { mean, cluster } from '../../../lib/stats.js'

export const meta = {
  id: '2025-16',
  title: 'Are there clear types of robots?',
  question: 'Do the best robots fall into groups that score their points in the same way?',
  form: 'Distance matrix',
  family: 'relationship',
  data: ['scouting_spartronics.csv', 'teams.csv'],
  scope: 'Pacific Northwest district championship 2025, the 18 highest-rated robots, scouted in qualification matches 1 to 85',
  shape: '[{ a, b, typeA, typeB, value, partsA, partsB }] one row per pair of robots, in the order of the matrix',
  read: 'Every square compares two robots. A strong colour means they earn their points in the same way, a weak one means they do not. The number behind it adds up how many points per match they differ on each action, so two robots with the same total can still be far apart. The outlined blocks hold robots of one type.',
  adapt: 'List next season’s actions in PARTS with their points, and write your own rule in typeOf().',
}

const EVENT = '2025pncmp', SHOW = 18
const n = (v) => v ?? 0   // on this form an empty count means the scout saw none
const PARTS = {
  'Auto coral': (r) => 3 * n(r.auto_coral_l1) + 4 * n(r.auto_coral_l2) + 6 * n(r.auto_coral_l3) + 7 * n(r.auto_coral_l4),
  'Coral L1': (r) => 2 * n(r.tele_coral_l1),
  'Coral L2': (r) => 3 * n(r.tele_coral_l2),
  'Coral L3': (r) => 4 * n(r.tele_coral_l3),
  'Coral L4': (r) => 5 * n(r.tele_coral_l4),
  'Algae': (r) => 6 * n(r.tele_algae_processor) + 4 * n(r.tele_algae_net),
  'Climb': (r) => (r.climb === null ? null : { deep: 12, shallow: 6 }[r.climb] ?? 0),
}
const TYPES = ['Climb and algae', 'Climb, few algae', 'Rarely climb']
const typeOf = (p) => (p.Climb < 6 ? TYPES[2] : p.Algae >= 8 ? TYPES[0] : TYPES[1])

export function prepare({ scouting_spartronics, teams }) {
  const best = new Map(top(teams.filter((t) => t.event === EVENT), SHOW, 'epa').map((t) => [t.team, t.name]))
  const sheets = scouting_spartronics.filter((r) => r.event === EVENT && r.on_field !== 0 && best.has(r.team))
  const robots = [...groupBy(sheets, 'team')].map(([team, g]) => {
    const matches = [...groupBy(g, 'match').values()]   // two scouts on one robot count as one match
    const parts = Object.fromEntries(Object.entries(PARTS).map(([name, f]) => [name, mean(matches.map((m) => mean(m.map(f))))]))
    return { team, name: best.get(team), parts, type: typeOf(parts) }
  })
  const order = TYPES.flatMap((type) => { const g = robots.filter((d) => d.type === type); return g.length ? cluster(g.map((d) => Object.values(d.parts))).items.map((i) => g[i]) : [] })
  return order.flatMap((a) => order.map((b) => ({
    a: a.team, b: b.team, typeA: a.type, typeB: b.type, partsA: a.parts, partsB: b.parts,
    value: d3.sum(Object.keys(PARTS), (p) => Math.abs(a.parts[p] - b.parts[p])),
  })))
}

export function draw(el, rows) {
  const names = [...new Set(rows.map((d) => d.a))], narrow = (el.clientWidth || 720) < 560, W = el.clientWidth || 720
  const size = Math.min(W - (narrow ? 58 : 250), 500),
    f = frame(el, { height: size + (narrow ? 82 : 32), margin: { top: 6, left: 40, right: narrow ? 18 : 210, bottom: 0 } })
  const s = d3.scaleBand(names, [0, size]), max = d3.max(rows, (d) => d.value), gap = narrow ? 1 : 2, color = seq([0, max]), fill = (d) => color(max - d.value)

  rampLegend(f, { domain: () => [max, 0], range: () => color.range() }, { label: 'Points apart per match', format: fmt.int })
  f.g.append('g').selectAll('text').data(names).join('text').attr('x', -7).attr('y', (d) => s(d) + s.bandwidth() / 2 + 4).attr('text-anchor', 'end').text(String)
  if (!narrow) f.g.append('g').selectAll('text').data(names).join('text').attr('x', (d) => s(d) + s.bandwidth() / 2).attr('y', size + 15).attr('text-anchor', 'middle')
    .style('font-size', '10px').text(String)
  const cells = f.g.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => s(d.b) + gap / 2).attr('y', (d) => s(d.a) + gap / 2)
    .attr('width', s.bandwidth() - gap).attr('height', s.bandwidth() - gap).attr('fill', (d) => (d.a === d.b ? C.faint : fill(d)))
  tip(cells.filter((d) => d.a !== d.b), (d) => ({ title: `${d.a} and ${d.b} differ by ${fmt.int(d.value)} points`, rows: Object.keys(d.partsA).map((p) => [p, `${fmt.one(d.partsA[p])} / ${fmt.one(d.partsB[p])}`]) }))

  const blocks = TYPES.map((type) => {
    const g = names.filter((t) => rows.find((d) => d.a === t).typeA === type), pairs = rows.filter((d) => d.a !== d.b && d.typeA === type && d.typeB === type)
    return { type, n: g.length, from: s(g[0]), side: g.length * s.bandwidth(), inside: mean(pairs.map((d) => d.value)) }
  }).filter((b) => b.n)
  f.g.append('g').selectAll('rect').data(blocks).join('rect').attr('x', (b) => b.from).attr('y', (b) => b.from).attr('width', (b) => b.side)
    .attr('height', (b) => b.side).attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 2).style('pointer-events', 'none')
  const side = f.g.append('g').selectAll('g').data(blocks).join('g')
  side.append('path').attr('d', (b) => `M${size + 5},${b.from + 2}h5v${b.side - 4}h-5`).attr('fill', 'none').attr('stroke', C.ink2)
  const words = (b) => (b.n > 1 ? `differ by ${fmt.int(b.inside)} points on average` : 'only one robot')
  if (narrow) {
    side.append('text').attr('class', 'strong').attr('x', 0).attr('y', (b, i) => size + 24 + i * 19).text((b) => `${b.type} (${b.n})`)
    side.append('text').attr('class', 'soft').attr('x', size).attr('y', (b, i) => size + 24 + i * 19).attr('text-anchor', 'end').text(words)
  } else {
    side.append('text').attr('class', 'strong').attr('x', size + 18).attr('y', (b) => b.from + b.side / 2 - 3).text((b) => `${b.type}: ${b.n} robots`)
    side.append('text').attr('class', 'soft').attr('x', size + 18).attr('y', (b) => b.from + b.side / 2 + 12).text(words)
  }
}

export function takeaway(rows) {
  const pairs = rows.filter((d) => d.a < d.b), inside = mean(pairs.filter((d) => d.typeA === d.typeB).map((d) => d.value)),
    between = mean(pairs.filter((d) => d.typeA !== d.typeB).map((d) => d.value))
  const alike = d3.least(pairs, (d) => d.value), ratio = between / inside
  return `${ratio > 1.8 ? 'Yes' : 'Only loosely'}: two robots of the same type differ by ${fmt.int(inside)} points a match, two of different types by ${fmt.int(between)}. The most alike pair is ${alike.a} and ${alike.b}, just ${fmt.int(alike.value)} points apart.`
}
