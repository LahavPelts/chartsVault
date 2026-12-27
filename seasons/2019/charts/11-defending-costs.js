import { d3, frame, yAxis, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { meanInterval, random } from '../../../lib/stats.js'

export const meta = {
  id: '2019-11',
  title: 'What does playing defense cost a robot?',
  question: 'How many points does a robot give up in the matches where it blocks opponents?',
  form: 'Jittered dots with averages',
  family: 'distribution',
  data: 'scouting_4611_ohcl.csv',
  scope: 'Buckeye Regional 2019, robots that appeared in 90 qualification matches',
  shape: '[{ group, robots, mean, low, high, n, points: [12, 9, ...] }] one row per group',
  read: 'Each dot is one robot in one match, moved sideways at random so that dots do not hide each other. The thick line is the average and the box around it shows how far off that average could be by luck (95% range). Defenders are robots that played defense in 2 or more matches. Compare the two columns on the right: they are the same robots. Points are 2 per hatch panel and 3 per cargo, counted by scouts.',
  adapt: 'Works for any yes or no question about a match: defended, broke down, started on Level 2. Change isDefense().',
}

const DEFENDER = 2   // a robot is a defender when it played defense in at least this many matches
const HATCH = 2, CARGO = 3
const isDefense = (r) => r.defended === 1
const placed = (r, piece) => d3.sum(Object.keys(r).filter((k) => /^(ss|tele)_/.test(k) && k.includes(piece)), (k) => r[k])
const points = (r) => HATCH * placed(r, 'hatch') + CARGO * placed(r, 'cargo')

export function prepare({ scouting_4611_ohcl }) {
  const robots = [...groupBy(scouting_4611_ohcl.filter((r) => r.showed_up), 'team').values()], defends = (g) => g.filter(isDefense).length >= DEFENDER
  const row = (group, note, teams, keep) => { const p = teams.flatMap((g) => g.filter(keep).map(points)); return { group, note, robots: teams.length, ...meanInterval(p), points: p } }
  const defenders = robots.filter(defends), others = robots.filter((g) => !defends(g))
  return [
    row('Other robots', 'not defending', others, (r) => !isDefense(r)),
    row('Defenders', 'when not defending', defenders, (r) => !isDefense(r)),
    row('Defenders', 'when defending', defenders, isDefense),
  ]
}

export function draw(el, rows) {
  const f = frame(el, { height: 430, margin: { top: 24, bottom: 56, left: 36, right: 10 } }), rng = random(11)
  const x = d3.scaleBand(rows.map((d) => d.note), [0, f.w]).padding(0.16), y = d3.scaleLinear([0, d3.max(rows, (d) => d3.max(d.points)) * 1.04], [f.h, 0]), wide = x.bandwidth()
  const color = (d) => (d === rows.at(-1) ? C.s2 : C.s1)
  yAxis(f, y, { label: 'Points from game pieces in one match' })

  const column = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(${x(d.note)},0)`)
  column.each(function (d) {
    d3.select(this).append('g').selectAll('circle').data(d.points).join('circle').attr('cx', () => wide * (0.08 + 0.84 * rng())).attr('cy', (p) => y(p) + (rng() - 0.5) * 5)
      .attr('r', f.w < 500 ? 2.5 : 4).attr('fill', color(d)).attr('fill-opacity', 0.45)
  })
  const box = column.append('g')
  box.append('rect').attr('y', (d) => y(d.high)).attr('width', wide).attr('height', (d) => y(d.low) - y(d.high)).attr('rx', 2).attr('fill', C.surface)
    .attr('fill-opacity', 0.75).attr('stroke', C.ink2)
  box.append('line').attr('x2', wide).attr('y1', (d) => y(d.mean)).attr('y2', (d) => y(d.mean)).attr('stroke', C.ink).attr('stroke-width', 3)
  box.append('text').attr('class', 'strong halo').attr('x', wide).attr('y', (d) => y(d.high) - 6).attr('text-anchor', 'end').style('font-size', '13px')
    .text((d) => `average ${fmt.one(d.mean)}`)
  tip(box, (d) => ({ title: `${d.group}, ${d.note}`,
    rows: [['Average', fmt.one(d.mean), color(d)], ['95% range', `${fmt.one(d.low)} to ${fmt.one(d.high)}`], ['Robots', d.robots], ['Dots', d.n]] }))

  const name = f.g.append('g').selectAll('text').data(rows).join('text').attr('text-anchor', 'middle').attr('y', f.h + 18)
  for (const [i, text] of [(d) => d.group, (d) => d.note, (d) => `${d.robots} robots, ${d.n} dots`].entries())
    name.append('tspan').attr('class', i ? 'soft' : 'strong').style('font-weight', i ? 400 : 650).attr('x', (d) => x(d.note) + wide / 2).attr('dy', i ? 14 : 0).text(text)
}

export function takeaway([others, before, during]) {
  return `The same ${during.robots} robots fall from ${fmt.one(before.mean)} to ${fmt.one(during.mean)} points when they defend, a cost of about ${fmt.int(before.mean - during.mean)}. Robots that rarely defend average ${fmt.one(others.mean)}, so alliances give the job to robots that score less anyway.`
}
