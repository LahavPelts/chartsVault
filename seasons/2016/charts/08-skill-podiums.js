import { d3, frame, yAxis, bar, tip, inkOn, C, fmt } from '../../../lib/vault.js'
import { dropMissing, groupBy, rank, summarise } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2016-08',
  title: 'Who is best at each job?',
  question: 'Which three robots lead in crossings, high goals and low goals?',
  form: 'Podium columns',
  family: 'ranking',
  data: 'scouting_citrus1678.csv',
  scope: 'Central Valley Regional 2016, 82 qualification matches',
  shape: '[{ job, place, team, value, matches }] three rows per job',
  read: 'One podium per job: first place in the middle, second on the left, third on the right. Column height is the average per match, and all three podiums use the same scale. The numbers were counted by people watching, who miss some, so real values are a little higher. A robot plays only about 10 matches at an event, so a small gap can be luck.',
  adapt: 'List next season’s jobs in JOBS as [name, columns to add up]. Give all jobs the same unit, or their heights cannot be compared.',
}

const EVENT = '2016cama'
const JOBS = {
  'Crossings': ['auto_cross_success', 'tele_cross_success'],
  'High goals': ['auto_high_made', 'tele_high_made'],
  'Low goals': ['auto_low_made', 'tele_low_made'],
}
const STEPS = [1, 0, 2]   // where 1st, 2nd and 3rd stand, from the left

export function prepare({ scouting_citrus1678 }) {
  const seen = dropMissing(scouting_citrus1678.filter((r) => r.event === EVENT), Object.values(JOBS).flat())
  return Object.entries(JOBS).flatMap(([job, columns]) => {
    const robots = summarise(seen, 'team', { value: (g) => mean(g.map((r) => d3.sum(columns, (c) => r[c]))), matches: (g) => g.length })
    return rank(robots, 'value', { name: 'place' }).slice(0, 3).map(({ team, value, matches, place }) => ({ job, place, team, value, matches }))
  })
}

export function draw(el, rows) {
  const f = frame(el, { height: 380, margin: { top: 34, left: 30, right: 4, bottom: 44 } }), wide = f.w > 500
  const jobs = groupBy(rows, 'job'), x0 = d3.scaleBand([...jobs.keys()], [0, f.w]).paddingInner(0.12).paddingOuter(0.04)
  const x1 = d3.scaleBand([0, 1, 2], [0, x0.bandwidth()]).paddingInner(0.04)
  const y = d3.scaleLinear([0, 1.04 * d3.max(rows, (d) => d.value)], [f.h, 0])

  yAxis(f, y, { label: 'Average per match' })
  const steps = [...jobs.values()].flatMap((g) => g.map((d, i) => ({ ...d, left: x0(d.job) + x1(STEPS[i]), first: i === 0 })))
  const fill = (d) => (d.first ? C.s1 : C.muted), middle = (d) => d.left + x1.bandwidth() / 2
  const marks = f.g.append('g').selectAll('path').data(steps).join('path')
    .attr('d', (d) => bar(d.left, y(d.value), x1.bandwidth(), f.h - y(d.value), 'up')).attr('fill', fill)
  const write = (cls, at, text, size) => f.g.append('g').style('pointer-events', 'none').selectAll('text').data(steps).join('text')
    .attr('class', cls).attr('text-anchor', 'middle').attr('x', middle).attr('y', at).style('font-size', size + 'px').text(text)
  write('strong', (d) => y(d.value) - 7, (d) => fmt.one(d.value), 12)
  write('strong', (d) => y(d.value) + (wide ? 27 : 19), (d) => d.place, wide ? 20 : 13).style('fill', (d) => (d.first ? inkOn(C.s1) : C.ink))
  write((d) => (d.first ? 'strong' : null), f.h + 16, (d) => d.team, wide ? 12 : 10)
  f.g.append('g').selectAll('text').data([...jobs.keys()]).join('text').attr('class', 'strong').attr('text-anchor', 'middle').style('font-size', '13px')
    .attr('x', (d) => x0(d) + x0.bandwidth() / 2).attr('y', f.h + 38).text((d) => d)
  tip(marks, (d) => ({ title: `Team ${d.team}`, rows: [[d.job, `${fmt.one(d.value)} per match`], ['Place', fmt.nth(d.place)], ['Matches', d.matches]] }))
}

export function takeaway(rows) {
  const jobs = [...groupBy(rows, 'job')].map(([job, g]) => ({ job: job.toLowerCase(), lead: g[0].team, gap: g[0].value - g[2].value }))
  const places = [...groupBy(rows, 'team')], most = d3.max(places, ([, g]) => g.length), open = d3.least(jobs, (d) => d.gap)
  const busy = places.filter(([, g]) => g.length === most).map(([team]) => team)
  const start = most === 1 ? 'Every podium has three different robots' : `${busy.join(' and ')} ${busy.length === 1 ? 'stands' : 'each stand'} on ${most} of ${jobs.length} podiums`
  return `${start}. First places go to ${jobs.map((d) => `${d.lead} (${d.job})`).join(', ')}. The closest race is ${open.job}: only ${fmt.one(open.gap)} per match between first and third.`
}
