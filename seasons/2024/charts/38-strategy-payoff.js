import { d3, frame, rampLegend, diverge, inkOn, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { mean, meanInterval } from '../../../lib/stats.js'

export const meta = {
  id: '2024-38',
  title: 'Amp or speaker: which mix wins?',
  question: 'If the other alliance plays amp heavy or speaker heavy, what did best against it?',
  form: 'Payoff matrix',
  family: 'prediction',
  data: 'official_breakdowns_wildstang.csv',
  scope: 'Central Illinois and Midwest regionals 2024, 112 of 113 qualification matches (in one, an alliance scored no teleop notes)',
  shape: '[{ ours, theirs, margin, doubt, matches, won, best }] one row per pair of styles',
  read: 'Pick the column for the style of the other alliance, then look down for the best answer. The number is how many points our style won or lost by on average. “Give or take” shows how far luck could move that average, because there are few matches. Styles are the share of teleop notes that went to the amp: two amp notes make the next speaker notes worth 5 points instead of 2. Boxes on the diagonal are zero because both sides did the same. Each match is counted once from each side. Good alliances may also be better at mixing, so this shows what went together, not proof.',
  adapt: 'Works for any choice two alliances make, such as defence or no defence. Change STYLES and the way an alliance gets its style.',
}

const STYLES = [   // from this share of teleop notes to the amp upwards
  { name: 'Speaker heavy', from: 0, rule: 'under 1 in 3 to the amp' },
  { name: 'Mixed', from: 1 / 3, rule: '33 to 45% to the amp' },
  { name: 'Amp heavy', from: 0.45, rule: '45% or more to the amp' },
]
const notes = (r) => r.tele_amp_notes + r.tele_speaker_notes_plain + r.tele_speaker_notes_amplified
const styleOf = (r) => STYLES.findLast((s) => r.tele_amp_notes / notes(r) >= s.from).name

export function prepare({ official_breakdowns_wildstang }) {
  const sides = [...groupBy(official_breakdowns_wildstang, (r) => `${r.event} ${r.match}`).values()].filter((pair) => pair.every(notes)).flatMap(([a, b]) => [[a, b], [b, a]]).map(([us, them]) => ({ ours: styleOf(us), theirs: styleOf(them), margin: us.score - them.score }))
  return STYLES.flatMap(({ name: theirs }) => {
    const column = STYLES.map(({ name: ours }) => {
      const g = sides.filter((d) => d.ours === ours && d.theirs === theirs), same = ours === theirs, range = meanInterval(g.map((d) => d.margin))
      return { ours, theirs, margin: same ? 0 : range.mean, doubt: same ? 0 : range.high - range.mean, matches: same ? g.length / 2 : g.length, won: same ? 0.5 : mean(g.map((d) => +(d.margin > 0))) }
    })
    const top = d3.greatest(column, (d) => d.margin)
    return column.map((d) => ({ ...d, best: d === top }))
  })
}

export function draw(el, rows) {
  const small = el.clientWidth < 560, f = frame(el, { height: small ? 400 : 432, margin: { top: 58, left: small ? 76 : 150, right: 4, bottom: 6 } })
  const names = STYLES.map((d) => d.name), x = d3.scaleBand(names, [0, f.w]).paddingInner(0.03), y = d3.scaleBand(names, [0, f.h]).paddingInner(0.04), most = d3.max(rows, (d) => Math.abs(d.margin)), color = diverge([-most, 0, most])
  rampLegend(f, color, { label: 'Average margin', format: (v) => fmt.signed(v, 0) })

  const text = (cls, at, up, label, anchor = 'start') => f.g.append('text').attr('class', cls).attr('x', at).attr('y', up).attr('text-anchor', anchor).text(label)
  text('soft', 0, -44, 'Their style')
  text('soft', -f.margin.left + 2, -10, 'Our style')
  for (const s of STYLES) {
    const cx = x(s.name) + x.bandwidth() / 2, cy = y(s.name) + y.bandwidth() / 2
    text('strong', cx, small ? -14 : -26, s.name, 'middle')
    const [one, two] = small ? s.name.split(' ') : [s.name]
    text('strong', -f.margin.left + 2, cy, one)
    if (two) text('strong', -f.margin.left + 2, cy + 14, two)
    if (!small) { text('soft', cx, -10, s.rule, 'middle'); text('soft', -f.margin.left + 2, cy + 16, s.rule) }
  }

  const cell = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${x(d.theirs)},${y(d.ours)})`)
  cell.append('rect').attr('width', x.bandwidth()).attr('height', y.bandwidth()).attr('rx', 3).attr('fill', (d) => color(d.margin))
  const best = cell.filter((d) => d.best)
  best.append('rect').attr('x', 3).attr('y', 3).attr('width', x.bandwidth() - 6).attr('height', y.bandwidth() - 6).attr('rx', 2).attr('fill', 'none').attr('stroke', (d) => inkOn(color(d.margin))).attr('stroke-width', 2)
  const write = (g, cls, up, size, label) => g.append('text').attr('class', cls).attr('text-anchor', 'middle').attr('x', x.bandwidth() / 2).attr('y', y.bandwidth() / 2 + up).style('font-size', size + 'px').style('fill', (d) => inkOn(color(d.margin))).text(label)
  write(cell, 'strong', 4, small ? 22 : 30, (d) => (d.ours === d.theirs ? '0' : fmt.signed(d.margin, 0)))
  write(cell, '', 24, 11, (d) => `${d.matches} matches`)
  write(cell.filter((d) => d.ours !== d.theirs), '', 38, 11, (d) => `give or take ${fmt.int(d.doubt)}`)
  write(best, 'strong', small ? -28 : -30, 11, '✓ best answer')
  tip(cell, (d) => ({ title: `${d.ours} against ${d.theirs.toLowerCase()}`, rows: [['Average margin', d.ours === d.theirs ? 'even by definition' : `${fmt.signed(d.margin)} points, give or take ${fmt.int(d.doubt)}`], ['Matches', d.matches], ...(d.ours === d.theirs ? [] : [['Won', fmt.pct(d.won)]])] }))
}

export function takeaway(rows) {
  const best = rows.filter((d) => d.best), [style, answers] = d3.greatest(groupBy(best, 'ours'), (d) => d[1].length), wins = answers.filter((d) => d.theirs !== style)
  const unsure = rows.filter((d) => d.ours !== d.theirs).map((d) => d.doubt)
  const lead = answers.length === STYLES.length ? `${style} was the best answer to every style` : `${style} was the best answer to ${answers.length} of ${STYLES.length} styles`
  return `${lead}: it won by ${wins.map((d) => `${fmt.int(d.margin)} points against ${d.theirs.toLowerCase()}`).join(' and ')}. With so few matches, luck could move each of these averages by ${fmt.int(d3.min(unsure))} to ${fmt.int(d3.max(unsure))} points, so take them as a hint.`
}
