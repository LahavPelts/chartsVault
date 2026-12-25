import { d3, frame, choose, legend, memory, tip, diverge, inkOn, C, fmt } from '../../../lib/vault.js'
import { groupBy } from '../../../lib/data.js'
import { mean, percentRanks, quantile } from '../../../lib/stats.js'

export const meta = {
  id: '2019-40',
  title: 'How good is this robot at each job, out of 100?',
  question: 'Which jobs should we give this robot, and which belong to a partner?',
  form: 'Percentile report',
  family: 'cards',
  data: ['scouting_4611_ohcl.csv', 'teams.csv'],
  scope: 'Buckeye Regional 2019, 90 qualification matches, the 24 robots of the playoffs to choose from',
  shape: '[{ team, name, job, value, percentile }] one row per robot and job',
  read: 'The number in the circle is a percentile: 90 means better than 90 of 100 robots at the event, 50 is the middle robot. Robots with the same average get the same number, so 0 a match can still give a 19. The same scale works for every job, so you can compare climbing with cargo. The real average per match is on the right. The word says which third of the robots it is in. Counted by scouts, who miss some cargo.',
  adapt: 'List next season’s jobs in JOBS as a function of one match. Keep 6 to 10 and put related jobs together.',
}

const EVENT = '2019ohcl', START = 1405, CLIMB = [0, 3, 6, 12]
const count = (r, pattern) => d3.sum(Object.keys(r).filter((k) => pattern.test(k)), (k) => r[k])
const JOBS = {
  'Hatch panels': (r) => count(r, /^(ss|tele).*hatch/), 'Cargo': (r) => count(r, /^(ss|tele).*cargo/),
  'Cargo ship': (r) => count(r, /^(ss|tele)_ship/), 'Low rocket': (r) => count(r, /^(ss|tele)_rocket.*low/),
  'Middle and high rocket': (r) => count(r, /^(ss|tele)_rocket.*(mid|high)/),
  'Sandstorm pieces': (r) => count(r, /^ss_/), 'Climb points': (r) => CLIMB[r.climb_level],
}
const pieces = (r) => count(r, /^(ss|tele)_/)

export function prepare({ scouting_4611_ohcl, teams }) {
  const robots = [...groupBy(scouting_4611_ohcl.filter((r) => r.showed_up), 'team')].map(([team, g]) => ({
    team, ...Object.fromEntries(Object.entries(JOBS).map(([job, value]) => [job, mean(g.map(value))])),
    'Pieces on a weak day': quantile(g.map(pieces), 0.25),   // three out of four matches are at least this good
  }))
  const jobs = Object.keys(robots[0]).filter((k) => k !== 'team'), scores = Object.fromEntries(jobs.map((job) => [job, percentRanks(robots.map((r) => r[job]))]))
  const rows = robots.flatMap((r, i) => {
    const about = teams.find((t) => t.event === EVENT && t.team === r.team)
    return about.alliance === null ? [] : jobs.map((job) => ({ team: r.team, name: about.name, job, value: r[job], percentile: Math.round(100 * scores[job][i]) }))
  })
  return d3.sort(rows, (d) => d.team !== START, (d) => d.team)
}

const THIRDS = [{ from: 67, word: 'Strong', color: C.s1 }, { from: 33, word: 'Usual', color: diverge([0, 50, 100])(65) }, { from: 0, word: 'Not its job', color: C.muted }]
const third = (d) => THIRDS.find((t) => d.percentile >= t.from)

export function draw(el, all) {
  const state = memory(el, { team: all[0].team }), rows = all.filter((d) => d.team === state.team), teams = [...new Set(all.map((d) => d.team))].sort((a, b) => a - b)
  const wide = el.clientWidth >= 520
  const f = frame(el, { height: rows.length * 44 + 52, margin: { top: 30, left: wide ? 150 : 16, right: wide ? 144 : 112, bottom: 22 } })
  choose(f, { label: 'Robot', options: teams, value: state.team }, (v) => { state.team = v; draw(el, all) })
  f.head.append('b').style('color', 'var(--ink)').text(rows[0].name)
  legend(f, THIRDS.map((t) => ({ label: t.word, color: t.color, shape: 'dot' })))

  const x = d3.scaleLinear([0, 100], [0, f.w]), y = d3.scaleBand(rows.map((d) => d.job), [0, f.h]), middle = (d) => y(d.job) + y.bandwidth() / 2 + (wide ? 0 : 8)
  const marks = f.g.append('g').attr('class', 'soft').selectAll('g').data([[0, '0'], [50, 'Middle robot'], [100, 'Best']]).join('g')
    .attr('transform', (d) => `translate(${x(d[0])},0)`)
  marks.append('line').attr('y1', -4).attr('y2', f.h).attr('stroke', C.grid)
  marks.append('text').attr('class', 'soft').attr('text-anchor', 'middle').attr('y', -12).text((d) => d[1])

  const row = f.g.append('g').selectAll('g').data(rows).join('g').attr('transform', (d) => `translate(0,${middle(d)})`)
  row.append('rect').attr('width', f.w).attr('y', -3).attr('height', 6).attr('rx', 3).attr('fill', C.faint)
  row.append('rect').attr('width', (d) => x(d.percentile)).attr('y', -3).attr('height', 6).attr('rx', 3).attr('fill', (d) => third(d).color)
  row.append('circle').attr('cx', (d) => x(d.percentile)).attr('r', 14).attr('fill', (d) => third(d).color).attr('stroke', C.surface).attr('stroke-width', 2)
  row.append('text').attr('class', 'strong').attr('text-anchor', 'middle').attr('x', (d) => x(d.percentile)).attr('y', 4)
    .style('fill', (d) => inkOn(third(d).color)).text((d) => d.percentile)
  row.append('text').attr('class', wide ? '' : 'soft').attr('x', wide ? -24 : -14).attr('y', wide ? 4 : -18).attr('text-anchor', wide ? 'end' : 'start')
    .style('font-size', wide ? '12px' : null).text((d) => d.job)
  row.append('text').attr('class', 'strong').attr('x', f.w + 24).attr('y', 4).text((d) => fmt.one(d.value))
  row.append('text').attr('class', 'soft').attr('x', f.w + 56).attr('y', 4).text((d) => third(d).word)
  const cover = row.append('rect').attr('x', -f.margin.left).attr('width', el.clientWidth).attr('y', -22).attr('height', 44).attr('fill', 'transparent')
  tip(cover, (d) => ({ title: `${d.team}: ${d.job.toLowerCase()}`, rows: [['Percentile', d.percentile, third(d).color], ['Average per match', fmt.one(d.value)]] }))
}

export function takeaway(all) {
  const rows = all.filter((d) => d.team === all[0].team), strong = rows
    .filter((d) => third(d) === THIRDS[0]), best = d3.greatest(rows, (d) => d.percentile), rest = d3.least(rows, (d) => d.percentile)
  return `${best.team} is in the top third for ${strong.length} of ${rows.length} jobs. Its best score is ${best.percentile} for ${best.job.toLowerCase()}, with ${fmt.one(best.value)} a match. For ${rest.job.toLowerCase()} it needs a partner.`
}
