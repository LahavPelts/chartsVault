import { d3, frame, legend, tip, C, cat, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2026-25',
  title: 'Turret or fixed shooter at the Championship?',
  question: 'Which kind of shooter did teams choose, and does one kind have a majority?',
  form: 'Parliament chart',
  family: 'composition',
  data: 'pit_1676.csv',
  scope: 'The 8 Championship divisions 2026, the 183 teams that answered this question in a public pit list',
  shape: '[{ kind, count, share, about }] one row per kind of shooter, biggest group last on the right',
  read: 'Every seat is one robot, like members of a parliament sitting in groups. The middle line at the top shows half of the seats: a group that crosses it would have a majority. A turret turns by itself, so the robot can drive one way and shoot another way. A drum is one wide wheel that shoots several balls side by side. Separate barrels are single fixed shooters next to each other. Teams typed this in themselves. About half of the answers come from the Hopper and Newton divisions, so it is not a fair sample of all 600 teams.',
  adapt: 'Works for any multiple-choice answer: drivetrain, intake, strategy. Put the answers into three to five groups in KINDS.',
}

const KINDS = {   // from left to right
  'Turret': { about: 'turns by itself', is: (s) => /turret/.test(s) },
  'Separate barrels': { about: 'fixed, one to four side by side', is: (s) => /single|independent/.test(s) },
  'Other': { about: 'something else', is: (s) => s === 'other' },
  'Drum': { about: 'fixed, one wide wheel', is: (s) => /drum/.test(s) },
}
const COLORS = cat(['Turret', 'Drum', 'Separate barrels'])   // Other stays grey

export function prepare({ pit_1676 }) {
  const answers = pit_1676.map((r) => r.shooter).filter(Boolean)
  return Object.entries(KINDS).map(([kind, { about, is }]) => { const count = answers.filter(is).length; return { kind, about, count, share: count / answers.length } })
}

/** Seats on half circles with equal spacing, sorted from left to right so that groups become wedges. */
function seats(n, rows, inner) {
  const radii = d3.range(rows).map((i) => inner + ((1 - inner) * i) / (rows - 1)), total = d3.sum(radii), counts = radii.map((r) => Math.round((n * r) / total))
  counts[rows - 1] += n - d3.sum(counts)
  return d3.sort(radii.flatMap((r, i) => d3.range(counts[i]).map((k) => ({ r, a: Math.PI * (1 - k / (counts[i] - 1)) }))), (s) => -s.a, (s) => s.r)
}

export function draw(el, rows) {
  const narrow = (el.clientWidth || 720) < 500, margin = { top: 44, bottom: 66, left: 16, right: 16 }, R = Math.min(((el.clientWidth || 720) - 32) / 2, 330)
  const f = frame(el, { height: R + margin.top + margin.bottom, margin }), cx = f.w / 2, n = d3.sum(rows, (d) => d.count)
  const kinds = rows.flatMap((d) => d3.range(d.count).map(() => d)), places = seats(n, 8, 0.4)
  const size = Math.min((R * 0.6) / 7, (Math.PI * d3.sum(d3.range(8), (i) => R * (0.4 + (0.6 * i) / 7))) / n) * 0.43, room = R - size
  legend(f, d3.sort(rows, (d) => d.kind === 'Other').map((d) => ({ label: d.kind === 'Other' ? d.kind : `${d.kind}: ${d.about}`, color: COLORS(d.kind), shape: 'dot' })))

  const marks = f.g.append('g').selectAll('circle').data(places.map((s, i) => ({ ...s, ...kinds[i] }))).join('circle')
    .attr('cx', (d) => cx + room * d.r * Math.cos(d.a)).attr('cy', (d) => R - room * d.r * Math.sin(d.a)).attr('r', size).attr('fill', (d) => COLORS(d.kind))
  f.g.append('line').attr('class', 'ref').attr('x1', cx).attr('x2', cx).attr('y1', -10).attr('y2', R * 0.66)
  f.g.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('x', cx).attr('y', -18).text(`half of the seats: ${fmt.auto(n / 2)}`)

  f.g.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('x', cx).attr('y', R - (narrow ? 14 : 18)).style('font-size', narrow ? '26px' : '40px').text(n)
  f.g.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('x', cx).attr('y', R + 4).text('robots')
  const g = f.g.append('g').selectAll('g').data(rows.filter((d) => d.kind !== 'Other')).join('g')
    .attr('transform', (d, i) => `translate(${[0.2, 0.5, 0.8][i] * 2 * R + cx - R},${R + 36})`)
  g.append('text').attr('class', 'strong').attr('text-anchor', 'middle').style('font-size', '16px').text((d) => `${d.count} (${fmt.pct(d.share)})`)
  g.append('text').attr('text-anchor', 'middle').attr('y', 17).style('font-size', '12px').text((d) => d.kind)
  tip(marks, (d) => ({ title: d.kind, rows: [['What it is', d.about], ['Robots', d.count], ['Share', fmt.pct(d.share)]] }), { focus: false })
}

export function takeaway(rows) {
  const [a, b] = d3.sort(rows, (d) => -d.count), n = d3.sum(rows, (d) => d.count), fixed = d3.sum(rows.filter((d) => /^fixed/.test(d.about)), (d) => d.share)
  const lower = (d) => d.kind.toLowerCase()
  return `${a.share > 0.5 ? `The ${lower(a)} has a majority` : 'No design has a majority'}: ${a.count} of ${n} teams built a ${lower(a)} and ${b.count} a ${lower(b)}. ` +
    `For the ${fmt.pct(fixed)} with a fixed shooter, the whole robot has to turn to aim.`
}
