import { d3, frame, xAxis, yAxis, refLine, legend, labelPoints, crosshair, choose, memory, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { mean, sum, random } from '../../../lib/stats.js'

export const meta = {
  id: '2019-35',
  title: 'What third robot do we need to finish a rocket?',
  question: 'With two partners already chosen, how good at the rocket must the third robot be?',
  form: 'What-if curve',
  family: 'prediction',
  data: 'scouting_6135_ontario.csv',
  scope: 'Ontario championship 2019, Science division, 80 qualification matches; chances are simulated',
  shape: '[{ a, b, curve: [{ x, chance }], others: [{ team, value, chance }] }] one row per pair of partners',
  read: 'A full rocket has 6 panels and 6 cargo, two of each on every level, and gives a ranking point. The curve is simulated: the computer plays 4,000 matches with real matches of the two partners picked at random, and checks if a third robot can fill the holes that are left. The third robot has good and bad matches like real ones, it always goes where a piece is missing, and all pieces go into one rocket. Dots are the other robots at the event, at their real rocket average. We tested it on the 160 real alliances. With the weakest robot as the third it expects 13 full rockets, with the strongest 23, and 17 happened. So for a strong third robot the real chance is lower.',
  adapt: 'Works for any bonus that needs a fixed set of pieces: list the holes in HOLES and how many each needs in EACH.',
}

const EVENT = '2019oncmp1', START = [1241, 4152], TIMES = 4000, EACH = 2
const HOLES = ['hatch_low', 'hatch_mid', 'hatch_high', 'cargo_low', 'cargo_mid', 'cargo_high']
const PARTNER = 2   // only robots with this many rocket pieces a match are offered as partners

export function prepare({ scouting_6135_ontario }) {
  const robots = sortBy([...groupBy(scouting_6135_ontario.filter((r) => r.event === EVENT), 'team')].map(([team, g]) => {
    const played = g.map((r) => HOLES.map((h) => r['ss_rocket_' + h] + r['tele_rocket_' + h]))
    return { team, played, value: mean(played.map(sum)) }
  }), 'value', 'desc')
  const strong = robots.filter((r) => r.value >= PARTNER)
  const luck = strong.flatMap((r) => r.played.map((p) => sum(p) / r.value))   // 1 = a normal match, 0.5 = half of normal
  const steps = d3.range(0, Math.ceil(strong[0].value) + 0.01, 0.25)

  const pairs = strong.flatMap((a, i) => strong.slice(i + 1).map((b) => {
    const rng = random(2019), pick = (list) => list[Math.floor(rng() * list.length)]
    // for each simulated match: the average a third robot needs to fill what the partners leave open
    const needed = d3.sort(d3.range(TIMES).map(() => {
      const p = pick(a.played), q = pick(b.played), open = sum(HOLES.map((h, j) => Math.max(0, EACH - p[j] - q[j])))
      return open ? (open - 0.5) / pick(luck) : 0
    }))
    const chance = (x) => d3.bisectRight(needed, x) / TIMES
    return { a: a.team, b: b.team, curve: steps.map((x) => ({ x, chance: chance(x) })),
      others: robots.filter((r) => r !== a && r !== b).map(({ team, value }) => ({ team, value, chance: chance(value) })) }
  }))
  return d3.sort(pairs, (d) => (START.includes(d.a) && START.includes(d.b) ? 0 : 1))
}

const reach = (d) => d.others.filter((r) => r.chance >= 0.5)

export function draw(el, rows) {
  const state = memory(el, { a: rows[0].a, b: rows[0].b }), teams = [...new Set(rows.flatMap((d) => [d.a, d.b]))].sort((a, b) => a - b)
  const d = rows.find((q) => (q.a === state.a && q.b === state.b) || (q.a === state.b && q.b === state.a))
  const f = frame(el, { height: 400, margin: { top: 26, right: 22 } })
  const set = (key) => (v) => { state[key] = v; draw(el, rows) }
  choose(f, { label: 'Partner 1', options: teams.filter((t) => t !== state.b), value: state.a }, set('a'))
  choose(f, { label: 'Partner 2', options: teams.filter((t) => t !== state.a), value: state.b }, set('b'))
  legend(f, [{ label: 'Full rocket in half of the matches or more', color: C.s2, shape: 'dot' }, { label: 'Other robots', color: C.muted, shape: 'dot' }])

  const x = d3.scaleLinear([0, d.curve.at(-1).x], [0, f.w]), y = d3.scaleLinear([0, 1], [f.h, 0])
  xAxis(f, x, { label: 'Rocket pieces per match of the third robot', ticks: f.w < 500 ? 5 : 9 })
  yAxis(f, y, { label: 'Simulated chance of a full rocket', format: fmt.pct, ticks: 5 })
  refLine(f, { y: 0.5, scale: y, label: 'half of the matches', anchor: 'start' })
  f.g.append('path').attr('d', d3.line((p) => x(p.x), (p) => y(p.chance))(d.curve)).attr('fill', 'none').attr('stroke', C.s1).attr('stroke-width', 2)

  const px = (r) => x(r.value), py = (r) => y(r.chance), good = reach(d)
  f.g.append('g').selectAll('circle').data(d3.sort(d.others, (r) => r.chance)).join('circle').attr('cx', px).attr('cy', py).attr('r', 5)
    .attr('fill', (r) => (good.includes(r) ? C.s2 : C.muted)).attr('stroke', C.surface).attr('stroke-width', 1.5)
  labelPoints(f, good, { x: px, y: py, text: (r) => r.team, avoid: d.curve.map((p) => ({ value: p.x, chance: p.chance })) })
  crosshair(f, { xs: d.curve.map((p) => p.x), x, dots: (v, i) => [{ y: y(d.curve[i].chance), color: C.s1 }] }, (v, i) => {
    const near = d.others.filter((r) => Math.abs(r.value - v) <= 0.125).map((r) => r.team)
    return { title: `${v} rocket pieces per match`, rows: [['Chance of a full rocket', fmt.pct(d.curve[i].chance), C.s1],
      ...(near.length ? [['Robots at this level', near.slice(0, 4).join(', ')]] : [])] }
  })
}

export function takeaway(rows) {
  const d = rows[0], half = d.curve.find((p) => p.chance >= 0.5), good = reach(d).length, usual = d3.median(d.others, (r) => r.value)
  const chance = d3.least(d.curve, (p) => Math.abs(p.x - usual)).chance
  return `With ${d.a} and ${d.b} as partners, a third robot needs about ${fmt.one(half.x)} rocket pieces a match to finish a rocket in half of the simulated matches. Only ${good} of the other ${d.others.length} robots can do that; with a typical one the chance is ${fmt.pct(chance)}.`
}
