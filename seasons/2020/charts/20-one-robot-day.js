import { d3, frame, xAxis, yAxis, refLine, legend, choose, memory, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy, top } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2020-20',
  title: 'What did this robot do in each match?',
  question: 'How many power cells did one robot score in every match, and did it hang at the end?',
  form: 'Lollipop timeline',
  family: 'time',
  data: 'scouting_6328_chezy2021.csv',
  scope: 'Chezy Champs, off-season event in October 2021, the 12 best scorers, one robot at a time',
  shape: '[{ team, match, cells, hang }] one row per robot per match, best scorer first',
  read: 'One stem is one match, placed by match number, so a wide gap means a long wait. Its height is the number of power cells (balls) the robot scored, auto and teleop together. The marks under the axis show the endgame: filled for a hang, hollow for a try that failed, nothing if the robot did not try. Counted by scouts.',
  adapt: 'Any count per match works as the stem, any yes/no as the mark. Set COUNT and the hang line in prepare().',
}

const TOP = 12
const COUNT = 'cells'

export function prepare({ scouting_6328_chezy2021 }) {
  const robots = [...groupBy(scouting_6328_chezy2021, 'team').values()]
  return top(robots, TOP, (g) => mean(g.map((r) => r[COUNT]))).flatMap((g) => sortBy(g, 'match_number').map((r) => ({
    team: r.team, match: r.match_number, cells: r[COUNT], hang: r.climbed ? 'hung' : r.climb_attempted ? 'tried, did not hang' : 'no try',
  })))
}

export function draw(el, rows, ctx) {
  const state = memory(el, { team: rows[0].team })
  const own = rows.filter((d) => d.team === state.team), average = mean(own.map((d) => d.cells)), best = d3.greatest(own, (d) => d.cells)
  const f = frame(el, { height: 400, margin: { top: 30, bottom: 74, right: 58 } })
  const x = d3.scaleLinear([1, d3.max(rows, (d) => d.match)], [10, f.w - 10]), y = d3.scaleLinear([0, d3.max(rows, (d) => d.cells)], [f.h, 0]).nice()

  choose(f, { label: 'Robot', options: [...new Set(rows.map((d) => d.team))], value: state.team }, (team) => { state.team = team; draw(el, rows, ctx) })
  legend(f, [{ label: 'hung', color: C.s2, shape: 'dot' }, { label: 'tried, did not hang', color: C.s2, shape: 'ring' }])
  xAxis(f, x, { label: 'Match number', at: f.h + 32, values: own.map((d) => d.match), format: (v) => v })
    .selectAll('.tick text').style('display', (v, i) => (f.w < 500 && i % 2 ? 'none' : null))
  yAxis(f, y, { label: 'Power cells scored' })
  refLine(f, { y: average, scale: y })
  f.g.append('text').attr('class', 'soft').attr('x', f.w + 6).attr('y', y(average) - 2).text('average')
  f.g.append('text').attr('class', 'strong').attr('x', f.w + 6).attr('y', y(average) + 12).text(fmt.one(average))

  const marks = f.g.append('g').selectAll('g').data(own).join('g').attr('transform', (d) => `translate(${x(d.match)},0)`)
  marks.append('line').attr('y1', f.h).attr('y2', (d) => y(d.cells)).attr('stroke', C.s1).attr('stroke-width', 2)
  marks.append('circle').attr('cy', (d) => y(d.cells)).attr('r', 7).attr('fill', C.s1)
  marks.filter((d) => d.hang !== 'no try').append('circle').attr('cy', f.h + 17).attr('r', 5).attr('stroke', C.s2).attr('stroke-width', 2)
    .attr('fill', (d) => (d.hang === 'hung' ? C.s2 : C.surface))
  marks.append('rect').attr('x', -9).attr('width', 18).attr('height', f.h + 28).attr('fill', 'transparent')
  f.g.append('text').attr('class', 'strong halo').attr('x', x(best.match)).attr('y', y(best.cells) - 13).attr('text-anchor', 'middle').style('font-size', '13px').text(best.cells)
  f.g.append('text').attr('class', 'soft').attr('x', -6).attr('y', f.h + 21).attr('text-anchor', 'end').text('Hang')
  f.g.append('line').attr('x2', f.w).attr('y1', f.h).attr('y2', f.h).attr('stroke', C.axis)
  tip(marks, (d) => ({ title: `${d.team} in match ${d.match}`, rows: [['Power cells', d.cells], ['Endgame', d.hang]] }))
}

export function takeaway(rows) {
  const own = rows.filter((d) => d.team === rows[0].team), cells = own.map((d) => d.cells), hung = own.filter((d) => d.hang === 'hung').length
  const best = d3.greatest(own, (d) => d.cells)
  return `${own[0].team} is the event’s best scorer with ${fmt.one(mean(cells))} power cells per match. It never scored fewer than ${d3.min(cells)}, reached ${best.cells} ` +
    `in match ${best.match}, and hung in ${hung} of ${own.length} matches.`
}
