import { d3, frame, legend, tip, seq, inkOn, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2022-39',
  title: 'Do scouts and referees see the same climb?',
  question: 'How often did the scouts write down the rung that the referees gave, and where did they differ?',
  form: 'Agreement matrix',
  family: 'quality',
  data: 'scouting_wildstang.csv',
  scope: 'Central Illinois and Midwest regionals 2022, 771 climbs with an official result',
  shape: '[{ scout, official, robots }] one row per cell; levels as listed in LEVELS',
  read: 'Rows are what the scouts of team 111 wrote, columns are the official result. In the diagonal boxes both say the same. All other boxes are differences, and an empty box never happened. A failed climb counts as no climb. '
    + 'Official is not always what you see: a robot that is touched by an opponent while it climbs gets the points of the highest rung for free.',
  adapt: 'Works for any two people or tools that judge the same thing. List the possible answers in LEVELS, from low to high.',
}

const LEVELS = ['No climb', 'Low', 'Mid', 'High', 'Traversal'], RUNG = { none: 0, failed: 0, low: 1, mid: 2, high: 3, traversal: 4 }

export function prepare({ scouting_wildstang }) {
  const both = scouting_wildstang.filter((r) => r.climb !== null && r.official_climb !== null)
  return d3.cross(LEVELS, LEVELS).map(([scout, official]) => ({ scout, official, robots: both.filter((r) => LEVELS[RUNG[r.climb]] === scout && LEVELS[RUNG[r.official_climb]] === official).length }))
}

const total = (rows) => d3.sum(rows, (d) => d.robots), agreed = (rows) => total(rows.filter((d) => d.scout === d.official))
/** Cohen's kappa: 0 = no better than guessing, 1 = always the same. */
function kappa(rows) {
  const n = total(rows), same = agreed(rows) / n, luck = d3.sum(LEVELS, (l) => (total(rows.filter((d) => d.scout === l)) / n) * (total(rows.filter((d) => d.official === l)) / n))
  return (same - luck) / (1 - luck)
}

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 520
  const f = frame(el, { height: small ? 370 : 470, margin: { top: 46, bottom: 6, left: small ? 62 : 104, right: small ? 48 : 110 } })
  const x = d3.scaleBand(LEVELS, [0, f.w]).paddingInner(0.03), y = d3.scaleBand(LEVELS, [0, f.h]).paddingInner(0.04), same = (d) => d.scout === d.official
  const strong = seq([0, d3.max(rows, (d) => (same(d) ? d.robots : 0))]), wrong = seq([0, 2 * d3.max(rows, (d) => (same(d) ? 0 : d.robots))], 'o')
  const fill = (d) => (!d.robots ? 'var(--faint)' : same(d) ? strong(d.robots) : wrong(d.robots))
  legend(f, [{ label: 'same answer', color: 'var(--q6)' }, { label: 'different answer', color: 'var(--o4)' }])

  const cells = f.g.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.official)).attr('y', (d) => y(d.scout)).attr('width', x.bandwidth()).attr('height', y.bandwidth()).attr('rx', 2).attr('fill', fill)
  tip(cells, (d) => ({ title: `Scout: ${d.scout.toLowerCase()}, official: ${d.official.toLowerCase()}`, rows: [['Robots', d.robots], ['Share of all', fmt.pct1(d.robots / total(rows))]] }))
  f.g.append('g').style('pointer-events', 'none').attr('text-anchor', 'middle').selectAll('text').data(rows.filter((d) => d.robots)).join('text').attr('class', 'strong')
    .attr('x', (d) => x(d.official) + x.bandwidth() / 2).attr('y', (d) => y(d.scout) + y.bandwidth() / 2 + 6).style('font-size', small ? '13px' : '18px').style('fill', (d) => inkOn(fill(d))).text((d) => d.robots)

  const mid = (scale, l) => scale(l) + scale.bandwidth() / 2
  f.g.append('g').attr('text-anchor', 'middle').selectAll('text').data(LEVELS).join('text').attr('x', (l) => mid(x, l)).attr('y', -9).style('font-size', small ? '10px' : '12px').text((l) => l)
  f.g.append('g').attr('text-anchor', 'end').selectAll('text').data(LEVELS).join('text').attr('x', -8).attr('y', (l) => mid(y, l) + 4).style('font-size', small ? '10px' : '12px').text((l) => l)
  f.g.append('text').attr('class', 'soft').attr('x', f.w / 2).attr('y', -30).attr('text-anchor', 'middle').text('Official result')
  f.g.append('text').attr('class', 'soft').attr('x', -8).attr('y', -9).attr('text-anchor', 'end').text('Scout')
  f.g.append('text').attr('class', 'soft').attr('x', f.w + 10).attr('y', -9).text(small ? 'agree' : 'same answer')
  f.g.append('g').selectAll('text').data(LEVELS).join('text').attr('class', 'strong').attr('x', f.w + 10).attr('y', (l) => mid(y, l) + 5).style('font-size', small ? '12px' : '15px')
    .text((l) => { const row = rows.filter((d) => d.scout === l); return fmt.pct(agreed(row) / total(row)) })
}

export function takeaway(rows) {
  const n = total(rows), k = kappa(rows), most = d3.greatest(rows.filter((d) => d.scout !== d.official), (d) => d.robots), say = (l) => l.toLowerCase()
  const words = k > 0.8 ? 'very strong' : k > 0.6 ? 'good' : 'weak'
  return `Scouts and referees agree on ${fmt.pct(agreed(rows) / n)} of ${n} climbs. Even without lucky guesses that is ${words} agreement (kappa ${fmt.two(k)}, where 1 is perfect). The most common difference: the scout wrote ${say(most.scout)}, the official result was ${say(most.official)}, ${most.robots} times.`
}
