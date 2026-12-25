import { d3, frame, xAxis, yAxis, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2019-15',
  title: 'Do good scorers also climb and defend?',
  question: 'How do four skills relate to each other, two at a time?',
  form: 'Scatterplot matrix',
  family: 'relationship',
  data: 'scouting_6135_ontario.csv',
  scope: 'Ontario championship 2019, Science division, averages of all 40 robots over 80 qualification matches',
  shape: '[{ team, matches, "Hatch panels": 5.3, Cargo: 6.4, ... }] one row per robot, one column per skill',
  read: 'Each small box compares two skills: the one named in its column (left to right) and the one named in its row (bottom to top). Every robot is one dot in every box. The boxes with the names count how many robots have each value. The orange robot is the same one everywhere; point at any dot to follow another robot. Counted by scouts; defense is stopwatch time on the other side of the field.',
  adapt: 'List three to five skills in SKILLS as [name, value for one match], and your own team in FOLLOW.',
}

const EVENT = '2019oncmp1', FOLLOW = 1114, CLIMB = [0, 3, 6, 12]
const placed = (r, piece) => d3.sum(Object.keys(r).filter((k) => /^(ss|tele)_/.test(k) && k.includes(piece)), (k) => r[k])
const SKILLS = {
  'Hatch panels': (r) => placed(r, 'hatch'),
  'Cargo': (r) => placed(r, 'cargo'),
  'Climb points': (r) => CLIMB[r.climb_level],
  'Defense seconds': (r) => r.defense_sec,
}

export function prepare({ scouting_6135_ontario }) {
  const robots = groupBy(scouting_6135_ontario.filter((r) => r.event === EVENT), 'team')
  return sortBy([...robots].map(([team, g]) => ({ team, matches: g.length, ...Object.fromEntries(Object.entries(SKILLS).map(([name, value]) => [name, mean(g.map(value))])) })), 'team')
}

export function draw(el, rows) {
  const skills = Object.keys(rows[0]).filter((k) => k !== 'team' && k !== 'matches'), n = skills.length, narrow = el.clientWidth < 500, gap = narrow ? 5 : 10
  const f = frame(el, { height: narrow ? 400 : 620, margin: { top: 6, left: 28, right: 26, bottom: 26 } })
  const w = (f.w - gap * (n - 1)) / n, h = (f.h - gap * (n - 1)) / n, r = narrow ? 2.5 : 4, pad = r + 3
  const x = skills.map((s) => d3.scaleLinear([0, d3.max(rows, (d) => d[s])], [pad, w - pad]).nice(4)), y = x.map((s) => d3.scaleLinear(s.domain(), [h - pad, pad]))
  legend(f, [{ label: '', color: C.s2, shape: 'dot' }, { label: 'Other robots', color: C.s1, shape: 'dot' }])
  const name = f.head.select('em')

  const cells = d3.cross(d3.range(n), d3.range(n)).map(([i, j]) => ({ i, j }))   // i = column, j = row
  const box = f.g.append('g').selectAll('g').data(cells).join('g').attr('transform', (c) => `translate(${c.i * (w + gap)},${c.j * (h + gap)})`)
  box.append('rect').attr('width', w).attr('height', h).attr('fill', 'none').attr('stroke', C.grid)
  box.each(function ({ i, j }) {
    const g = d3.select(this), at = { g, w, h, margin: { left: 0 } }, ticks = narrow ? 2 : 3
    if (j === n - 1) xAxis(at, x[i], { ticks }).select('.domain').remove()
    if (i === 0 && j) yAxis(at, y[j], { ticks, grid: false })
    if (i === n - 1 && !j) yAxis(at, y[j], { ticks, grid: false, at: w + 24 })   // the top row starts with a histogram, so its numbers go on the right
    if (i !== j) return
    const bins = d3.bin().domain(x[i].domain()).thresholds(x[i].ticks(8).slice(0, -1)).value((d) => d[skills[i]])(rows), tall = d3.scaleLinear([0, d3.max(bins, (b) => b.length)], [0, h - 36])
    const bars = g.append('g').selectAll('rect').data(bins).join('rect').attr('x', (b) => x[i](b.x0) + 0.5).attr('width', (b) => Math.max(1, x[i](b.x1) - x[i](b.x0) - 1))
      .attr('y', (b) => h - tall(b.length)).attr('height', (b) => tall(b.length)).attr('fill', C.muted)
    tip(bars, (b) => ({ title: skills[i], rows: [[`${fmt.auto(b.x0)} to ${fmt.auto(b.x1)}`, `${b.length} robot${b.length === 1 ? '' : 's'}`]] }), { focus: false })
    g.append('text').attr('class', 'strong').attr('x', w / 2).attr('y', 16).attr('text-anchor', 'middle').style('font-size', narrow ? '10px' : '13px').text(narrow ? skills[i].split(' ')[0] : skills[i])
  })

  const points = cells.filter((c) => c.i !== c.j).flatMap(({ i, j }) => rows.map((d) => ({ d, px: i * (w + gap) + x[i](d[skills[i]]), py: j * (h + gap) + y[j](d[skills[j]]) })))
  const dots = f.g.append('g').selectAll('circle').data(points).join('circle').attr('cx', (p) => p.px).attr('cy', (p) => p.py).attr('stroke', C.surface)
  const follow = (team) => {
    name.text(`Team ${team}`)
    dots.attr('fill', (p) => (p.d.team === team ? C.s2 : C.s1)).attr('fill-opacity', (p) => (p.d.team === team ? 1 : 0.6)).attr('r', (p) => (p.d.team === team ? r * 1.6 : r))
      .filter((p) => p.d.team === team).raise()
  }
  const start = rows.some((d) => d.team === FOLLOW) ? FOLLOW : rows[0].team
  follow(start)
  tip(dots, ({ d }) => ({ title: `Team ${d.team}`, rows: skills.map((s) => [s, fmt.one(d[s])]).concat([['Matches scouted', d.matches]]) }))
  dots.on('pointerenter.follow', (e, p) => follow(p.d.team)).on('pointerleave.follow', () => follow(start))
}

export function takeaway(rows) {
  const pieces = (d) => d['Hatch panels'] + d['Cargo'], quarter = Math.round(rows.length / 4), order = sortBy(rows, 'Defense seconds', 'desc'), [most, least] = [order.slice(0, quarter), order.slice(-quarter)]
  return `Defenders score less: the ${quarter} robots that defended most placed ${fmt.one(mean(most.map(pieces)))} pieces a match, the ${quarter} that defended least ${fmt.one(mean(least.map(pieces)))}. Climbing differs less: ${fmt.one(mean(most.map((d) => d['Climb points'])))} against ${fmt.one(mean(least.map((d) => d['Climb points'])))} points.`
}
