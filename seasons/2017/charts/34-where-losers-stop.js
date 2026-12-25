import { d3, frame, legend, bar, tip, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2017-34',
  title: 'Where do losing alliances fall behind?',
  question: 'At which step of the match do winners pull clear of losers?',
  form: 'Split funnel',
  family: 'composition',
  data: 'matches.csv',
  scope: 'Carson division 2017, 128 decided matches, qualification and playoffs',
  shape: '[{ step, won, lost, wonShare, lostShare }] one row per step, first step first',
  read: 'Start at the top: every alliance is there. Each step down keeps only the alliances that got at least that far, so the bars can only shrink. Winners are on the left, losers on the right. A rotor turns when enough gears are delivered. Official results; tied matches are left out.',
  adapt: 'Rewrite STEPS so that each one includes the one before it, for example 1, 2, then 3 robots parked.',
}

const EVENT = '2017cars'
const STEPS = [
  ['Rotor 1 turning', (m) => m.gears >= 1],
  ['Rotor 2 turning', (m) => m.gears >= 3],
  ['Rotor 3 turning', (m) => m.gears >= 7],
  ['Rotor 4 turning', (m) => m.gears >= 13],
  ['Rotor 4 and all three robots climbed', (m) => m.gears >= 13 && m.takeoff_points >= 150],
]

export function prepare({ matches }) {
  const rows = matches.filter((m) => m.event === EVENT), won = rows.filter((m) => m.result === 'W'), lost = rows.filter((m) => m.result === 'L')
  return STEPS.map(([step, reached]) => {
    const w = won.filter(reached).length, l = lost.filter(reached).length
    return { step, won: w, lost: l, wonShare: w / won.length, lostShare: l / lost.length }
  })
}

export function draw(el, rows) {
  const rowH = 76, thick = 34, f = frame(el, { height: rows.length * rowH + 12, margin: { top: 12, left: 8, right: 8, bottom: 0 } })
  const mid = f.w / 2, x = d3.scaleLinear([0, 1], [0, mid - 46]), y = (i) => i * rowH + 18
  const sides = [{ key: 'won', name: 'Winners', sign: -1, color: C.s1 }, { key: 'lost', name: 'Losers', sign: 1, color: C.s2 }]
  legend(f, sides.map((s) => ({ label: s.name, color: s.color })))

  for (const s of sides) {
    const share = (d) => d[s.key + 'Share'], edge = (d) => mid + s.sign * (1 + x(share(d)))
    // pale shape between two bars: what was lost on the way down
    f.g.append('g').selectAll('path').data(d3.pairs(rows)).join('path').attr('fill', C.faint)
      .attr('d', ([a, b], i) => `M${mid + s.sign},${y(i) + thick}H${edge(a)}L${edge(b)},${y(i + 1)}H${mid + s.sign}Z`)
    const marks = f.g.append('g').selectAll('path').data(rows).join('path').attr('fill', s.color)
      .attr('d', (d, i) => bar(s.sign < 0 ? edge(d) : mid + 1, y(i), Math.max(1, x(share(d))), thick, s.sign < 0 ? 'left' : 'right'))
    f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'strong').attr('text-anchor', s.sign < 0 ? 'end' : 'start').style('font-size', '14px')
      .attr('x', (d) => edge(d) + s.sign * 7).attr('y', (d, i) => y(i) + thick / 2 + 5).text((d) => fmt.pct(share(d)))
    tip(marks, (d) => ({ title: `${s.name}: ${d.step.toLowerCase()}`, rows: [['Alliances', d[s.key]], ['Share', fmt.pct(share(d)), s.color], ['Gap to the other side', `${fmt.int(100 * Math.abs(d.wonShare - d.lostShare))} points of 100`]] }))
  }
  f.g.append('g').selectAll('text').data(rows).join('text').attr('class', 'halo').attr('text-anchor', 'middle').attr('x', mid).attr('y', (d, i) => y(i) - 7).style('font-size', '12px').style('font-weight', 500).text((d) => d.step)
}

export function takeaway(rows) {
  const gap = (d) => d.wonShare - d.lostShare, at = d3.maxIndex(rows, (d, i) => gap(d) - (i ? gap(rows[i - 1]) : 0)), split = rows[at], before = rows[at - 1], last = rows.at(-1)
  const even = before ? `Up to “${before.step.toLowerCase()}” the two sides are ${Math.abs(gap(before)) < 0.05 ? 'level' : 'closer'} (${fmt.pct(before.wonShare)} and ${fmt.pct(before.lostShare)}). ` : ''
  return `${even}The big split comes at “${split.step.toLowerCase()}”: ${fmt.pct(split.wonShare)} of winners, ${fmt.pct(split.lostShare)} of losers. At the last step it is ${fmt.pct(last.wonShare)} against ${fmt.pct(last.lostShare)}.`
}
