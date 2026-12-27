import { d3, frame, xAxis, yAxis, legend, tip, roomFor, C, fmt } from '../../../lib/vault.js'
import { groupBy, top } from '../../../lib/data.js'
import { kde, mean } from '../../../lib/stats.js'

export const meta = {
  id: '2025-12',
  title: 'What is a normal match for this robot?',
  question: 'Which score should we expect most often, and how far can a match be from it?',
  form: 'Highest-density bar',
  family: 'distribution',
  data: 'scouting_195.csv',
  scope: 'Hartford district event 2025, 10 of the best scorers, 11 or 12 qualification matches each',
  shape: '[{ team, average, mode, half: [low, high], most: [low, high], values }] one row per robot',
  read: 'Points are what a robot scored in auto and teleop, without the climb, counted by scouts. The small lines are the real matches. The thick bar is the shortest range that holds at least half of them, so it sits where matches pile up. The thin bar holds at least 90%, so one strange match can stay outside. The dot is the most likely score, the highest point of a smooth curve through all matches, looked for inside the thick bar. With 11 matches all of this is rough.',
  adapt: 'Any number you have for every match works. Change VALUE. Use at least 8 matches per robot.',
}

const ROBOTS = 10
const VALUE = (r) => r.scouted_auto_points + r.scouted_tele_points

/** Shortest range that holds a share of the sorted values: try every start and keep the narrowest. */
function shortest(values, share) {
  const size = Math.ceil(share * values.length)
  const starts = d3.range(values.length - size + 1), i = d3.least(starts, (k) => values[k + size - 1] - values[k])
  return [values[i], values[i + size - 1]]
}

export function prepare({ scouting_195 }) {
  const robots = [...groupBy(scouting_195.filter((r) => r.tele_coral !== null), 'team')].map(([team, g]) => {
    const values = d3.sort(g.map(VALUE)), half = shortest(values, 0.5)
    const smooth = kde(values), grid = d3.range(half[0], half[1] + 0.25, 0.25)
    return { team, average: mean(values), mode: grid[d3.maxIndex(grid, smooth)], half, most: shortest(values, 0.9), values }
  })
  return d3.sort(top(robots, ROBOTS, 'average'), (d) => -d.mode)
}

const range = ([low, high]) => `${fmt.int(low)} to ${fmt.int(high)}`

export function draw(el, rows) {
  const f = frame(el, { height: 60 + rows.length * 38, margin: { top: 6, left: roomFor(rows.map((d) => d.team)), right: 18 } })
  const x = d3.scaleLinear([0, d3.max(rows, (d) => Math.max(d.most[1], d.values.at(-1)))], [0, f.w]).nice(), y = d3.scaleBand(rows.map((d) => d.team), [0, f.h])
  legend(f, [{ label: 'Most likely', color: C.ink, shape: 'dot' }, { label: 'Half of the matches', color: C.s1 }, { label: '90% of the matches', color: 'var(--q3)' }, { label: 'One match', color: C.ink2, shape: 'line' }])
  xAxis(f, x, { label: 'Points scored per match, without the climb', grid: true })
  yAxis(f, y)

  const row = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(0,${y(d.team) + y.bandwidth() / 2})`)
  row.append('rect').attr('y', -y.bandwidth() / 2).attr('width', f.w).attr('height', y.bandwidth()).attr('fill', 'transparent')
  const band = (key, high, fill) => row.append('rect').attr('x', (d) => x(d[key][0])).attr('width', (d) => x(d[key][1]) - x(d[key][0])).attr('y', -high / 2 - 3)
    .attr('height', high).attr('rx', 3).attr('fill', fill)
  band('most', 8, 'var(--q3)')
  band('half', 16, C.s1)
  row.append('circle').attr('cx', (d) => x(d.mode)).attr('cy', -3).attr('r', 5).attr('fill', C.ink).attr('stroke', C.surface).attr('stroke-width', 2)
  row.append('g').selectAll('line').data((d) => d.values).join('line').attr('x1', x).attr('x2', x).attr('y1', 8).attr('y2', 14).attr('stroke', C.ink2).attr('stroke-width', 1.5)
  tip(row, (d) => ({ title: `Team ${d.team}`, rows: [['Most likely', fmt.int(d.mode)], ['Half of the matches', range(d.half)], ['90% of the matches', range(d.most)], ['Matches', d.values.length]] }))
}

export function takeaway(rows) {
  const size = (d) => d.half[1] - d.half[0], steady = d3.least(rows, size), wild = d3.greatest(rows, size)
  return `${steady.team} is the easiest to plan with: half of its matches lie in the range ${range(steady.half)} points. For ${wild.team} the same share needs ${range(wild.half)}, a range ${fmt.one(size(wild) / size(steady))} times as wide.`
}
