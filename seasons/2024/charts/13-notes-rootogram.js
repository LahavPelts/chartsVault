import { d3, frame, xAxis, yAxis, legend, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2024-13',
  title: 'Is scoring steady, or does it come in bursts?',
  question: 'Does a robot that averages five notes really score about five, or sometimes none and sometimes twelve?',
  form: 'Hanging rootogram',
  family: 'distribution',
  data: 'scouting_wildstang.csv',
  scope: 'Newton division 2024, the robots that average 4 to 7 notes, qualification matches, scouted by people',
  shape: '[{ notes, real, steady, away, fed }] one row per number of notes: how many matches had it, and how many steady robots would have; away and fed = real matches spent on other jobs, or picking up notes near the goals',
  read: 'The curve is what we would see if every robot kept its own average and only luck changed the result (called a Poisson curve). The bars hang down from it and are as long as the real number of matches. A bar that stops above the zero line happened less than expected, one that goes below it happened more. The scale uses square roots, so small differences at the ends stay visible. Robots that broke down are left out.',
  adapt: 'Works for anything you count per match: notes, cycles, fouls. Change AVERAGE to choose which robots are compared.',
}

const EVENT = '2024new'
const AVERAGE = [4, 7]
const HIGH = 13   // a very good match
const AWAY = ['feeder', 'source_defender', 'blocker'], FED = 'cleanup'   // jobs that score little, and the job of picking up notes near the goals

export function prepare({ scouting_wildstang }) {
  const played = scouting_wildstang.filter((r) => r.event === EVENT && !r.set_aside_by_team && !r.broke_down)
  const robots = [...groupBy(played, 'team').values()].map((g) => g.map((r) => ({ notes: r.tele_speaker_made + r.tele_amp_made, role: r.role })))
    .map((runs) => ({ runs, average: mean(runs.map((r) => r.notes)) })).filter((d) => d.average >= AVERAGE[0] && d.average <= AVERAGE[1])
  const runs = robots.flatMap((d) => d.runs), count = (notes, jobs) => runs.filter((r) => r.notes === notes && (!jobs || jobs.includes(r.role))).length
  const poisson = (k, average) => Math.exp(-average) * d3.range(1, k + 1).reduce((p, i) => (p * average) / i, 1)
  return d3.range(0, d3.max(runs, (r) => r.notes) + 1).map((notes) => ({
    notes, real: count(notes), steady: d3.sum(robots, (d) => d.runs.length * poisson(notes, d.average)), away: count(notes, AWAY), fed: count(notes, [FED]),
  }))
}

export function draw(el, rows) {
  const f = frame(el, { height: 440, margin: { top: 24, left: 40, right: 10 } }), root = Math.sqrt
  const x = d3.scaleBand(rows.map((d) => d.notes), [0, f.w]).padding(0.22), low = (d) => root(d.steady) - root(d.real)
  const y = d3.scaleLinear([d3.min(rows, low) - 0.3, d3.max(rows, (d) => root(d.steady)) + 0.2], [f.h, 0]), w = x.bandwidth(), mid = (d) => x(d.notes) + w / 2

  legend(f, [{ label: 'Real matches', color: C.s1 }, { label: 'More often than expected', color: C.s2 }, { label: 'If scoring were steady', color: C.ink, shape: 'line' }])
  yAxis(f, y, { label: 'Number of matches (square root scale)', values: [0, 1, 5, 10, 20, 30, 40, 60, 80, 100].filter((n) => root(n) < y.domain()[1]).map(root), format: (v) => fmt.int(v * v) })
  xAxis(f, x, { label: 'Notes scored in one match, while driving' }).select('.domain').remove()
  f.g.append('g').selectAll('rect').data(rows).join('rect').attr('fill', C.s1).attr('x', (d) => x(d.notes)).attr('width', w)
    .attr('y', (d) => y(root(d.steady))).attr('height', (d) => y(Math.max(0, low(d))) - y(root(d.steady)))
  f.g.append('g').selectAll('rect').data(rows.filter((d) => low(d) < 0)).join('rect').attr('fill', C.s2).attr('x', (d) => x(d.notes)).attr('width', w)
    .attr('y', y(0) + 1).attr('height', (d) => Math.max(0, y(low(d)) - y(0) - 1))
  f.g.append('line').attr('x2', f.w).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', C.ink).attr('stroke-width', 1.5)
  f.g.append('path').attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 2).attr('d', d3.line(mid, (d) => y(root(d.steady))).curve(d3.curveMonotoneX)(rows))
  f.g.append('g').selectAll('circle').data(rows).join('circle').attr('cx', mid).attr('cy', (d) => y(root(d.steady))).attr('r', 4).attr('fill', C.ink).attr('stroke', C.surface).attr('stroke-width', 1.5)
  const hits = f.g.append('g').selectAll('rect').data(rows).join('rect').attr('x', (d) => x(d.notes) - 2).attr('width', w + 4).attr('height', f.h).attr('fill', 'transparent')
  tip(hits, (d) => ({ title: d.notes === 1 ? '1 note' : `${d.notes} notes`, rows: [['Real matches', d.real, C.s1], ['If scoring were steady', d.steady < 0.1 ? 'less than 0.1' : fmt.one(d.steady), C.ink], ...(d.real ? [['Passing or defending', d.away], ['Picking up near the goals', d.fed]] : [])] }))
}

export function takeaway(rows) {
  const zero = rows[0], add = (key) => d3.sum(rows.filter((d) => d.notes >= HIGH), (d) => d[key])
  return `Scoring jumps when the job changes. ${zero.real} of ${d3.sum(rows, (d) => d.real)} matches ended with no note, where steady robots would have ${fmt.int(zero.steady)}. In ${zero.away} of them the robot passed or defended. ${add('real')} had ${HIGH} or more; in ${add('fed')} of those it collected notes near the goals.`
}
