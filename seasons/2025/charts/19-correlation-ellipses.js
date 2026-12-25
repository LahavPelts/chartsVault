import { d3, frame, diverge, rampLegend, roomFor, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { mean, correlation } from '../../../lib/stats.js'

export const meta = {
  id: '2025-19',
  title: 'Which skills go together?',
  question: 'If a robot is good at one thing, what else is it probably good at?',
  form: 'Correlation ellipses',
  family: 'relationship',
  data: 'scouting_spartronics.csv',
  scope: 'Pacific Northwest district championship 2025, 50 robots, scouted in qualification matches 1 to 85',
  shape: '[{ a, b, r, robots }] one row per pair of skills',
  read: 'Every ellipse compares two skills over all robots. A thin ellipse is a strong link, a circle is no link. Leaning right: robots good at one are good at the other. Leaning left: good at one means less of the other. The numbers are the correlation, from −1 to +1. With 50 robots, anything between −0.28 and +0.28 can be luck. A link does not prove that one skill causes the other.',
  adapt: 'List the averages you scout in SKILLS. Six to ten skills fit well, and 20 robots or more make the numbers steadier.',
}

const EVENT = '2025pncmp'
const none = (column) => (r) => r[column] ?? 0   // on this form an empty count means the scout saw none
const SKILLS = {
  'Auto coral': (r) => r.auto_coral,
  'Coral L2': none('tele_coral_l2'),
  'Coral L3': none('tele_coral_l3'),
  'Coral L4': none('tele_coral_l4'),
  'Coral L1': none('tele_coral_l1'),
  'Deep climb': (r) => (r.climb === null ? null : +(r.climb === 'deep')),
  'Net algae': none('tele_algae_net'),
  'Processor': none('tele_algae_processor'),
  'Defence': (r) => (r.defense === null ? null : +(r.defense !== 'none')),
}

export function prepare({ scouting_spartronics }) {
  const sheets = scouting_spartronics.filter((r) => r.event === EVENT && r.on_field !== 0), names = Object.keys(SKILLS)
  const robots = [...groupBy(sheets, 'team').values()].map((g) => {
    const matches = [...groupBy(g, 'match').values()]   // two scouts on one robot count as one match
    return names.map((name) => mean(matches.map((m) => mean(m.map(SKILLS[name])))))
  })
  const column = (name) => robots.map((r) => r[names.indexOf(name)])
  return d3.cross(names, names).filter(([a, b]) => names.indexOf(a) < names.indexOf(b))
    .map(([a, b]) => ({ a, b, r: correlation(column(a), column(b)), robots: robots.length }))
}

const text = (r, digits = 2) => fmt.signed(+r.toFixed(digits), digits)

export function draw(el, rows) {
  const names = [...new Set(rows.flatMap((d) => [d.a, d.b]))], W = el.clientWidth || 720, narrow = W < 560, left = roomFor(names) + (narrow ? 14 : 4)
  const cell = Math.min((W - left - 6) / names.length, 58), side = cell * names.length, edge = Math.max(left, (W - side + left - 40) / 2)
  const f = frame(el, { height: side + 30, margin: { top: 24, left: edge, right: 0, bottom: 6 } }), s = d3.scaleBand(names, [0, side]), color = diverge([-1, 0, 1]),
    R = cell * 0.31
  const mid = (name) => s(name) + cell / 2

  rampLegend(f, color, { label: 'Correlation', format: (v) => fmt.signed(v, 0) })
  f.g.append('g').attr('stroke', C.grid).selectAll('path').data(d3.range(names.length + 1)).join('path').attr('d', (i) => `M0,${i * cell}H${side}M${i * cell},0V${side}`)
  f.g.append('g').selectAll('rect').data(names).join('rect').attr('x', s).attr('y', s).attr('width', cell).attr('height', cell).attr('fill', C.faint)
  f.g.append('g').selectAll('text').data(names).join('text').attr('x', -8).attr('y', (d) => mid(d) + 4).attr('text-anchor', 'end')
    .text((d, i) => (narrow ? `${i + 1}. ${d}` : d))
  f.g.append('g').selectAll('text').data(names).join('text').attr('x', mid).attr('y', -8).attr('text-anchor', 'middle').text((d, i) => (narrow ? i + 1 : d))

  // upper right: the ellipse of a bell-shaped cloud with this correlation
  const pairs = f.g.append('g').selectAll('g').data(rows).join('g')
  pairs.append('rect').attr('x', (d) => s(d.b) + 1).attr('y', (d) => s(d.a) + 1).attr('width', cell - 2).attr('height', cell - 2).attr('fill', C.surface)
  pairs.append('ellipse').attr('transform', (d) => `translate(${mid(d.b)},${mid(d.a)}) rotate(-45)`).attr('rx', (d) => R * Math.sqrt(1 + d.r))
    .attr('ry', (d) => R * Math.sqrt(1 - d.r)).attr('fill', (d) => color(d.r)).attr('stroke', C.ink2)
  tip(pairs, (d) => ({
    title: `${d.a} and ${d.b}`,
    rows: [['Correlation', text(d.r)], ['Meaning', Math.abs(d.r) < 0.2 ? 'almost no link' : `${Math.abs(d.r) >= 0.5 ? 'strong' : 'some'}, ${d.r > 0 ? 'they go together' : 'one or the other'}`]],
  }))
  f.g.append('g').selectAll('text').data(rows).join('text').attr('x', (d) => mid(d.a)).attr('y', (d) => mid(d.b) + 4).attr('text-anchor', 'middle')
    .attr('class', (d) => (Math.abs(d.r) >= 0.5 ? 'strong' : 'soft')).style('font-size', narrow ? '10px' : '12px').text((d) => text(d.r, narrow ? 1 : 2))
}

export function takeaway(rows) {
  const best = d3.greatest(rows, (d) => d.r), worst = d3.least(rows, (d) => d.r), [free] = d3.sort(rows, (d) => Math.abs(d.r))
  return `${best.a} and ${best.b} go together most (${text(best.r)}). ${worst.a} and ${worst.b} pull apart most (${text(worst.r)}): robots tend to do one or the other. ${free.a} and ${free.b} have no link (${text(free.r)}).`
}
