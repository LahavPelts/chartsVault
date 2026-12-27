import { d3, frame, rampLegend, tip, seq, inkOn, fmt, C } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'

export const meta = {
  id: '2024-17',
  title: 'Are the eight divisions built differently?',
  question: 'Which mix of shooting range and passing do the robots of each championship division have?',
  form: 'Small-multiple heat maps',
  family: 'relationship',
  data: 'pit_1676.csv',
  scope: 'FIRST Championship 2024, all 8 divisions, the 204 teams that answered both questions and at least 10 of the 20 in total',
  shape: '[{ division, n, cells: [{ range, pass, count, share }] }] one row per division',
  read: 'One small table per division. Rows: how far away the robot can score in the speaker. Columns: whether it can pass notes over the stage, both over and under it, or something else (only under it, or no passing). The stronger the colour, the bigger that share of the division’s robots. Teams described themselves before the event, and only the n robots with enough answers count, so one robot moves a share by about 3 to 6 percentage points.',
  adapt: 'Any two questions with a few fixed answers work. Change RANGES and PASSES, and use one panel per event or per week.',
}

const MIN_ANSWERS = 10
const DIVISIONS = {
  '2024arc': 'Archimedes', '2024cur': 'Curie', '2024dal': 'Daly',
  '2024gal': 'Galileo', '2024hop': 'Hopper', '2024joh': 'Johnson', '2024mil': 'Milstein', '2024new': 'Newton',
}
const RANGES = { entire_wing: 'far', up_to_podium: 'middle', subwoofer: 'close' }
const PASSES = { over_stage: 'over', both: 'both', other: 'other' }   // other: only under the stage, or no passing
const passOf = (r) => (r.passing in PASSES ? r.passing : 'other')

export function prepare({ pit_1676 }) {
  const known = pit_1676.filter((r) => r.answers_given >= MIN_ANSWERS && r.speaker_range && r.passing)
  const rows = [...groupBy(known, 'event')].map(([event, g]) => ({
    division: DIVISIONS[event], n: g.length,
    cells: Object.entries(RANGES).flatMap(([range, rangeName]) => Object.entries(PASSES).map(([pass, passName]) => {
      const count = g.filter((r) => r.speaker_range === range && passOf(r) === pass).length
      return { range: rangeName, pass: passName, count, share: count / g.length }
    })),
  }))
  return sortBy(rows, 'division')
}

export function draw(el, rows) {
  const W = el.clientWidth || 720, across = W < 500 ? 2 : 4, gap = 14, down = Math.ceil(rows.length / across), rowH = 174
  const f = frame(el, { height: down * rowH + 12, margin: { top: 4, left: 46, right: 2, bottom: 16 } })
  const panelW = (f.w - gap * (across - 1)) / across
  const x = d3.scaleBand(Object.values(PASSES), [0, panelW]).padding(0.03), y = d3.scaleBand(Object.values(RANGES), [0, 114]).padding(0.03)
  const color = seq([0, d3.max(rows, (d) => d3.max(d.cells, (c) => c.share))])

  rampLegend(f, color, { label: W < 500 ? 'Share of robots' : 'Share of the division’s robots', format: fmt.pct })
  const panels = f.g.append('g').selectAll('g').data(rows).join('g')
    .attr('transform', (d, i) => `translate(${(i % across) * (panelW + gap)},${Math.floor(i / across) * rowH})`)
  panels.append('text').attr('class', 'strong').attr('y', 11).style('font-size', '12px').text((d) => d.division)
  panels.append('text').attr('class', 'soft').attr('x', panelW).attr('y', 11).attr('text-anchor', 'end').text((d) => `n = ${d.n}`)
  const cells = panels.append('g').attr('transform', 'translate(0,20)').selectAll('g').data((d) => d.cells.map((c) => ({ ...c, division: d.division, n: d.n }))).join('g')
  const marks = cells.append('rect').attr('x', (c) => x(c.pass)).attr('y', (c) => y(c.range)).attr('width', x.bandwidth()).attr('height', y.bandwidth()).attr('rx', 2)
    .attr('fill', (c) => (c.count ? color(c.share) : C.faint))
  cells.append('text').attr('x', (c) => x(c.pass) + x.bandwidth() / 2).attr('y', (c) => y(c.range) + y.bandwidth() / 2 + 4).attr('text-anchor', 'middle')
    .style('pointer-events', 'none').style('fill', (c) => inkOn(c.count ? color(c.share) : C.faint)).text((c) => (c.count ? fmt.pct(c.share) : ''))
  panels.append('g').selectAll('text').data(Object.values(PASSES)).join('text').attr('class', 'soft')
    .attr('x', (p) => x(p) + x.bandwidth() / 2).attr('y', 149).attr('text-anchor', 'middle').text((p) => p)
  const side = panels.filter((d, i) => i % across === 0)
  side.append('g').selectAll('text').data(Object.values(RANGES)).join('text').attr('class', 'soft')
    .attr('x', -8).attr('y', (r) => 20 + y(r) + y.bandwidth() / 2 + 4).attr('text-anchor', 'end').text((r) => r)
  f.g.append('text').attr('class', 'axis-label').attr('x', f.w).attr('y', f.h + 12).attr('text-anchor', 'end')
    .text(W < 500 ? 'Rows: range. Columns: passing over the stage' : 'Rows: speaker range. Columns: how it passes notes past the stage')
  tip(marks, (c) => ({ title: c.division, rows: [['Speaker range', c.range], ['Passing', c.pass], ['Robots', `${c.count} of ${c.n}`]] }))
}

export function takeaway(rows) {
  const far = rows.map((d) => ({ division: d.division, n: d.n, share: d3.sum(d.cells.filter((c) => c.range === 'far'), (c) => c.share) })).sort((a, b) => b.share - a.share)
  const [main, robots] = d3.greatest(d3.rollups(rows.flatMap((d) => d.cells), (g) => d3.sum(g, (c) => c.count), (c) => `${c.range} range, passing ${c.pass}`), (m) => m[1])
  const same = rows.filter((d) => d3.max(d.cells, (c) => c.count) === d.cells.find((c) => `${c.range} range, passing ${c.pass}` === main).count).length
  const say = (d) => `${fmt.pct(d.share)} of ${d.n} robots in ${d.division}`
  return `Not much: the same build leads, or ties for the lead, in ${same} of ${rows.length} divisions: ${main} the stage (${robots} of ${d3.sum(rows, (d) => d.n)} robots). Far range goes from ${say(far.at(-1))} to ${say(far[0])}, but with so few robots part of that gap is luck.`
}
