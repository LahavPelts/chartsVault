import { d3, frame, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy, uniqueBy } from '../../../lib/data.js'
import { mean, quantile, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2024-02',
  title: 'Who covers which job?',
  question: 'Which robots do many jobs well, and which jobs are still open in our alliance?',
  form: 'Harvey balls table',
  family: 'comparison',
  data: ['scouting_wildstang.csv', 'teams.csv'],
  scope: 'Midwest Regional 2024, the 12 most complete of 50 robots, scouted by people',
  shape: '[{ team, name, total, jobs: [{ job, value, level }] }] one row per robot, most complete first',
  read: 'An empty circle means the robot never did this job. The robots that did it are split into four equal groups: a quarter circle is the weakest group, a full circle is the best one. Only 4 of the 50 robots ever scored in the trap, so in that column each circle is a single robot. A passed note is thrown to a partner instead of scored.',
  adapt: 'List next season’s jobs in JOBS. Each one is a number per robot and match.',
}

const EVENT = '2024ilch'
const SHOW = 12
const JOBS = {
  'Auto': { value: (r) => r.auto_speaker_made + r.auto_amp_made, unit: ' notes' },
  'Speaker': { value: (r) => r.tele_speaker_made, unit: ' notes' },
  'Amp': { value: (r) => r.tele_amp_made, unit: ' notes' },
  'Passing': { value: (r) => r.passes, unit: ' passes' },
  'Climb': { value: (r) => 100 * (r.endgame === 'climbed'), unit: '% of matches' },
  'Trap': { value: (r) => r.trap_made, unit: ' notes' },
}

export function prepare({ scouting_wildstang, teams }) {
  const robots = [...groupBy(scouting_wildstang.filter((r) => r.event === EVENT && !r.set_aside_by_team), 'team')]
  const names = new Map(uniqueBy(teams, 'team').map((t) => [t.team, t.name]))
  const jobs = Object.entries(JOBS).map(([job, { value, unit }]) => {
    const averages = robots.map(([, g]) => mean(g.map(value))), active = averages.filter((v) => v > 0)
    const limits = [0.25, 0.5, 0.75].map((p) => quantile(active, p))
    return averages.map((v) => ({ job, unit, value: v, level: v > 0 ? 1 + limits.filter((limit) => v >= limit).length : 0 }))
  })
  const rows = robots.map(([team], i) => { const mine = jobs.map((j) => j[i]); return { team, name: names.get(team), total: sum(mine.map((j) => j.level)), jobs: mine } })
  return sortBy(rows, (d) => d.total + d.jobs[1].value / 100, 'desc').slice(0, SHOW)   // ties: more speaker notes first
}

export function draw(el, rows) {
  const jobs = rows[0].jobs.map((j) => j.job), wide = (el.clientWidth || 720) > 560, step = 32, r = 10
  const f = frame(el, { height: 34 + rows.length * step, margin: { top: 30, right: 4, bottom: 4, left: 4 } })
  const left = wide ? 190 : 48, x = d3.scalePoint(jobs, [left, f.w]).padding(0.5), y = (i) => (i + 0.5) * step
  const slice = d3.arc().innerRadius(0).outerRadius(r).startAngle(0).endAngle((j) => (j.level / 4) * 2 * Math.PI)
  const ball = (g) => {
    g.append('circle').attr('r', r).attr('fill', C.surface).attr('stroke', C.s1).attr('stroke-width', 1.5)
    g.append('path').attr('d', slice).attr('fill', C.s1).style('pointer-events', 'none')
  }

  const key = f.head.append('div').attr('class', 'vc-legend').selectAll('span').data(['never did it', 'weakest quarter', 'below the middle', 'above the middle', 'best quarter']).join('span')
  key.append('svg').attr('width', 24).attr('height', 24).append('g').attr('transform', 'translate(12,12)').datum((d, level) => ({ level })).call(ball)
  key.append('em').style('font-style', 'normal').text((d) => d)

  f.g.append('g').selectAll('text').data(jobs).join('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('x', x).attr('y', -12).text((d) => d)
  f.g.append('g').selectAll('line').data(d3.range(rows.length + 1)).join('line').attr('x2', f.w).attr('y1', (i) => i * step).attr('y2', (i) => i * step).attr('stroke', (i) => (i ? C.grid : C.axis))
  const line = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d, i) => `translate(0,${y(i)})`)
  line.append('text').attr('class', 'strong').attr('x', 4).attr('y', 4).text((d) => d.team)
  if (wide) line.append('text').attr('class', 'soft').attr('x', 44).attr('y', 4).text((d) => d.name)
  const balls = line.append('g').selectAll('g').data((d) => d.jobs.map((j) => ({ ...j, team: d.team, name: d.name }))).join('g').attr('transform', (j) => `translate(${x(j.job)},0)`).call(ball)
  tip(balls, (j) => ({ title: `${j.team} ${j.name}`, rows: [[j.job, fmt.one(j.value) + j.unit]] }))
}

export function takeaway(rows) {
  const full = (d) => d.jobs.filter((j) => j.level === 4).length, best = rows[0]
  const rare = rows[0].jobs.map((j, i) => ({ job: j.job, never: rows.filter((d) => d.jobs[i].level === 0).length })).reduce((a, b) => (b.never > a.never ? b : a))
  return `${best.team} is in the best quarter for ${full(best)} of ${best.jobs.length} jobs. The hardest job to cover is the ${rare.job.toLowerCase()}: ${rare.never} of these ${rows.length} robots never did it.`
}
