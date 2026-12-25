import { d3, frame, tip, C, fmt } from '../../../lib/vault.js'

export const meta = {
  id: '2016-35',
  title: 'What does it take to earn four ranking points?',
  question: 'What has to go right in one match, and how likely is each step?',
  form: 'Probability tree',
  family: 'prediction',
  data: 'matches.csv',
  scope: 'Silicon Valley Regional 2016, 85 qualification matches with a winner',
  shape: '[{ path, steps, chance, count, points }] one row per end of the tree',
  read: 'Start on the left and follow the branches. The number on a branch is the chance of that step once the steps before it have happened. Multiply the numbers along a path to get the chance at its end. Ranking points (RP) decide who picks partners for the playoffs: 2 for a win, 1 for a breach (four of five defenses damaged) and 1 for a capture (tower beaten, all robots at it).',
  adapt: 'List next season’s ranking points in STEPS with their value and the test on a match row. Three steps fit well, four are too many.',
}

const EVENT = '2016casj'
const STEPS = [
  { yes: 'Win', no: 'Loss', points: 2, test: (m) => m.result === 'W' },
  { yes: 'Breach', no: 'No breach', points: 1, test: (m) => m.rp1 === 1 },
  { yes: 'Capture', no: 'No capture', points: 1, test: (m) => m.rp2 === 1 },
]

export function prepare({ matches }) {
  const played = matches.filter((m) => m.event === EVENT && m.level === 'qm' && m.result !== 'T')
  let ends = [{ path: [], steps: [], points: 0, group: played }]
  for (const s of STEPS) {
    ends = ends.flatMap((e) => [true, false].map((ok) => {
      const group = e.group.filter((m) => s.test(m) === ok)
      return { path: [...e.path, ok ? s.yes : s.no], steps: [...e.steps, e.group.length ? group.length / e.group.length : 0], points: e.points + (ok ? s.points : 0), group }
    }))
  }
  return ends.map(({ group, path, ...e }) => ({ path: path.join(', '), ...e, chance: group.length / played.length, count: group.length }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 30, right: 4, bottom: 6, left: 10 } })
  const small = f.w < 520, depth = STEPS.length, best = d3.max(rows, (d) => d.points), row = f.h / rows.length, end = small ? 70 : 170, x = d3.scaleLinear([0, depth], [0, f.w - end - (small ? 0 : 60)])
  // every node covers a block of ends; its height is the middle of that block
  const nodes = d3.range(1, depth + 1).flatMap((level) => {
    const size = rows.length / 2 ** level
    return d3.range(2 ** level).map((i) => {
      const inside = rows.slice(i * size, (i + 1) * size)
      return {
        level, y: (i + 0.5) * size * row, from: (Math.floor(i / 2) + 0.5) * 2 * size * row,
        name: inside[0].path.split(', ')[level - 1], p: inside[0].steps[level - 1],
        chance: d3.sum(inside, (d) => d.chance), count: d3.sum(inside, (d) => d.count), top: inside.some((d) => d.points === best),
      }
    })
  })
  const x0 = (n) => x(n.level - 1), x1 = (n) => x(n.level), bend = (n) => x0(n) + (small ? 12 : 26)
  const color = (n) => (n.top ? C.s1 : C.axis)

  f.g.append('g').attr('fill', 'none').attr('stroke-linejoin', 'round').selectAll('path').data(d3.sort(nodes, (n) => n.top)).join('path')
    .attr('d', (n) => `M${x0(n)},${n.from}L${bend(n)},${n.y}H${x1(n)}`).attr('stroke', color).attr('stroke-width', (n) => (n.top ? 4 : 1.5))
  const dots = f.g.append('g').selectAll('circle').data(nodes).join('circle').attr('cx', x1).attr('cy', (n) => n.y).attr('r', (n) => (n.top ? 6 : 4)).attr('fill', color).attr('stroke', C.surface).attr('stroke-width', 2)
  f.g.append('circle').attr('cy', f.h / 2).attr('r', 6).attr('fill', C.s1).attr('stroke', C.surface).attr('stroke-width', 2)

  const text = f.g.append('g').style('pointer-events', 'none').selectAll('g').data(nodes).join('g').attr('transform', (n) => `translate(${bend(n) + 3},${n.y})`)
  text.append('text').attr('y', -7).attr('class', (n) => (n.top ? 'strong' : n.count ? '' : 'soft')).style('font-size', small ? '10.5px' : '12px').text((n) => n.name)
  text.append('text').attr('y', 16).attr('class', (n) => (n.top ? 'strong' : 'soft')).style('font-size', (n) => (n.top && !small ? '14px' : '11px')).text((n) => fmt.pct(n.p))

  const cx = f.w - end + (small ? 40 : 60), px = f.w - (small ? 22 : 64)
  f.g.append('text').attr('class', 'soft').attr('x', cx).attr('y', -14).attr('text-anchor', 'end').text('Chance')
  f.g.append('text').attr('class', 'soft').attr('x', f.w).attr('y', -14).attr('text-anchor', 'end').text(small ? 'RP' : 'Ranking points')
  const ends = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(0,${(i + 0.5) * row})`)
  ends.append('rect').attr('x', f.w - end + 4).attr('y', -row / 2 + 3).attr('width', end - 4).attr('height', row - 6).attr('rx', 3).attr('fill', (d) => (d.points === best ? C.faint : 'transparent'))
  ends.append('text').attr('class', (d) => (d.points === best ? 'strong' : d.count ? '' : 'soft')).attr('x', cx).attr('y', 5).attr('text-anchor', 'end').style('font-size', (d) => (d.points === best && !small ? '16px' : '12px')).text((d) => fmt.pct(d.chance))
  if (small) ends.append('text').attr('x', f.w - 5).attr('y', 5).attr('text-anchor', 'end').attr('class', (d) => (d.points === best ? 'strong' : '')).style('font-size', '12px').text((d) => d.points)
  else ends.selectAll('circle').data((d) => d3.range(best).map((i) => i < d.points)).join('circle').attr('cx', (on, i) => px + i * 14).attr('r', 4.5).attr('fill', (on) => (on ? C.s1 : 'none')).attr('stroke', (on) => (on ? C.s1 : C.axis))
  tip(ends, (d) => ({ title: d.path, rows: [['Ranking points', d.points], ['Chance', fmt.pct1(d.chance)], ['Alliances', d.count]] }))
  tip(dots, (n) => ({ title: n.name, rows: [['Chance of this step', fmt.pct(n.p)], ['Chance to get here', fmt.pct1(n.chance)], ['Alliances', n.count]] }))
}

export function takeaway(rows) {
  const best = d3.greatest(rows, (d) => d.points), names = best.path.split(', '), hard = d3.minIndex(best.steps), average = d3.sum(rows, (d) => d.points * d.chance)
  return `Only ${fmt.pct(best.chance)} of alliances got all ${best.points} points: ${best.steps.map((p) => fmt.pct(p)).join(' × ')}. The hardest step is the ${names[hard].toLowerCase()}: it worked only ${fmt.pct(best.steps[hard])} of the time${hard ? `, even after ${names.slice(0, hard).map((n) => `a ${n.toLowerCase()}`).join(' and ')}` : ''}. The average alliance got ${fmt.one(average)} points.`
}
