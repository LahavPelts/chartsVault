import { d3, frame, xAxis, yAxis, crosshair, legend, C, fmt } from '../../../lib/vault.js'
import { countBy } from '../../../lib/data.js'

export const meta = {
  id: '2024-09',
  title: 'Do stronger scorers also climb more?',
  question: 'How does the end of the match change with the number of notes a robot scored before it?',
  form: 'Conditional density plot',
  family: 'relationship',
  data: 'scouting_wildstang.csv',
  scope: 'Newton division 2024, all 75 robots in every scouted qualification match, scouted by people',
  shape: '[{ notes, matches, shares: { climbed: 0.4, ... } }] one row per half note along the axis',
  read: 'Pick a number of notes on the axis and look straight up: the height of each colour is the share of robots that ended the match that way. The four shares always add up to 100%. The grey bars at the bottom count the matches behind each part; every robot counts once per match. Robots that broke down are left out. The curves are smoothed, so each point also uses its neighbours.',
  adapt: 'Works for any outcome with a few possible answers and any number on the axis. Change ENDINGS and the notes column, and keep to one event: mixing strong and weak events bends the curves.',
}

const EVENT = '2024new'
const ENDINGS = { climbed: 'Climbed', failed_climb: 'Tried and failed', parked: 'Parked', no_attempt: 'Did not try' }
const COLORS = { climbed: C.s1, failed_climb: C.s2, parked: C.s4, no_attempt: C.muted }
const SMOOTH = 1.3   // in notes: how far a match counts to the left and right
const LEAST = 10     // stop the axis where fewer matches had this many notes

export function prepare({ scouting_wildstang }) {
  const runs = scouting_wildstang.filter((r) => r.event === EVENT && !r.set_aside_by_team && !r.broke_down).map((r) => ({ notes: r.tele_speaker_made + r.tele_amp_made, ending: r.endgame }))
  const matches = countBy(runs, 'notes'), end = d3.range(1, 30).find((n) => (matches[n] ?? 0) < LEAST) - 1
  return d3.range(0, end + 0.25, 0.5).map((notes) => {
    const weight = d3.rollup(runs, (g) => d3.sum(g, (r) => Math.exp(-0.5 * ((r.notes - notes) / SMOOTH) ** 2)), (r) => r.ending), total = d3.sum(weight.values())
    return { notes, matches: Number.isInteger(notes) ? matches[notes] : null, shares: Object.fromEntries(Object.keys(ENDINGS).map((k) => [k, (weight.get(k) ?? 0) / total])) }
  })
}

export function draw(el, rows) {
  const COUNT = 46, f = frame(el, { height: 440, margin: { top: 10, left: 44, right: 14, bottom: 42 + COUNT + 10 } }), keys = Object.keys(ENDINGS)
  const x = d3.scaleLinear(d3.extent(rows, (d) => d.notes), [0, f.w]), y = d3.scaleLinear([0, 1], [f.h, 0])
  const layers = d3.stack().keys(keys).value((d, k) => d.shares[k])(rows)

  legend(f, keys.map((k) => ({ label: ENDINGS[k], color: COLORS[k] })))
  f.g.append('g').selectAll('path').data(layers).join('path').attr('fill', (l) => COLORS[l.key]).attr('stroke', C.surface).attr('stroke-width', 1.5)
    .attr('d', d3.area((p) => x(p.data.notes), (p) => y(p[0]), (p) => y(p[1])).curve(d3.curveMonotoneX))
  yAxis(f, y, { format: d3.format('.0%'), grid: false, ticks: 5 })
  // each label sits below the lowest point of the line above it
  const near = Math.ceil((100 / f.w) * rows.length), ends = [rows.slice(0, near), rows.slice(-near)].map((part, i) => ({ share: part.at(-i).shares.climbed, top: d3.min(part, (d) => d.shares.climbed) }))
  f.g.append('g').selectAll('text').data(ends).join('text').attr('class', 'strong').attr('x', (d, i) => (i ? f.w - 8 : 8)).attr('text-anchor', (d, i) => (i ? 'end' : 'start'))
    .attr('y', (d) => y(d.top) + 20).style('font-size', '13px').style('fill', 'var(--on-light)').text((d) => `${fmt.pct(d.share)} climbed`)

  const counts = rows.filter((d) => d.matches !== null), h = d3.scaleLinear([0, d3.max(counts, (d) => d.matches)], [0, COUNT]), base = f.h + 10 + COUNT, w = 8
  f.g.append('g').selectAll('rect').data(counts).join('rect').attr('fill', C.muted).attr('height', (d) => h(d.matches)).attr('y', (d) => base - h(d.matches))
    .attr('x', (d) => Math.min(f.w - w, Math.max(0, x(d.notes) - w / 2))).attr('width', w)
  f.g.append('text').attr('class', 'soft').attr('x', f.w).attr('y', f.h + 24).attr('text-anchor', 'end').text('How many matches')
  xAxis(f, x, { label: 'Notes scored by the robot while driving', at: base, format: d3.format('d') })
  crosshair(f, { xs: rows.map((d) => d.notes), x }, (n, i) => ({ title: `Around ${fmt.auto(n)} notes`, rows: keys.map((k) => [ENDINGS[k], fmt.pct(rows[i].shares[k]), COLORS[k]]).reverse() }))
}

export function takeaway(rows) {
  const first = rows[0], last = rows.at(-1), [low, high] = d3.extent(rows.filter((d) => d.notes >= 4 && d.notes <= 12), (d) => d.shares.climbed)
  return `The smoothed climb rate is ${fmt.pct(first.shares.climbed)} near zero notes and ${fmt.pct(last.shares.climbed)} near ${last.notes} notes. For most scorers, from 4 to 12 notes, it only moves between ${fmt.pct(low)} and ${fmt.pct(high)}, so check climbing separately.`
}
