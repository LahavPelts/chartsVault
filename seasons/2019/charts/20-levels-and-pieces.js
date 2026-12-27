import { d3, frame, rampLegend, bar, tip, seq, inkOn, roomFor, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2019-20',
  title: 'Where do pieces end up?',
  question: 'Which targets are used in the sandstorm, and which later in the match?',
  form: 'Heat map with margin bars',
  family: 'composition',
  data: 'cycles_4611_ohcl.csv',
  scope: 'Buckeye Regional 2019, every piece placed by a robot in 90 qualification matches',
  shape: '[{ target, phase, piece, count }] one row per target, phase and piece',
  read: 'Each box counts the pieces placed on one target (row) in one part of the match (column); a stronger colour means more. The bars on the edges are the totals of the rows and columns. The sandstorm is the first 15 seconds, when the drivers could not see the field. The front bays of the cargo ship start with cargo already inside, so nobody puts cargo there early. Cargo that was in the ship before the match is not counted. Counted by scouts.',
  adapt: 'Change TARGETS and COLUMNS to your own places, pieces and match phases. Works for any two lists that make a table of counts.',
}

const TARGETS = {
  'High rocket': (r) => r.level === 'high',
  'Middle rocket': (r) => r.level === 'mid',
  'Low rocket': (r) => r.level === 'low',
  'Ship side bays': (r) => r.bay_area === 'side',
  'Ship front bays': (r) => r.bay_area === 'front',
}
const COLUMNS = [['sandstorm', 'hatch'], ['sandstorm', 'cargo'], ['teleop', 'hatch'], ['teleop', 'cargo']]
const PHASE = { sandstorm: 'Sandstorm', teleop: 'Rest of the match' }, PIECE = { hatch: 'Hatch panels', cargo: 'Cargo' }

export function prepare({ cycles_4611_ohcl }) {
  return Object.entries(TARGETS).flatMap(([target, test]) => COLUMNS.map(([phase, piece]) => (
    { target, phase: PHASE[phase], piece: PIECE[piece], count: cycles_4611_ohcl.filter((r) => test(r) && r.phase === phase && r.piece === piece).length })))
}

export function draw(el, rows) {
  const key = (d) => `${d.phase}|${d.piece}`, targets = [...new Set(rows.map((d) => d.target))], columns = [...new Set(rows.map(key))], all = d3.sum(rows, (d) => d.count), narrow = el.clientWidth < 500
  const f = frame(el, { height: 450, margin: { top: 88, left: roomFor(targets) + 2, right: narrow ? 74 : 150, bottom: 44 } })
  const x = d3.scaleBand(columns, [0, f.w]).paddingInner(0.03), y = d3.scaleBand(targets, [0, f.h]).paddingInner(0.04), color = seq([0, d3.max(rows, (d) => d.count)])
  const row = d3.rollup(rows, (v) => d3.sum(v, (d) => d.count), (d) => d.target), column = d3.rollup(rows, (v) => d3.sum(v, (d) => d.count), key)
  const across = d3.scaleLinear([0, d3.max(row.values())], [0, f.margin.right - 46]), up = d3.scaleLinear([0, d3.max(column.values())], [0, 60]), midX = (k) => x(k) + x.bandwidth() / 2, midY = (t) => y(t) + y.bandwidth() / 2
  rampLegend(f, color, { label: 'Pieces placed', format: fmt.int })

  const cells = f.g.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(key(d))).attr('y', (d) => y(d.target)).attr('width', x.bandwidth()).attr('height', y.bandwidth()).attr('rx', 2).attr('fill', (d) => (d.count ? color(d.count) : C.faint))
  f.g.append('g').style('pointer-events', 'none').selectAll('text').data(rows).join('text').attr('x', (d) => midX(key(d))).attr('y', (d) => midY(d.target) + 5).attr('text-anchor', 'middle').style('font-size', '14px')
    .style('fill', (d) => (d.count ? inkOn(color(d.count)) : C.ink2)).text((d) => d.count)

  const wide = Math.min(24, x.bandwidth() * 0.5), tops = f.g.append('g').selectAll('path').data(columns).join('path').attr('d', (k) => bar(midX(k) - wide / 2, -6 - up(column.get(k)), wide, up(column.get(k)), 'up')).attr('fill', C.muted)
  const sides = f.g.append('g').selectAll('path').data(targets).join('path').attr('d', (t) => bar(f.w + 6, midY(t) - 12, across(row.get(t)), 24)).attr('fill', C.muted)
  f.g.append('g').selectAll('text').data(columns).join('text').attr('class', 'strong').attr('x', midX).attr('y', (k) => -11 - up(column.get(k))).attr('text-anchor', 'middle').text((k) => fmt.int(column.get(k)))
  f.g.append('g').selectAll('text').data(targets).join('text').attr('class', 'strong').attr('x', (t) => f.w + 11 + across(row.get(t))).attr('y', (t) => midY(t) + 4).text((t) => fmt.int(row.get(t)))

  f.g.append('g').selectAll('text').data(targets).join('text').attr('x', -10).attr('y', (t) => midY(t) + 4).attr('text-anchor', 'end').text((t) => t)
  f.g.append('g').selectAll('text').data(columns).join('text').attr('x', midX).attr('y', f.h + 17).attr('text-anchor', 'middle').text((k) => (narrow ? k.split('|')[1].replace('Hatch panels', 'Panels') : k.split('|')[1]))
  const phase = f.g.append('g').selectAll('g').data(d3.groups(columns, (k) => k.split('|')[0])).join('g')
  phase.append('text').attr('class', 'strong').attr('x', ([, k]) => (midX(k[0]) + midX(k.at(-1))) / 2).attr('y', f.h + 35).attr('text-anchor', 'middle').text(([name]) => name)
  tip(cells, (d) => ({ title: `${d.target}, ${d.piece.toLowerCase()}`, rows: [[d.phase, fmt.int(d.count)], ['Share of all pieces', fmt.pct1(d.count / all)]] }))
  tip(sides, (t) => ({ title: t, rows: [['Pieces', fmt.int(row.get(t))], ['Share of all pieces', fmt.pct(row.get(t) / all)]] }))
  tip(tops, (k) => ({ title: k.replace('|', ', ').toLowerCase().replace(/^./, (c) => c.toUpperCase()), rows: [['Pieces', fmt.int(column.get(k))], ['Share of all pieces', fmt.pct(column.get(k) / all)]] }))
}

export function takeaway(rows) {
  const total = (test) => d3.sum(rows.filter(test), (d) => d.count), all = total(() => true), most = d3.greatest(rows, (d) => d.count), early = rows[0].phase, first = d3.greatest(rows.filter((d) => d.phase === early), (d) => d.count)
  return `One box holds ${fmt.pct(most.count / all)} of all pieces: ${most.piece.toLowerCase()} in the ${most.target.toLowerCase()}. The first 15 seconds look different: the first choice there is ${first.piece.toLowerCase()} in the ${first.target.toLowerCase()}, ${first.count} of ${total((d) => d.phase === early)} pieces.`
}
