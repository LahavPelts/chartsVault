import { d3, frame, legend, tip, C, fmt } from '../../../lib/vault.js'
import { sum } from '../../../lib/stats.js'

export const meta = {
  id: '2022-29',
  title: 'How many balls go in the top, the bottom, or miss?',
  question: 'Out of 20 shots, how many land in the upper hub, how many in the lower hub, and how many on the floor?',
  form: 'Hub cross-section',
  family: 'field',
  data: 'cycles_wildstang.csv',
  scope: 'Newton division 2022, 8,908 shots in 127 qualification matches; team 111 alone took 243 of them',
  shape: '[{ who, shots, upper, lower, missed }] one row per picture; the last three are shares that add up to 1',
  read: 'The hub cut in half and seen from the side, with the rings and the balls at true size. Every ball stands for 1 of 20 shots: teal ones went into the upper hub, orange ones into the lower hub, and grey ones missed and lie on the floor. After autonomous, an upper ball is worth 2 points and a lower ball 1. Counted by scouts of team 111. They lost about one ball in ten, mostly lower ones.',
  adapt: 'Set EVENT and SHOOTER. For another goal, change the sizes in HUB and the outline in hub().',
}

const EVENT = '2022new', SHOOTER = 111, BALLS = 20
const BALL = 24.1   // cm, as every size below
const HUB = {
  upper: { height: 264, half: 61, fill: [2, 3, 4, 5, 4, 3, 2, 1], first: 204 },   // fill = balls per layer, from the bottom of the funnel
  lower: { height: 104, half: 76, fill: [4, 5, 4, 3, 2, 1], first: 82 },
}

export function prepare({ cycles_wildstang }) {
  const all = cycles_wildstang.filter((r) => r.event === EVENT)
  return [['All robots', all], [`Team ${SHOOTER}`, all.filter((r) => r.team === SHOOTER)]].map(([who, g]) => {
    const [upper, lower, ...missed] = ['high_made', 'low_made', 'high_missed', 'low_missed'].map((c) => sum(g.map((r) => r[c])))
    const shots = upper + lower + sum(missed)
    return { who, shots, upper: upper / shots, lower: lower / shots, missed: sum(missed) / shots }
  })
}

/** Whole balls that add up to BALLS: the biggest leftovers are rounded up. */
function balls(row) {
  const parts = ['upper', 'lower', 'missed'].map((key) => ({ key, n: Math.floor(BALLS * row[key]), rest: (BALLS * row[key]) % 1 }))
  d3.sort(parts, (p) => -p.rest).slice(0, BALLS - d3.sum(parts, (p) => p.n)).forEach((p) => { p.n++ })
  return new Map(parts.map((p) => [p.key, p.n]))
}
/** Ball positions in cm: heaps in the two funnels, and two small piles on the floor. */
function places(key, n) {
  if (key === 'missed') return d3.range(n).map((i) => { const j = Math.floor(i / 2), top = j >= 3; return [(i % 2 ? 1 : -1) * (150 + (top ? j - 2.5 : j) * BALL), BALL / 2 + (top ? 0.87 * BALL : 0)] })
  const { fill, first } = HUB[key]
  return fill.flatMap((across, layer) => d3.range(across).map((i) => [(i - (across - 1) / 2) * BALL, first + layer * 0.87 * BALL])).slice(0, n)
}

export function draw(el, rows) {
  const small = (el.clientWidth || 720) < 520, W = ((el.clientWidth || 720) - 8) / rows.length, k = W / 420
  const f = frame(el, { height: Math.round(318 * k + (small ? 86 : 78)), margin: { top: 34, bottom: small ? 52 : 44, left: 4, right: 4 } })
  const color = { upper: C.s1, lower: C.s2, missed: C.muted }, name = { upper: 'upper hub', lower: 'lower hub', missed: 'missed' }
  legend(f, ['upper', 'lower'].map((key) => ({ label: name[key], color: color[key], shape: 'dot' })), { title: `One ball = 1 of ${BALLS} shots` })
  const panels = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(${(i + 0.5) * W},${f.h})`)
  panels.each(function (row, i) {
    const g = d3.select(this), n = balls(row)
    g.append('text').attr('class', 'strong').attr('y', -f.h - 18).attr('text-anchor', 'middle').style('font-size', '14px').text(row.who)
    hub(g, k)
    const marks = g.append('g').selectAll('circle').data([...n].flatMap(([key, count]) => places(key, count).map(([x, y]) => ({ key, x, y })))).join('circle')
      .attr('cx', (b) => b.x * k).attr('cy', (b) => -b.y * k).attr('r', (BALL / 2) * k - 0.5).attr('fill', (b) => color[b.key]).attr('stroke', C.surface).attr('stroke-width', small ? 0.5 : 1)
    tip(marks, (b) => ({ title: row.who, rows: [...n.keys()].map((key) => [name[key], fmt.pct1(row[key]), color[key]]).concat([['Shots counted', fmt.int(row.shots)]]) }), { focus: false })
    const say = (x, y, key) => {
      g.append('text').attr('class', 'strong halo').attr('x', x * k).attr('y', -y * k).style('font-size', small ? '14px' : '22px').text(fmt.pct(row[key]))
      if (!small) g.append('text').attr('class', 'soft halo').attr('x', x * k).attr('y', -y * k + 15).text(name[key])
    }
    say(82, small ? 225 : 232, 'upper'); say(100, small ? 112 : 124, 'lower')
    g.append('text').attr('class', 'strong').attr('y', small ? 20 : 26).attr('text-anchor', 'middle').style('font-size', small ? '14px' : '22px').text(`${fmt.pct(row.missed)}`)
    g.append('text').attr('class', 'soft').attr('y', small ? 34 : 41).attr('text-anchor', 'middle').text('missed')
    if (!small && !i) for (const key of ['upper', 'lower']) g.append('text').attr('class', 'soft').attr('x', -(key === 'upper' ? 70 : 96) * k).attr('y', -HUB[key].height * k + 4).attr('text-anchor', 'end').text(`${fmt.two(HUB[key].height / 100)} m`)
  })
}
/** The hub from the side: base with fenders, legs, the sloping exits and the two open funnels. */
function hub(g, k) {
  const path = (d, fill, stroke, width = 1.5) => g.append('path').attr('d', d.replace(/-?\d+(\.\d+)?/g, (v) => +(v * k).toFixed(1))).attr('fill', fill).attr('stroke', stroke).attr('stroke-width', width).attr('stroke-linejoin', 'round')
  g.append('line').attr('x1', -208 * k).attr('x2', 208 * k).attr('stroke', C.axis).attr('stroke-width', 1.5)
  path('M-136,0V-57H136V0Z M-102,0V-57 M102,0V-57', C.faint, C.axis)
  path('M-88,-57V-172H-80V-57Z M80,-57V-172H88V-57Z', C.muted, 'none')
  path('M-168,-167L-30,-186H30L168,-167V-172L30,-194H-30L-168,-172Z', C.muted, 'none')
  path('M-61,-264L-24,-190H24L61,-264', C.faint, C.ink2)
  path('M-76,-104L-44,-57H44L76,-104', C.surface, C.ink2)
}

export function takeaway(rows) {
  const [all, one] = rows, per = (v) => Math.round(100 * v)
  return `Of every 100 shots at the event, ${per(all.upper)} went into the upper hub, only ${per(all.lower)} into the lower hub, and ${per(all.missed)} missed. ${one.who} missed ${per(one.missed)} of 100, so the same number of shots gave it ${fmt.pct((2 * one.upper + one.lower) / (2 * all.upper + all.lower) - 1)} more points.`
}
