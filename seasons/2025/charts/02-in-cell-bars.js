import { d3, panel, tip, C, fmt } from '../../../lib/vault.js'
import { summarise, top } from '../../../lib/data.js'
import { mean } from '../../../lib/stats.js'

export const meta = {
  id: '2025-02',
  title: 'Who does what, in one table?',
  question: 'Which robots are good at the same job, and which are the specialists?',
  form: 'Table with in-cell bars',
  family: 'comparison',
  data: 'scouting_195.csv',
  scope: 'Hartford district event 2025, the 14 highest-scoring robots, 11 or 12 qualification matches each',
  shape: '[{ team, matches, points, jobs: { "L4": 5.4, ... } }] one row per robot, best first',
  read: 'Read across for one robot, down for one job. Each column has its own scale: the longest bar is the best of these robots at that job, and it is orange. Coral and algae are pieces per match, L1 to L4 are the four levels of the reef in the driver period, and deep climb is the share of matches with a climb on the low cage. The last column is everything the robot scored, climbing and parking included. The numbers were counted by scouts, who missed about one teleop point in eleven.',
  adapt: 'List next season’s jobs in JOBS, each with a function that gives one number per match. Six columns fit on a phone.',
}

const ROBOTS = 14
const JOBS = {
  'Auto coral': (r) => r.auto_coral,
  'L4': (r) => r.tele_coral_l4,
  'L1 to L3': (r) => r.tele_coral_l1 + r.tele_coral_l2 + r.tele_coral_l3,
  'Algae scored': (r) => r.auto_algae_processor + r.tele_algae_processor + r.auto_algae_net + r.tele_algae_net,
  'Deep climb': (r) => +(r.endgame === 'deep'),
}
const PERCENT = ['Deep climb']
const CAGE = { deep: 12, shallow: 6, parked: 2, failed_deep: 2, failed_shallow: 2 }   // a failed climb still counts as parked

export function prepare({ scouting_195 }) {
  const robots = summarise(scouting_195.filter((r) => r.tele_coral !== null), 'team', {
    matches: (g) => g.length,
    points: (g) => mean(g.map((r) => r.scouted_auto_points + r.scouted_tele_points + (CAGE[r.endgame] ?? 0))),
    jobs: (g) => Object.fromEntries(Object.entries(JOBS).map(([job, value]) => [job, mean(g.map(value))])),
  })
  return top(robots, ROBOTS, 'points')
}

const show = (job, v) => (PERCENT.includes(job) ? fmt.pct(v) : fmt.one(v))
const best = (rows, job) => d3.greatest(rows, (d) => d.jobs[job])

export function draw(el, rows) {
  const wide = el.clientWidth > 500, jobs = Object.keys(rows[0].jobs), pad = wide ? '4px 10px' : '4px 4px'
  const table = panel(el).append('table').style('table-layout', 'fixed')
  const head = table.append('thead').append('tr').selectAll('th').data(['Team', ...jobs, 'Points a match']).join('th')
    .style('padding', pad).style('vertical-align', 'bottom').style('text-align', (d, i) => (i && i <= jobs.length ? 'left' : null)).text((d) => d)
  head.filter((d, i) => i === 0).style('width', wide ? '54px' : '40px')
  head.filter((d, i) => i > jobs.length).style('width', wide ? '64px' : '42px')

  const row = table.append('tbody').selectAll('tr').data(rows).join('tr')
  row.append('td').style('padding', pad).style('font-weight', 650).text((d) => d.team)
  const cell = row.selectAll('td.job').data((d) => jobs.map((job) => ({ ...d, job, value: d.jobs[job], share: d.jobs[job] / (best(rows, job).jobs[job] || 1) }))).join('td')
    .style('padding', pad)
  const line = cell.append('div').style('display', 'flex').style('flex-direction', wide ? 'row' : 'column').style('align-items', wide ? 'center' : 'stretch').style('gap', wide ? '8px' : '2px')
  line.append('span').style('width', wide ? '32px' : null).style('flex', 'none').style('text-align', wide ? 'right' : 'left').style('font-size', wide ? null : '11px')
    .style('font-weight', (d) => (d.share === 1 ? 650 : 400)).style('color', (d) => (d.value ? 'var(--ink)' : 'var(--ink-2)')).text((d) => show(d.job, d.value))
  line.append('span').style('flex', wide ? 1 : null).append('span').style('display', 'block').style('height', wide ? '13px' : '7px').style('border-radius', '0 3px 3px 0')
    .style('width', (d) => `${100 * d.share}%`).style('background', (d) => (d.share === 1 ? C.s2 : C.s1))
  row.append('td').style('padding', pad).style('font-weight', 650).text((d) => fmt.one(d.points))
  tip(cell, (d) => ({ title: `${d.team}, ${d.job.toLowerCase()}`, rows: [['Per match', show(d.job, d.value)], ['Best here', `${show(d.job, best(rows, d.job).jobs[d.job])} (${best(rows, d.job).team})`], ['Matches', d.matches]] }))
}

export function takeaway(rows) {
  const jobs = Object.keys(rows[0].jobs), leaders = new Set(jobs.map((job) => best(rows, job).team))
  const algae = best(rows, 'Algae scored'), others = d3.max(rows.filter((d) => d !== algae), (d) => d.jobs['Algae scored'])
  const spread = leaders.size > 1 ? `No robot is best at everything: ${leaders.size} different robots lead the ${jobs.length} jobs` : `${[...leaders][0]} leads all ${jobs.length} jobs`
  return `${spread}. ${algae.team} is the specialist, with ${fmt.one(algae.jobs['Algae scored'])} algae a match when the next robot here scores ${fmt.one(others)}.`
}
