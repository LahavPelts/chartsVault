import { panel, choose, memory, tip, C, fmt } from '../../../lib/vault.js'
import { groupBy, sortBy } from '../../../lib/data.js'
import { mean, max } from '../../../lib/stats.js'

export const meta = {
  id: '2017-39',
  title: 'How complete is this robot’s game?',
  question: 'Which of the five jobs of 2017 can this robot do, and how close is it to the best robot at each?',
  form: 'Meter list',
  family: 'cards',
  data: ['scouting_calb4201.csv', 'teams.csv'],
  scope: 'Los Angeles Regional 2017, matches 1 to 56, 60 teams with 4 to 6 scouted matches each',
  shape: '[{ team, name, matches, jobs: [{ job, value, share, average }] }] one row per team',
  read: 'A full bar means as good as the best robot at the event. The small line is the event average. All numbers were written down by scouts and come from only a few matches, so small differences mean little.',
  adapt: 'List next season’s jobs in JOBS: a name, a value per match and how to write it. Set START to the team you want to see first.',
}

const START = 330
const JOBS = [
  { job: 'Gears in a match', value: (r) => r.teleop_gears + r.auto_gear, text: (v) => `${fmt.one(v)} gears` },
  { job: 'Steady: 2 gears or more', value: (r) => +(r.teleop_gears + r.auto_gear >= 2), text: (v) => `${fmt.pct(v)} of matches` },
  { job: 'Gear in auto', value: (r) => r.auto_gear, text: (v) => `${fmt.pct(v)} of matches` },
  { job: 'Fuel in auto', value: (r) => r.auto_kpa, text: (v) => `${fmt.one(v)} points` },
  { job: 'Climb', value: (r) => r.climb, text: (v) => `${fmt.pct(v)} of matches` },
]

export function prepare({ scouting_calb4201, teams }) {
  const names = new Map(teams.filter((t) => t.event === scouting_calb4201[0].event).map((t) => [t.team, t.name]))
  const rows = [...groupBy(scouting_calb4201, 'team')].map(([team, g]) => ({ team, name: names.get(team), matches: g.length, values: JOBS.map((j) => mean(g.map(j.value))) }))
  const columns = JOBS.map((_, i) => rows.map((r) => r.values[i])), best = columns.map(max), average = columns.map(mean)
  return sortBy(rows, 'team').map(({ values, ...r }) => ({ ...r, jobs: JOBS.map(({ job }, i) => ({ job, value: values[i], best: best[i], share: values[i] / best[i], average: average[i] / best[i] })) }))
}

export function draw(el, rows, context) {
  const root = panel(el), state = memory(el, { team: START }), robot = rows.find((r) => r.team === state.team) ?? rows[0], phone = el.clientWidth < 500
  const head = root.append('div').attr('class', 'vc-head')
  choose({ head }, { label: 'Team', options: rows.map((r) => ({ value: r.team, label: `${r.team} ${r.name}` })), value: robot.team }, (team) => { state.team = team; draw(el, rows, context) }).style('max-width', '230px')

  const card = root.append('div').style('border', `1px solid ${C.axis}`).style('border-radius', '6px').style('padding', phone ? '14px 14px 6px' : '20px 24px 10px')
  const title = card.append('div').style('display', 'flex').style('flex-wrap', 'wrap').style('align-items', 'baseline').style('gap', '2px 12px').style('margin-bottom', phone ? '14px' : '18px')
  title.append('b').style('font-size', '30px').style('line-height', '1').text(robot.team)
  title.append('span').style('font-size', '16px').text(robot.name)
  title.append('span').style('margin-left', phone ? '0' : 'auto').style('color', C.ink2).text(`${robot.matches} scouted matches${above(robot) ? `, above average at ${above(robot)} of ${JOBS.length} jobs` : ''}`)

  const line = card.selectAll('div.mark').data(robot.jobs).join('div').attr('class', 'mark').style('display', 'grid').style('align-items', 'center').style('gap', '5px 16px')
    .style('grid-template-columns', phone ? '1fr auto' : '160px 1fr 120px').style('margin-bottom', phone ? '16px' : '18px')
  line.append('span').style('font-size', '14px').text((d) => d.job)
  const track = line.append('div').style('position', 'relative').style('height', '18px').style('background', C.faint).style('border-radius', '3px')
    .style('grid-row', phone ? '2' : null).style('grid-column', phone ? '1 / 3' : null)
  track.append('div').style('height', '100%').style('width', (d) => `${100 * d.share}%`).style('background', C.s1).style('border-radius', '3px')
  track.append('div').style('position', 'absolute').style('top', '-4px').style('height', '26px').style('width', '2px').style('background', C.ink).style('box-shadow', '0 0 0 1.5px var(--surface)').style('left', (d) => `calc(${100 * d.average}% - 1px)`)
  line.append('b').style('font-size', '14px').style('text-align', 'right').text((d, i) => JOBS[i].text(d.value))
  tip(line, (d) => { const { text } = JOBS.find((j) => j.job === d.job); return { title: `${robot.team}: ${d.job.toLowerCase()}`, rows: [['This robot', text(d.value), C.s1], ['Best robot', text(d.best)], ['Event average', text(d.average * d.best)]] } })

  const scale = card.append('div').style('display', 'flex').style('justify-content', 'space-between').style('color', C.ink2).style('margin', phone ? '0 0 8px' : '-4px 136px 10px 176px')
  scale.selectAll('span').data(['0', '│ event average', 'best robot']).join('span').text((d) => d)
}
const above = (r) => r.jobs.filter((j) => j.share > j.average).length

export function takeaway(rows) {
  const robot = rows.find((r) => r.team === START) ?? rows[0], n = above(robot), same = rows.filter((r) => above(r) >= n).length, weak = [...robot.jobs].sort((a, b) => a.share - b.share)[0]
  return `${robot.team} is above the event average at ${n} of ${JOBS.length} jobs; ${same === 1 ? 'no other robot' : `only ${same} of ${rows.length} robots`} can say that. Its biggest room to grow is “${weak.job.toLowerCase()}”, at ${fmt.pct(weak.share)} of the best robot.`
}
