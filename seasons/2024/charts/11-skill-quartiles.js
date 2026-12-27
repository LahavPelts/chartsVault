import { d3, panel, tip, C, fmt, cased } from '../../../lib/vault.js'
import { groupBy, uniqueBy } from '../../../lib/data.js'
import { mean, quantile, sum } from '../../../lib/stats.js'

export const meta = {
  id: '2024-11',
  title: 'What counts as good at the championship?',
  question: 'Is five notes a lot? What must a robot reach to be in the best quarter of its division?',
  form: 'Quartile table',
  family: 'distribution',
  data: ['scouting_wildstang.csv', 'teams.csv'],
  scope: 'Newton division 2024, averages of all 75 robots in their qualification matches, scouted by people',
  shape: '[{ skill, unit, robots, min, q1, mid, q3, best, team, name }] one row per skill',
  read: 'Find your robot’s average in a line. Reach the number under "Best quarter from" and only 1 in 4 robots is better. The box on the right shows the same numbers as a picture: the filled part holds the middle half of the robots, the dark line is the middle robot, the thin line runs from the lowest to the best. Accuracy leaves out robots with fewer than 20 shots.',
  adapt: 'List your own numbers in SKILLS. Each one turns the scouted matches of a robot into one value.',
}

const EVENT = '2024new'
const LEAST_SHOTS = 20   // too few shots say nothing about accuracy
const SKILLS = [
  { skill: 'All notes scored', unit: 'per match', value: (g) => mean(g.map((r) => r.auto_speaker_made + r.auto_amp_made + r.tele_speaker_made + r.tele_amp_made)) },
  { skill: 'Auto notes', unit: 'per match', value: (g) => mean(g.map((r) => r.auto_speaker_made + r.auto_amp_made)) },
  { skill: 'Speaker notes', unit: 'per match, driving', value: (g) => mean(g.map((r) => r.tele_speaker_made)) },
  { skill: 'Amp notes', unit: 'per match, driving', value: (g) => mean(g.map((r) => r.tele_amp_made)) },
  { skill: 'Passes', unit: 'per match', value: (g) => mean(g.map((r) => r.passes)) },
  { skill: 'Speaker accuracy', unit: 'shots that went in', percent: true, value: (g) => { const made = sum(g.map((r) => r.tele_speaker_made)), shots = made + sum(g.map((r) => r.tele_speaker_missed)); return shots >= LEAST_SHOTS ? made / shots : null } },
  { skill: 'Climbing', unit: 'matches with a climb', percent: true, value: (g) => mean(g.map((r) => +(r.endgame === 'climbed'))) },
]

export function prepare({ scouting_wildstang, teams }) {
  const names = new Map(uniqueBy(teams, 'team').map((t) => [t.team, t.name]))
  const robots = [...groupBy(scouting_wildstang.filter((r) => r.event === EVENT && !r.set_aside_by_team), 'team')]
  return SKILLS.map(({ skill, unit, percent = false, value }) => {
    const all = robots.map(([team, g]) => ({ team, v: value(g) })).filter((d) => d.v !== null), v = all.map((d) => d.v), best = Math.max(...v), leaders = all.filter((d) => d.v === best)
    return { skill, unit, percent, robots: v.length, min: Math.min(...v), q1: quantile(v, 0.25), mid: quantile(v, 0.5), q3: quantile(v, 0.75), best, leaders: leaders.length, team: leaders[0].team, name: names.get(leaders[0].team) }
  })
}

const show = (d, v) => (d.percent ? fmt.pct(v) : fmt.one(v))

export function draw(el, rows) {
  const wide = (el.clientWidth || 720) > 560, W = wide ? 170 : 36, H = 22, pad = wide ? '9px 10px' : '8px 2px', size = wide ? '15px' : '12px'
  const table = panel(el).append('div').style('overflow-x', 'auto').append('table')   // scrolls only on very narrow phones
  table.append('thead').append('tr').selectAll('th').data(wide ? ['Average of one robot', 'Weakest quarter up to', 'Middle robot', 'Best quarter from', 'Best robot', 'All robots'] : ['One robot', 'Weak up to', 'Middle', 'Good from', 'Best', 'All'])
    .join('th').style('padding', pad).style('vertical-align', 'bottom').style('max-width', wide ? '100px' : null).style('font-size', wide ? '12px' : '10.5px').text((d) => d)
  const line = table.append('tbody').selectAll('tr').data(rows).join('tr')
  const first = line.append('td').style('padding', pad).style('min-width', wide ? '140px' : null)
  first.append('div').style('font-weight', 650).style('font-size', wide ? '13px' : '12px').text((d) => d.skill)
  first.append('div').style('color', C.ink2).style('font-size', wide ? '11.5px' : '10px').text((d) => d.unit)
  for (const key of ['q1', 'mid', 'q3', 'best']) {
    line.append('td').style('padding', pad).style('font-size', size).style('font-weight', key === 'q3' ? 700 : 400).style('background', key === 'q3' ? C.faint : null).text((d) => show(d, d[key]))
  }
  const glyph = line.append('td').style('padding', pad).append('svg').attr('width', W).attr('height', H).style('margin-left', 'auto')
  const x = (d, v) => 1.5 + (v / d.best) * (W - 3)   // every line has its own scale, from zero to its best robot
  glyph.append('rect').attr('width', W).attr('height', H).attr('fill', 'transparent')
  glyph.append('line').attr('x1', (d) => x(d, d.min)).attr('x2', (d) => x(d, d.best)).attr('y1', H / 2).attr('y2', H / 2).attr('stroke', C.axis).attr('stroke-width', 2)
  glyph.append('line').attr('x1', (d) => x(d, d.best)).attr('x2', (d) => x(d, d.best)).attr('y1', 6).attr('y2', H - 6).attr('stroke', C.axis).attr('stroke-width', 2)
  glyph.append('rect').attr('x', (d) => x(d, d.q1)).attr('width', (d) => x(d, d.q3) - x(d, d.q1)).attr('y', 4).attr('height', H - 8).attr('rx', 2).attr('fill', C.s1)
  cased(glyph.append('line').attr('x1', (d) => x(d, d.mid)).attr('x2', (d) => x(d, d.mid)).attr('y1', 2).attr('y2', H - 2).attr('stroke', C.ink).attr('stroke-width', 2.5))
  tip(line, (d) => ({ title: d.skill, rows: [['Middle half of the robots', `${show(d, d.q1)} to ${show(d, d.q3)}`], ['Best', show(d, d.best)], d.leaders > 1 ? ['Robots that reached it', d.leaders] : ['Reached by', `${d.team} ${d.name}`], ['Robots compared', d.robots]] }))
}

export function takeaway(rows) {
  const speaker = rows.find((d) => d.skill === 'Speaker notes') ?? rows[0], all = rows[0]
  return `A robot needs ${show(speaker, speaker.q3)} ${speaker.skill.toLowerCase()} a match to be in the best quarter${speaker.q3 <= 5 ? ', so five is a lot' : ''}. The middle robot scored ${show(all, all.mid)} notes in all, the best one, ${all.team}, ${show(all, all.best)}.`
}
