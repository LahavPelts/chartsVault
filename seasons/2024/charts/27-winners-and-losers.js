import { d3, frame, xAxis, legend, bar, tip, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2024-27',
  title: 'Where does the winner pull away?',
  question: 'Which parts of the score make the difference between the average winner and the average loser?',
  form: 'Side-by-side waterfalls',
  family: 'composition',
  data: 'official_breakdowns_wildstang.csv',
  scope: 'Central Illinois and Midwest regionals 2024, 112 qualification matches with a winner',
  shape: '[{ part, win, lose, gap, winFrom, loseFrom }] one row per part of the score, then the total',
  read: 'Two waterfalls run down the page together. In each step a bar starts where the one above it ended, so the last pair is the full score. The number on the right is how much more the winner got in that step. An amplified note is worth 5 points instead of 2, because the alliance put two notes in the amp first. Penalties are points given for rules the other side broke. Official scores.',
  adapt: 'List next season’s sources in PARTS with their points. Together they must add up to the score.',
}

const PARTS = {
  'Auto': (r) => r.auto_points,
  'Plain speaker notes': (r) => 2 * r.tele_speaker_notes_plain,
  'Amplified notes': (r) => 5 * r.tele_speaker_notes_amplified,
  'Amp notes': (r) => r.tele_amp_notes,
  'Stage and trap': (r) => r.stage_points,
  'Penalties': (r) => r.foul_points,
}

export function prepare({ official_breakdowns_wildstang: rows }) {
  const wins = rows.filter((r) => r.result === 'W'), losses = rows.filter((r) => r.result === 'L')
  let winFrom = 0, loseFrom = 0
  const steps = Object.entries(PARTS).map(([part, points]) => {
    const step = { part, win: d3.mean(wins, points), lose: d3.mean(losses, points), winFrom, loseFrom }
    winFrom += step.win
    loseFrom += step.lose
    return { ...step, gap: step.win - step.lose }
  })
  return [...steps, { part: 'Total', win: winFrom, lose: loseFrom, winFrom: 0, loseFrom: 0, gap: winFrom - loseFrom }]
}

export function draw(el, rows) {
  const phone = (el.clientWidth || 720) < 500, f = frame(el, { height: phone ? 520 : 430, margin: { top: 22, left: phone ? 4 : 132, right: 56 } })
  const x = d3.scaleLinear([0, rows.at(-1).win], [0, f.w - 30])
  const y = d3.scaleBand(rows.map((d) => d.part), [0, f.h]).paddingInner(phone ? 0.42 : 0.24).paddingOuter(phone ? 0.3 : 0.1), thick = (y.bandwidth() - 2) / 2
  const best = d3.greatest(rows.slice(0, -1), (d) => d.gap)
  const bars = rows.flatMap((d, i) => [
    { ...d, i, value: d.win, from: d.winFrom, top: y(d.part), color: C.s1 },
    { ...d, i, value: d.lose, from: d.loseFrom, top: y(d.part) + thick + 2, color: C.muted },
  ])

  legend(f, [{ label: 'Average winner', color: C.s1 }, { label: 'Average loser', color: C.muted }])
  xAxis(f, x, { label: 'Points', grid: true })
  f.g.append('rect').attr('x', phone ? 0 : -f.margin.left).attr('width', f.w + f.margin.right + (phone ? 0 : f.margin.left)).attr('y', y(best.part) - (phone ? 17 : 5))
    .attr('height', y.bandwidth() + (phone ? 21 : 10)).attr('rx', 4).attr('fill', C.faint)
  // thin drop lines carry the end of one step to the start of the next
  f.g.append('g').selectAll('line').data(bars.filter((b) => b.i < rows.length - 1)).join('line').attr('stroke', C.axis)
    .attr('x1', (b) => x(b.from + b.value)).attr('x2', (b) => x(b.from + b.value)).attr('y1', (b) => b.top + thick)
    .attr('y2', (b) => b.top + y.step() + (b.i === rows.length - 2 ? thick : 0))
  const marks = f.g.append('g').selectAll('path').data(bars).join('path').attr('d', (b) => bar(x(b.from), b.top, Math.max(1, x(b.value)), thick, 'right'))
    .attr('fill', (b) => b.color)
  f.g.append('g').selectAll('text').data(bars).join('text').attr('class', 'halo').attr('x', (b) => x(b.from + b.value) + 5).attr('y', (b) => b.top + thick / 2 + 4)
    .text((b) => fmt.one(b.value))
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', (d) => (d === best || d.part === 'Total' ? 'strong halo' : 'halo')).attr('x', phone ? 2 : -10)
    .attr('y', (d) => (phone ? y(d.part) - 5 : y(d.part) + y.bandwidth() / 2 + 4)).attr('text-anchor', phone ? 'start' : 'end').text((d) => d.part)
  f.g.append('text').attr('class', 'soft').attr('x', f.w + f.margin.right - 6).attr('y', -8).attr('text-anchor', 'end').text('winner’s lead')
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong').attr('x', f.w + f.margin.right - 6).attr('y', (d) => y(d.part) + y.bandwidth() / 2 + 4)
    .attr('text-anchor', 'end').text((d) => fmt.signed(d.gap))
  tip(marks, (b) => ({ title: b.part, rows: [['Winner', fmt.one(b.win), C.s1], ['Loser', fmt.one(b.lose), C.muted], ['Lead', fmt.signed(b.gap)]] }))
}

export function takeaway(rows) {
  const total = rows.at(-1), [first, second] = d3.sort(rows.slice(0, -1), (d) => -d.gap)
  return `The average winner scores ${fmt.one(total.gap)} points more, and ${fmt.pct((first.gap + second.gap) / total.gap)} of that comes from two places: ${first.part.toLowerCase()} (${fmt.signed(first.gap)}) and ${second.part.toLowerCase()} (${fmt.signed(second.gap)}).`
}
