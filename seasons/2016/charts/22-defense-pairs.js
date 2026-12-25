import { d3, frame, tip, C, inkOn, fmt } from '../../../lib/vault.js'
import { uniqueBy } from '../../../lib/data.js'

export const meta = {
  id: '2016-22',
  title: 'Which defenses end up on the field together?',
  question: 'If we see one defense, which others should we expect beside it?',
  form: 'Balloon plot',
  family: 'relationship',
  data: 'scouting_citrus1678.csv',
  scope: 'Central Valley, Sacramento, Silicon Valley and Hopper 2016, 373 qualification matches',
  shape: '[{ a, b, together, lineups }] one row per pair of defenses',
  read: 'Go down from one name and left from another: the circle where they meet shows how often both stood in the same line-up of defenses. A bigger circle means more often. Scouts wrote down the line-ups. Each line-up takes one defense from each of the four groups, so the two defenses inside a group never meet.',
  adapt: 'Counts any two things that can appear together: game pieces in one auto, partners in one alliance, words in notes.',
}

// each group of two shares one place on the field, so a line-up has one of each group (plus the Low Bar, which is always there)
const DEFENSES = { rock_wall: 'Rock Wall', rough_terrain: 'Rough Terrain', sally_port: 'Sally Port', drawbridge: 'Drawbridge', cheval_de_frise: 'Cheval de Frise', portcullis: 'Portcullis', ramparts: 'Ramparts', moat: 'Moat' }
const SLOTS = ['defense_2', 'defense_3', 'defense_4', 'defense_5']

export function prepare({ scouting_citrus1678 }) {
  // three scouts wrote down the same line-up, so count it once
  const lineups = uniqueBy(scouting_citrus1678, (r) => `${r.event} ${r.match} ${r.alliance}`).map((r) => SLOTS.map((s) => r[s]))
  const keys = Object.keys(DEFENSES)
  return keys.flatMap((b, i) => keys.slice(0, i).map((a) => ({
    a: DEFENSES[a], b: DEFENSES[b], together: lineups.filter((l) => l.includes(a) && l.includes(b)).length, lineups: lineups.length,
  })))
}

export function draw(el, rows) {
  const names = Object.values(DEFENSES).filter((n) => rows.some((d) => d.a === n || d.b === n)), small = (el.clientWidth || 720) < 480
  const f = frame(el, { height: small ? 370 : 460, margin: { top: 0, left: 0, right: 0, bottom: 4 } })
  // the first two names have no circles beside them, so they get short rows
  const step = f.w / names.length, head = 26, tall = (f.h - 2 * head) / (names.length - 2), at = (n) => names.indexOf(n)
  const cx = (d) => at(d.a) * step + step / 2, rowY = (n) => (at(n) < 2 ? (at(n) + 0.5) * head : 2 * head + (at(n) - 1.5) * tall), cy = (d) => rowY(d.b)
  const r = d3.scaleSqrt([0, d3.max(rows, (d) => d.together)], [0, Math.min(step, tall) / 2 - 1])
  const met = rows.filter((d) => d.together), best = d3.greatest(rows, (d) => d.together), roomy = (d) => r(d.together) > 13

  f.g.append('g').attr('stroke', C.grid).attr('fill', 'none').selectAll('path').data(names).join('path').attr('d', (n, i) =>
    (i > 1 ? `M${step / 2},${rowY(n)}H${i * step + (small ? 0 : step * 0.2)}` : '') + (i < names.length - 2 ? `M${(i + 0.5) * step},${rowY(n) + 10}V${rowY(names.at(-1))}` : ''))
  const marks = f.g.append('g').selectAll('circle').data(met).join('circle').attr('cx', cx).attr('cy', cy).attr('r', (d) => r(d.together)).attr('fill', (d) => (d === best ? C.s2 : C.s1))
  tip(marks, (d) => ({ title: `${d.a} and ${d.b}`, rows: [['Together', `${d.together} of ${d.lineups} line-ups`], ['Share', fmt.pct(d.together / d.lineups)]] }))
  const words = f.g.append('g').style('pointer-events', 'none')
  words.append('g').selectAll('text').data(met).join('text').attr('class', (d) => (roomy(d) ? '' : 'halo')).attr('text-anchor', 'middle').attr('x', cx)
    .attr('y', (d) => cy(d) + (roomy(d) ? 4 : r(d.together) + 11)).style('font-weight', 600).style('fill', (d) => (roomy(d) ? inkOn(C.s1) : null)).text((d) => fmt.pct(d.together / d.lineups))
  if (!small) words.append('g').selectAll('text').data(rows.filter((d) => !d.together && at(d.b) > 1)).join('text').attr('class', 'soft halo').attr('text-anchor', 'middle').attr('x', cx).attr('y', (d) => cy(d) + 4).text('never')
  words.append('g').selectAll('text').data(names).join('text').attr('class', 'strong halo').attr('x', (n) => at(n) * step + (small ? 3 : step * 0.27)).attr('y', (n) => rowY(n) + 4).style('font-size', small ? '11px' : '13px').text((n) => n)
  if (!small) f.g.append('text').attr('class', 'soft').attr('x', f.w - 4).attr('y', 18).attr('text-anchor', 'end').text(`Share of ${best.lineups} line-ups that had both`)
}

export function takeaway(rows) {
  const [first, second] = d3.sort(rows, (d) => -d.together), rare = d3.least(rows.filter((d) => d.together), (d) => d.together)
  const share = (d) => fmt.pct(d.together / d.lineups)
  return `${first.a} and ${first.b} stood together in ${share(first)} of all line-ups, followed by ${second.a} with ${second.b} (${share(second)}). ${rare.a} with ${rare.b} was the rarest pair, at ${share(rare)}, so practise for it last.`
}
